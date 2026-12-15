import { Router } from "express";
import mongoose from "mongoose";
import crypto from "crypto";
import Faculty from "../models/Faculty.js";
import Asset from "../models/Asset.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { writeAudit } from "../utils/audit.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import { PRELOADED_FACULTY } from "../data/facultySeed.js";
import syncStore from "../syncStore.js";
import {
  getStorageStatus,
  parseAndValidateBase64Image,
  uploadFacultyPhoto,
  deleteRemotePhoto
} from "../utils/cloudStorage.js";

const router = Router();

/**
 * Idempotently ensure the 17 preloaded faculty records exist in MongoDB without creating duplicates.
 */
export async function ensureFacultySeeded() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const existingCount = await Faculty.countDocuments();
    if (existingCount > 0) return;
    for (const item of PRELOADED_FACULTY) {
      await Faculty.updateOne(
        { normalizedName: item.normalizedName },
        {
          $setOnInsert: {
            facultyId: item.facultyId,
            fullName: item.fullName,
            normalizedName: item.normalizedName,
            aliases: item.aliases || [],
            department: item.department || "",
            designation: item.designation || "",
            email: item.email || "",
            photoUrl: item.photoUrl || "",
            photoPublicId: item.photoPublicId || "",
            isActive: true
          }
        },
        { upsert: true }
      );
    }
  } catch (err) {
    console.warn("[FacultySeed] Notice during MongoDB faculty seed:", err.message);
  }
}

function normalizeFacultyDto(doc, assets = []) {
  const f = doc.toObject ? doc.toObject() : { ...doc };
  const fid = f.facultyId || f.id || String(f._id || "");
  const normName = (f.fullName || "").trim().replace(/\s+/g, " ").toLowerCase();
  const fEmail = (f.email || "").trim().toLowerCase();
  const aliases = Array.isArray(f.aliases) ? f.aliases.map(a => a.toLowerCase()) : [];

  const assignedAssets = assets.filter(a => {
    if (a.status !== "Assigned") return false;
    if (a.assignedFacultyId && a.assignedFacultyId.toLowerCase() === fid.toLowerCase()) return true;
    const aTo = (a.assignedTo || a.assignee || a.assignedUser || "").trim().replace(/\s+/g, " ").toLowerCase();
    const aEmail = (a.assignedEmail || a.employeeEmail || "").trim().toLowerCase();
    if (fEmail && aEmail === fEmail) return true;
    if (normName && aTo === normName) return true;
    if (aliases.length > 0 && aliases.includes(aTo)) return true;
    return false;
  });

  return {
    id: fid,
    facultyId: fid,
    fullName: f.fullName,
    department: f.department || "",
    designation: f.designation || "",
    email: f.email || "",
    photoUrl: f.photoUrl || "",
    photoPublicId: f.photoPublicId || "",
    isActive: f.isActive !== false,
    aliases: f.aliases || [],
    assignedAssetCount: assignedAssets.length,
    createdAt: f.createdAt || null,
    updatedAt: f.updatedAt || null
  };
}

/**
 * GET /api/faculty/storage-status
 * Reports persistent database & cloud image storage configuration status.
 */
router.get("/storage-status", authenticateToken, asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    databaseConfigured: Boolean(process.env.MONGODB_URI),
    databaseConnected: mongoose.connection.readyState === 1,
    imageStorage: getStorageStatus()
  });
}));

/**
 * GET /api/faculty
 * Lists all faculty records with live assigned asset counts.
 */
router.get("/", authenticateToken, asyncHandler(async (req, res) => {
  const { search = "", activeOnly = "false", department = "" } = req.query;
  const q = String(search || "").trim().toLowerCase();
  const onlyActive = String(activeOnly).toLowerCase() === "true";
  const deptFilter = String(department || "").trim().toLowerCase();

  let facultyList = [];
  let assetList = [];

  if (mongoose.connection.readyState === 1) {
    await ensureFacultySeeded();
    const [dbFaculty, dbAssets] = await Promise.all([
      Faculty.find().sort({ createdAt: 1, fullName: 1 }).lean(),
      Asset.find().lean()
    ]);
    facultyList = dbFaculty;
    assetList = dbAssets;
  } else {
    facultyList = syncStore.getFaculty();
    assetList = syncStore.getAssets(null, {});
  }

  let result = facultyList.map(f => normalizeFacultyDto(f, assetList));

  if (onlyActive) {
    result = result.filter(f => f.isActive);
  }
  if (deptFilter && deptFilter !== "all") {
    result = result.filter(f => (f.department || "").toLowerCase() === deptFilter);
  }
  if (q) {
    result = result.filter(
      f =>
        f.fullName.toLowerCase().includes(q) ||
        f.facultyId.toLowerCase().includes(q) ||
        f.department.toLowerCase().includes(q) ||
        f.designation.toLowerCase().includes(q) ||
        f.email.toLowerCase().includes(q)
    );
  }

  res.json({
    success: true,
    count: result.length,
    data: result
  });
}));

