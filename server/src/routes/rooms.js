import { Router } from "express";
import mongoose from "mongoose";
import crypto from "crypto";
import Room from "../models/Room.js";
import Asset from "../models/Asset.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { writeAudit } from "../utils/audit.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import { CANONICAL_ROOMS } from "../data/roomsSeed.js";
import syncStore from "../syncStore.js";

const router = Router();

export async function ensureRoomsSeeded() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const count = await Room.countDocuments();
    if (count > 0) return;
    for (const item of CANONICAL_ROOMS) {
      await Room.updateOne(
        { normalizedName: item.normalizedName },
        { $setOnInsert: item },
        { upsert: true }
      );
    }
  } catch (err) {
    console.warn("[RoomsSeed] Notice during MongoDB room seed:", err.message);
  }
}

/**
 * Build dynamic room summary with live asset counts from actual database records.
 */
async function buildDynamicRoomList() {
  if (mongoose.connection.readyState === 1) {
    await ensureRoomsSeeded();
    const [dbRooms, dbAssets] = await Promise.all([
      Room.find().sort({ roomId: 1, name: 1 }).lean(),
      Asset.find().lean()
    ]);

    const roomMap = new Map();
    for (const r of dbRooms) {
      const key = (r.name || "").trim().replace(/\s+/g, " ").toLowerCase();
      if (!key) continue;
      roomMap.set(key, {
        id: r.roomId || String(r._id),
        roomId: r.roomId || String(r._id),
        name: r.name,
        normalizedName: key,
        building: r.building || "",
        department: r.department || "",
        capacity: r.capacity ?? null,
        isActive: r.isActive !== false,
        derivedFromAssets: false,
        assetCount: 0
      });
    }

    for (const asset of dbAssets) {
      const rawRoom = (asset.labRoom || asset.roomName || "").trim().replace(/\s+/g, " ");
      const key = rawRoom.toLowerCase();
      const byId = asset.roomId
        ? Array.from(roomMap.values()).find(r => r.roomId === asset.roomId || r.id === asset.roomId)
        : null;
      const target = roomMap.get(key) || byId;
      if (target) {
        target.assetCount += 1;
      }
    }

    return {
      rooms: Array.from(roomMap.values()),
      totalAssets: dbAssets.length
    };
  }

  const rooms = syncStore.getRoomsWithCounts();
  const assets = syncStore.getAssets(null, {});
  return { rooms, totalAssets: assets.length };
}

/**
 * GET /api/rooms
 * Returns all managed and asset-linked rooms with live asset counts.
 */
router.get("/", authenticateToken, asyncHandler(async (_req, res) => {
  const { rooms, totalAssets } = await buildDynamicRoomList();
  res.json({
    success: true,
    count: rooms.length,
    totalAssets,
    data: rooms
  });
}));

/**
 * POST /api/rooms
 * Create a new room record (Admin only).
 */
router.post("/", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim().replace(/\s+/g, " ");
  if (!name) {
    return res.status(400).json({ success: false, message: "Room name is required." });
  }
  const normalizedName = name.toLowerCase();
  const roomId = String(req.body.roomId || "").trim() || `ROOM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const building = String(req.body.building || "").trim();
  const department = String(req.body.department || "").trim();
  const capacity = req.body.capacity !== undefined && req.body.capacity !== "" ? Number(req.body.capacity) : null;

  const existingRooms = syncStore.getRoomsWithCounts();
  if (existingRooms.some(r => r.normalizedName === normalizedName && !r.derivedFromAssets)) {
    return res.status(409).json({ success: false, message: `Room "${name}" already exists.` });
  }

  let created = {
    id: roomId,
    roomId,
    name,
    normalizedName,
    building,
    department,
    capacity,
    isActive: true
  };

  if (mongoose.connection.readyState === 1) {
    const dupDb = await Room.findOne({ normalizedName });
    if (dupDb) {
      return res.status(409).json({ success: false, message: `Room "${name}" already exists.` });
    }
    const dbDoc = await Room.create(created);
    created = {
      id: dbDoc.roomId,
      roomId: dbDoc.roomId,
      name: dbDoc.name,
      normalizedName: dbDoc.normalizedName,
      building: dbDoc.building,
      department: dbDoc.department,
      capacity: dbDoc.capacity,
      isActive: dbDoc.isActive
    };
  }

  syncStore.applyMutation({
    type: "ROOM_ADD",
    payload: { room: created },
    actor: req.user.name,
    role: req.user.role
  });

  await writeAudit({
    action: "ROOM_CREATED",
    entityType: "Room",
    entityId: created.roomId,
    entityName: created.name,
    actor: req.user.name,
    role: req.user.role,
    details: `Created room ${created.name}`
  });

  const { rooms } = await buildDynamicRoomList();
  const fullRoom = rooms.find(r => r.normalizedName === normalizedName) || { ...created, assetCount: 0 };
  res.status(201).json({ success: true, data: fullRoom });
}));

/**
 * PUT /api/rooms/:id
 * Update a room record and sync linked asset room names (Admin only).
 */
router.put("/:id", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();
  const updates = {};

  if (req.body.name !== undefined) {
    const cleanName = String(req.body.name || "").trim().replace(/\s+/g, " ");
    if (!cleanName) {
      return res.status(400).json({ success: false, message: "Room name cannot be empty." });
    }
    updates.name = cleanName;
    updates.normalizedName = cleanName.toLowerCase();
  }
  if (req.body.building !== undefined) updates.building = String(req.body.building || "").trim();
  if (req.body.department !== undefined) updates.department = String(req.body.department || "").trim();
  if (req.body.capacity !== undefined) {
    updates.capacity = req.body.capacity === "" || req.body.capacity === null ? null : Number(req.body.capacity);
  }
  if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);

  if (mongoose.connection.readyState === 1) {
    const doc = await Room.findOne({
      $or: [{ roomId: targetId }, ...(mongoose.isValidObjectId(targetId) ? [{ _id: targetId }] : [])]
    });
    if (doc) {
      const oldName = doc.name;
      Object.assign(doc, updates);
      await doc.save();
      if (updates.name && updates.name !== oldName) {
        await Asset.updateMany(
          { $or: [{ roomId: doc.roomId }, { labRoom: oldName }] },
          { $set: { labRoom: doc.name, roomId: doc.roomId } }
        );
      }
    }
  }

  syncStore.applyMutation({
    type: "ROOM_UPDATE",
    payload: { roomId: targetId, updates },
    actor: req.user.name,
    role: req.user.role
  });

  const { rooms } = await buildDynamicRoomList();
  const updated = rooms.find(r => r.roomId === targetId || r.id === targetId || (updates.normalizedName && r.normalizedName === updates.normalizedName));
  if (!updated) {
    return res.status(404).json({ success: false, message: "Room not found." });
  }

  res.json({ success: true, data: updated });
}));

/**
 * DELETE /api/rooms/:id
 * Delete a managed room record (Admin only).
 */
router.delete("/:id", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();

  if (mongoose.connection.readyState === 1) {
    await Room.findOneAndDelete({
      $or: [{ roomId: targetId }, ...(mongoose.isValidObjectId(targetId) ? [{ _id: targetId }] : [])]
    });
    await Asset.updateMany({ roomId: targetId }, { $set: { roomId: "" } });
  }

  syncStore.applyMutation({
    type: "ROOM_DELETE",
    payload: { roomId: targetId },
    actor: req.user.name,
    role: req.user.role
  });

  res.json({ success: true, message: "Room deleted successfully." });
}));

export default router;