/**
 * GET /api/faculty/:id
 * Single faculty details along with assigned assets.
 */
router.get("/:id", authenticateToken, asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();
  let facultyDoc = null;
  let assetList = [];

  if (mongoose.connection.readyState === 1) {
    facultyDoc = await Faculty.findOne({
      $or: [{ facultyId: targetId }, ...(mongoose.isValidObjectId(targetId) ? [{ _id: targetId }] : [])]
    }).lean();
    assetList = await Asset.find().lean();
  }

  if (!facultyDoc) {
    facultyDoc = syncStore.getFacultyById(targetId);
    assetList = syncStore.getAssets(null, {});
  }

  if (!facultyDoc) {
    return res.status(404).json({ success: false, message: "Faculty record not found." });
  }

  const dto = normalizeFacultyDto(facultyDoc, assetList);
  const fid = dto.facultyId.toLowerCase();
  const normName = dto.fullName.toLowerCase();
  const fEmail = dto.email.toLowerCase();
  const aliases = (dto.aliases || []).map(a => a.toLowerCase());

  const assignedAssets = assetList.filter(a => {
    if (a.status !== "Assigned") return false;
    if (a.assignedFacultyId && a.assignedFacultyId.toLowerCase() === fid) return true;
    const aTo = (a.assignedTo || a.assignee || a.assignedUser || "").trim().replace(/\s+/g, " ").toLowerCase();
    const aEmail = (a.assignedEmail || a.employeeEmail || "").trim().toLowerCase();
    return Boolean((fEmail && aEmail === fEmail) || aTo === normName || aliases.includes(aTo));
  });

  res.json({
    success: true,
    data: {
      ...dto,
      assignedAssets
    }
  });
}));

/**
 * POST /api/faculty
 * Create a new faculty record (Admin only). Auto-generates unique facultyId if omitted.
 */
router.post("/", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const fullName = String(req.body.fullName || "").trim().replace(/\s+/g, " ");
  if (!fullName) {
    return res.status(400).json({ success: false, message: "Full name is required." });
  }

  const normalizedName = fullName.toLowerCase();
  const suppliedId = String(req.body.facultyId || "").trim();
  const facultyId = suppliedId || `FAC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const department = String(req.body.department || "").trim();
  const designation = String(req.body.designation || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: "Please provide a valid email address." });
  }

  // Prevent duplicates in syncStore and MongoDB
  const dupStore = syncStore.getFaculty().find(
    f => f.normalizedName === normalizedName || f.facultyId.toLowerCase() === facultyId.toLowerCase()
  );
  if (dupStore) {
    return res.status(409).json({
      success: false,
      message: `A faculty record for "${fullName}" or ID "${facultyId}" already exists.`
    });
  }

  let created = {
    id: facultyId,
    facultyId,
    fullName,
    normalizedName,
    department,
    designation,
    email,
    photoUrl: "",
    photoPublicId: "",
    isActive
  };

  if (mongoose.connection.readyState === 1) {
    const existingDb = await Faculty.findOne({
      $or: [{ normalizedName }, { facultyId }]
    });
    if (existingDb) {
      return res.status(409).json({
        success: false,
        message: `A faculty record for "${fullName}" or ID "${facultyId}" already exists.`
      });
    }
    const dbDoc = await Faculty.create(created);
    created = normalizeFacultyDto(dbDoc, []);
  }

  syncStore.applyMutation({
    type: "FACULTY_ADD",
    payload: { faculty: created },
    actor: req.user.name,
    role: req.user.role
  });

  await writeAudit({
    action: "FACULTY_CREATED",
    entityType: "Faculty",
    entityId: created.facultyId,
    entityName: created.fullName,
    actor: req.user.name,
    role: req.user.role,
    details: `Created faculty profile ${created.fullName} (${created.facultyId})`
  });

  res.status(201).json({ success: true, data: created });
}));

/**
 * PUT /api/faculty/:id
 * Edit faculty profile (Admin only). Allows editing department, designation, email, name, status.
 */
router.put("/:id", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();
  const updates = {};

  if (req.body.fullName !== undefined) {
    const cleanName = String(req.body.fullName || "").trim().replace(/\s+/g, " ");
    if (!cleanName) {
      return res.status(400).json({ success: false, message: "Full name cannot be empty." });
    }
    updates.fullName = cleanName;
    updates.normalizedName = cleanName.toLowerCase();
  }
  if (req.body.department !== undefined) updates.department = String(req.body.department || "").trim();
  if (req.body.designation !== undefined) updates.designation = String(req.body.designation || "").trim();
  if (req.body.email !== undefined) {
    const cleanEmail = String(req.body.email || "").trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Please provide a valid email address." });
    }
    updates.email = cleanEmail;
  }
  if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
  if (req.body.photoUrl !== undefined) updates.photoUrl = String(req.body.photoUrl || "").trim();

  // Check duplicate fullName on rename
  if (updates.normalizedName) {
    const dupStore = syncStore.getFaculty().find(
      f => f.normalizedName === updates.normalizedName && f.facultyId !== targetId && f.id !== targetId
    );
    if (dupStore) {
      return res.status(409).json({
        success: false,
        message: `Another faculty record with the name "${updates.fullName}" already exists.`
      });
    }
  }

  let updatedFaculty = null;
  if (mongoose.connection.readyState === 1) {
    const doc = await Faculty.findOne({
      $or: [{ facultyId: targetId }, ...(mongoose.isValidObjectId(targetId) ? [{ _id: targetId }] : [])]
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: "Faculty record not found." });
    }
    Object.assign(doc, updates);
    await doc.save();

    if (updates.fullName || updates.email !== undefined) {
      const assetUpdate = {};
      if (updates.fullName) {
        assetUpdate.assignedTo = doc.fullName;
        assetUpdate.assignedUser = doc.fullName;
        assetUpdate.assignee = doc.fullName;
      }
      if (updates.email !== undefined) {
        assetUpdate.assignedEmail = doc.email;
        assetUpdate.employeeEmail = doc.email;
      }
      await Asset.updateMany({ assignedFacultyId: doc.facultyId }, { $set: assetUpdate });
    }
    const assets = await Asset.find().lean();
    updatedFaculty = normalizeFacultyDto(doc, assets);
  }

  syncStore.applyMutation({
    type: "FACULTY_UPDATE",
    payload: { facultyId: targetId, updates },
    actor: req.user.name,
    role: req.user.role
  });

  if (!updatedFaculty) {
    const fromStore = syncStore.getFacultyById(targetId);
    if (!fromStore) {
      return res.status(404).json({ success: false, message: "Faculty record not found." });
    }
    updatedFaculty = normalizeFacultyDto(fromStore, syncStore.getAssets(null, {}));
  }

  await writeAudit({
    action: "FACULTY_UPDATED",
    entityType: "Faculty",
    entityId: updatedFaculty.facultyId,
    entityName: updatedFaculty.fullName,
    actor: req.user.name,
    role: req.user.role,
    details: `Updated faculty profile ${updatedFaculty.fullName}`
  });

  res.json({ success: true, data: updatedFaculty });
}));

/**
 * PATCH /api/faculty/:id/status
 * Activate or deactivate a faculty record (Admin only).
 */
router.patch("/:id/status", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();
  const isActive = Boolean(req.body.isActive);

  if (mongoose.connection.readyState === 1) {
    const doc = await Faculty.findOne({ facultyId: targetId });
    if (!doc) {
      return res.status(404).json({ success: false, message: "Faculty record not found." });
    }
    doc.isActive = isActive;
    await doc.save();
  }

  syncStore.applyMutation({
    type: "FACULTY_UPDATE",
    payload: { facultyId: targetId, updates: { isActive } },
    actor: req.user.name,
    role: req.user.role
  });

  const updated = syncStore.getFacultyById(targetId);
  if (!updated) {
    return res.status(404).json({ success: false, message: "Faculty record not found." });
  }

  res.json({ success: true, data: normalizeFacultyDto(updated, syncStore.getAssets(null, {})) });
}));

/**
 * POST /api/faculty/:id/photo
 * Upload or replace a faculty member's profile photo via persistent cloud image storage (Admin only).
 */
router.post("/:id/photo", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();

  let facultyRecord = null;
  if (mongoose.connection.readyState === 1) {
    facultyRecord = await Faculty.findOne({
      $or: [{ facultyId: targetId }, ...(mongoose.isValidObjectId(targetId) ? [{ _id: targetId }] : [])]
    });
  } else {
    facultyRecord = syncStore.getFacultyById(targetId);
  }

  if (!facultyRecord) {
    return res.status(404).json({ success: false, message: "Faculty record not found." });
  }

  const parsed = parseAndValidateBase64Image({
    dataUrl: req.body.dataUrl,
    dataBase64: req.body.dataBase64,
    mimeType: req.body.mimeType,
    fileName: req.body.fileName
  });

  const previousPublicId = facultyRecord.photoPublicId || "";
  const uploaded = await uploadFacultyPhoto({
    buffer: parsed.buffer,
    mimeType: parsed.mimeType,
    ext: parsed.ext,
    facultyId: facultyRecord.facultyId || targetId
  });

  if (previousPublicId && previousPublicId !== uploaded.publicId) {
    deleteRemotePhoto(previousPublicId);
  }

  if (mongoose.connection.readyState === 1 && facultyRecord.save) {
    facultyRecord.photoUrl = uploaded.url;
    facultyRecord.photoPublicId = uploaded.publicId;
    await facultyRecord.save();
  }

  syncStore.applyMutation({
    type: "FACULTY_UPDATE",
    payload: {
      facultyId: facultyRecord.facultyId || targetId,
      updates: {
        photoUrl: uploaded.url,
        photoPublicId: uploaded.publicId
      }
    },
    actor: req.user.name,
    role: req.user.role
  });

  const latest = syncStore.getFacultyById(facultyRecord.facultyId || targetId) || facultyRecord;

  await writeAudit({
    action: "FACULTY_PHOTO_UPLOADED",
    entityType: "Faculty",
    entityId: facultyRecord.facultyId || targetId,
    entityName: facultyRecord.fullName,
    actor: req.user.name,
    role: req.user.role,
    details: `Uploaded persistent cloud profile photo via ${uploaded.provider} for ${facultyRecord.fullName}`
  });

  res.json({
    success: true,
    provider: uploaded.provider,
    photoUrl: uploaded.url,
    data: normalizeFacultyDto(latest, syncStore.getAssets(null, {}))
  });
}));

/**
 * DELETE /api/faculty/:id/photo
 * Remove uploaded faculty profile photo URL from database (Admin only).
 */
router.delete("/:id/photo", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();
  let previousPublicId = "";

  if (mongoose.connection.readyState === 1) {
    const doc = await Faculty.findOne({ facultyId: targetId });
    if (!doc) {
      return res.status(404).json({ success: false, message: "Faculty record not found." });
    }
    previousPublicId = doc.photoPublicId || "";
    doc.photoUrl = "";
    doc.photoPublicId = "";
    await doc.save();
  } else {
    const existing = syncStore.getFacultyById(targetId);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Faculty record not found." });
    }
    previousPublicId = existing.photoPublicId || "";
  }

  if (previousPublicId) {
    deleteRemotePhoto(previousPublicId);
  }

  syncStore.applyMutation({
    type: "FACULTY_UPDATE",
    payload: {
      facultyId: targetId,
      updates: { photoUrl: "", photoPublicId: "" }
    },
    actor: req.user.name,
    role: req.user.role
  });

  const updated = syncStore.getFacultyById(targetId);
  res.json({
    success: true,
    data: normalizeFacultyDto(updated, syncStore.getAssets(null, {}))
  });
}));

/**
 * DELETE /api/faculty/:id
 * Delete a faculty/employee record ONLY if no assets are currently assigned (Admin only).
 */
router.delete("/:id", authenticateToken, requireRole(["Admin"]), asyncHandler(async (req, res) => {
  const targetId = String(req.params.id || "").trim();
  let facultyRecord = null;
  let assetList = [];

  if (mongoose.connection.readyState === 1) {
    facultyRecord = await Faculty.findOne({
      $or: [{ facultyId: targetId }, ...(mongoose.isValidObjectId(targetId) ? [{ _id: targetId }] : [])]
    }).lean();
    assetList = await Asset.find().lean();
  }
  if (!facultyRecord) {
    facultyRecord = syncStore.getFacultyById(targetId);
    assetList = syncStore.getAssets(null, {});
  }
  if (!facultyRecord) {
    return res.status(404).json({ success: false, message: "Faculty / Employee record not found." });
  }

  const dto = normalizeFacultyDto(facultyRecord, assetList);
  if (dto.assignedAssetCount > 0) {
    return res.status(409).json({
      success: false,
      code: "FACULTY_HAS_ASSIGNED_ASSETS",
      message: `Cannot delete ${dto.fullName} because ${dto.assignedAssetCount} asset(s) are currently assigned. Please unassign or reassign them first.`
    });
  }

  if (facultyRecord.photoPublicId) {
    deleteRemotePhoto(facultyRecord.photoPublicId);
  }

  if (mongoose.connection.readyState === 1) {
    await Faculty.deleteOne({
      $or: [{ facultyId: dto.facultyId }, ...(mongoose.isValidObjectId(targetId) ? [{ _id: targetId }] : [])]
    });
  }

  syncStore.applyMutation({
    type: "FACULTY_DELETE",
    payload: { facultyId: dto.facultyId },
    actor: req.user.name,
    role: req.user.role
  });

  await writeAudit({
    action: "FACULTY_DELETED",
    entityType: "Faculty",
    entityId: dto.facultyId,
    entityName: dto.fullName,
    actor: req.user.name,
    role: req.user.role,
    details: `Deleted unassigned faculty/employee profile ${dto.fullName} (${dto.facultyId})`
  });

  res.json({
    success: true,
    message: `${dto.fullName} has been deleted.`
  });
}));

export default router;
