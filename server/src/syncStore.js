import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import { INITIAL_ASSETS, INITIAL_SUBSCRIPTIONS } from "../../src/data/collegeSampleData.js";
import { PRELOADED_FACULTY } from "./data/facultySeed.js";
import { CANONICAL_ROOMS, resolveCanonicalRoomForAsset } from "./data/roomsSeed.js";

const TMP_FILE = path.join(os.tmpdir(), "assetorbit_sync_state.json");

// Default initial employees list
const DEFAULT_PRESET_EMPLOYEES = [
  {
    id: "USR-EMP-CSE-01",
    name: "Vikram Naik",
    email: "employee@assetorbit.edu",
    password: "Employee@123",
    department: "CSE",
    category: "Engineering",
    subBranch: "CSE",
    role: "Employee",
    title: "Assistant Professor (Systems & Cloud)",
    avatar: "V",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-CSE-02",
    name: "Anita Sharma",
    email: "anita.sharma@college.edu",
    password: "Employee@123",
    department: "CSE",
    category: "Engineering",
    subBranch: "CSE",
    role: "Employee",
    title: "Senior Lab Instructor (Algorithms Lab)",
    avatar: "A",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ISE-01",
    name: "Sneha Rao",
    email: "sneha.rao@college.edu",
    password: "Employee@123",
    department: "ISE",
    category: "Engineering",
    subBranch: "ISE",
    role: "Employee",
    title: "Assistant Professor (Data Engineering)",
    avatar: "S",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ISE-02",
    name: "Praveen Kumar",
    email: "praveen.kumar@college.edu",
    password: "Employee@123",
    department: "ISE",
    category: "Engineering",
    subBranch: "ISE",
    role: "Employee",
    title: "Senior Lab Instructor (Network Security Lab)",
    avatar: "P",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ISE-03",
    name: "Sachin Joshi",
    email: "sachin.joshi@gmail.com",
    password: "Employee@123",
    department: "ISE",
    category: "Engineering",
    subBranch: "ISE",
    role: "Employee",
    title: "Assistant Professor & Lab In-Charge",
    avatar: "S",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ISE-04",
    facultyId: "FAC-0003",
    name: "Dr. Jagadeesh D Pujari",
    aliases: ["JDP sir", "Jagadish Pujari", "Dr. Jagadeesh Pujari"],
    email: "jdp.sir@college.edu",
    password: "Employee@123",
    department: "ISE",
    category: "Engineering",
    subBranch: "ISE",
    role: "Employee",
    title: "HOD & Professor",
    photoUrl: "/faculty/dr-jagadeesh-pujari.jpg",
    avatar: "J",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ISE-05",
    name: "Arathi Nayak",
    email: "arathi.nayak@college.edu",
    password: "Employee@123",
    department: "ISE",
    category: "Engineering",
    subBranch: "ISE",
    role: "Employee",
    title: "Assistant Professor & Faculty (ISE)",
    avatar: "A",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ISE-06",
    name: "Tanveer Ahmad",
    email: "tanveer.ahmad@college.edu",
    password: "Employee@123",
    department: "ISE",
    category: "Engineering",
    subBranch: "ISE",
    role: "Employee",
    title: "Assistant Professor & Faculty (ISE)",
    avatar: "T",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-AIML-01",
    name: "Dr. Rajesh Hegde",
    email: "rajesh.hegde@college.edu",
    password: "Employee@123",
    department: "AI&ML",
    category: "Engineering",
    subBranch: "AI&ML",
    role: "Employee",
    title: "Professor & AI Center Lead",
    avatar: "R",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ECE-01",
    name: "Prof. Sunita Kulkarni",
    email: "sunita.kulkarni@college.edu",
    password: "Employee@123",
    department: "ECE",
    category: "Engineering",
    subBranch: "ECE",
    role: "Employee",
    title: "Associate Professor (VLSI & Embedded)",
    avatar: "S",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-EEE-01",
    name: "Dr. Suresh Joshi",
    email: "suresh.joshi@college.edu",
    password: "Employee@123",
    department: "EEE",
    category: "Engineering",
    subBranch: "EEE",
    role: "Employee",
    title: "Professor (Power Electronics & Drives)",
    avatar: "S",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-MECH-01",
    name: "Dr. Anand Patil",
    email: "anand.patil@college.edu",
    password: "Employee@123",
    department: "Mechanical",
    category: "Engineering",
    subBranch: "Mechanical",
    role: "Employee",
    title: "HOD & Professor (CAD/CAM & Automation)",
    avatar: "A",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-CIVIL-01",
    name: "Prof. Deepa Nair",
    email: "deepa.nair@college.edu",
    password: "Employee@123",
    department: "Civil",
    category: "Engineering",
    subBranch: "Civil",
    role: "Employee",
    title: "Assistant Professor (Structural Engineering)",
    avatar: "D",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-OPS-01",
    name: "Naveen Teja",
    email: "naveen.teja@college.edu",
    password: "Employee@123",
    department: "Operations & IT",
    category: "Operations & IT",
    subBranch: "IT Center",
    role: "Employee",
    title: "Senior Systems Administrator",
    avatar: "N",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-ADMIN-01",
    name: "Dr. H. Venkatesh",
    email: "principal@college.edu",
    password: "Employee@123",
    department: "Administration",
    category: "Administration",
    subBranch: "Principal Office",
    role: "Employee",
    title: "Principal & Head of Institution",
    avatar: "H",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  },
  {
    id: "USR-EMP-SCI-01",
    name: "Dr. Archana Rao",
    email: "archana.physics@college.edu",
    password: "Employee@123",
    department: "Basic Sciences",
    category: "Basic Sciences",
    subBranch: "Physics Lab",
    role: "Employee",
    title: "Associate Professor (Applied Physics)",
    avatar: "A",
    permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
  }
];

class SyncStore {
  constructor() {
    const initialAssets = JSON.parse(JSON.stringify(INITIAL_ASSETS)).map(a => {
      const room = resolveCanonicalRoomForAsset(a);
      return { ...a, labRoom: room.name, roomId: room.roomId };
    });
    this.state = {
      assets: initialAssets,
      subscriptions: JSON.parse(JSON.stringify(INITIAL_SUBSCRIPTIONS)),
      tickets: [],
      registeredEmployees: JSON.parse(JSON.stringify(DEFAULT_PRESET_EMPLOYEES)),
      faculty: JSON.parse(JSON.stringify(PRELOADED_FACULTY)),
      deletedFacultyIds: [],
      rooms: JSON.parse(JSON.stringify(CANONICAL_ROOMS)),
      lastModified: Date.now(),
      version: 1
    };
    this.loadFromDisk();
  }

  dedupeFacultyList(list = []) {
    const byName = new Map();
    const byId = new Map();
    const result = [];
    for (const item of list) {
      if (!item || !item.fullName) continue;
      const norm = item.fullName.trim().replace(/\s+/g, " ").toLowerCase();
      const fid = item.facultyId || item.id || "";
      if (byName.has(norm) || (fid && byId.has(fid))) continue;
      const normalized = {
        ...item,
        id: fid || `FAC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        facultyId: fid || `FAC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        fullName: item.fullName.trim().replace(/\s+/g, " "),
        normalizedName: norm,
        department: item.department || "",
        designation: item.designation || "",
        email: (item.email || "").trim().toLowerCase(),
        photoUrl: item.photoUrl || "",
        photoPublicId: item.photoPublicId || "",
        isActive: item.isActive !== false
      };
      normalized.id = normalized.facultyId;
      byName.set(norm, true);
      byId.set(normalized.facultyId, true);
      result.push(normalized);
    }
    return result;
  }

  loadFromDisk() {
    try {
      if (fs.existsSync(TMP_FILE)) {
        const raw = fs.readFileSync(TMP_FILE, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.assets)) {
          const existingIds = new Set(parsed.assets.map(a => a.id));
          const missing = INITIAL_ASSETS.filter(a => !existingIds.has(a.id));
          const mergedAssets = [...parsed.assets, ...missing].map(a => {
            const room = resolveCanonicalRoomForAsset(a);
            return { ...a, labRoom: room.name, roomId: room.roomId };
          });

          const existingEmps = new Set((parsed.registeredEmployees || []).map(e => (e.email || "").toLowerCase()));
          const missingEmps = DEFAULT_PRESET_EMPLOYEES.filter(e => !existingEmps.has((e.email || "").toLowerCase()));
          const mergedEmps = [...(parsed.registeredEmployees || []), ...missingEmps].map(emp => {
            if ((emp.email || "").toLowerCase() === "jdp.sir@college.edu") {
              const canon = DEFAULT_PRESET_EMPLOYEES.find(d => d.email === "jdp.sir@college.edu");
              return { ...emp, ...canon };
            }
            return emp;
          });

          const deletedFacSet = new Set(Array.isArray(parsed.deletedFacultyIds) ? parsed.deletedFacultyIds : []);
          const rawFaculty = Array.isArray(parsed.faculty) ? parsed.faculty : [];
          const existingFacNames = new Set(rawFaculty.map(f => (f.fullName || "").trim().replace(/\s+/g, " ").toLowerCase()));
          const missingFac = PRELOADED_FACULTY.filter(
            f => !existingFacNames.has(f.normalizedName) && !deletedFacSet.has(f.facultyId)
          );
          const mergedFaculty = this.dedupeFacultyList([...rawFaculty, ...missingFac]);

          const savedRooms = Array.isArray(parsed.rooms) && parsed.rooms.length > 0
            ? parsed.rooms.filter(r => r && r.name)
            : CANONICAL_ROOMS;
          const canonicalRoomNames = new Set(CANONICAL_ROOMS.map(r => r.normalizedName));
          const customRooms = savedRooms.filter(
            r => r.isCustom && !canonicalRoomNames.has((r.name || "").trim().toLowerCase())
          );
          const mergedRooms = [...JSON.parse(JSON.stringify(CANONICAL_ROOMS)), ...customRooms];

          this.state = {
            assets: mergedAssets,
            subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : this.state.subscriptions,
            tickets: Array.isArray(parsed.tickets) ? parsed.tickets : this.state.tickets,
            registeredEmployees: mergedEmps,
            faculty: mergedFaculty,
            deletedFacultyIds: Array.from(deletedFacSet),
            rooms: mergedRooms,
            lastModified: parsed.lastModified || Date.now(),
            version: parsed.version || 1
          };
          console.log(`[SyncStore] Loaded ${this.state.assets.length} assets, ${this.state.faculty.length} faculty, ${this.state.rooms.length} rooms from disk cache.`);
        }
      }
    } catch (e) {
      console.warn("[SyncStore] Notice on cache load:", e.message);
    }
  }

  saveToDisk() {
    try {
      fs.writeFileSync(TMP_FILE, JSON.stringify(this.state), "utf8");
    } catch (e) {
      // Non-fatal if tmp write is constrained in serverless
    }
  }

  touch() {
    this.state.lastModified = Date.now();
    this.state.version = (this.state.version || 0) + 1;
    this.saveToDisk();
  }

  getState(since = 0) {
    const sinceNum = Number(since) || 0;
    if (sinceNum > 0 && sinceNum >= this.state.lastModified) {
      return {
        upToDate: true,
        lastModified: this.state.lastModified,
        version: this.state.version
      };
    }
    return {
      upToDate: false,
      assets: this.state.assets,
      subscriptions: this.state.subscriptions,
      tickets: this.state.tickets,
      registeredEmployees: this.state.registeredEmployees,
      faculty: this.state.faculty,
      rooms: this.getRoomsWithCounts(),
      lastModified: this.state.lastModified,
      version: this.state.version
    };
  }

  // --- MUTATION DISPATCHER ---
  applyMutation({ type, payload = {}, actor = "Admin", role = "Admin" }) {
    switch (type) {
      case "ASSET_DELETE": {
        const targetId = String(payload.id || payload.tag || "");
        if (targetId) {
          this.state.assets = this.state.assets.filter(a => a.id !== targetId && a.tag !== targetId);
          this.touch();
        }
        break;
      }

      case "ASSET_ASSIGN": {
        const targetId = String(payload.id || payload.tag || "");
        const facultyId = String(payload.assignedFacultyId || payload.facultyId || "").trim();
        let facultyRecord = facultyId ? this.getFacultyById(facultyId) : null;
        if (!facultyRecord && payload.assignee) {
          facultyRecord = this.findFacultyByName(payload.assignee);
        }

        const assignee = (facultyRecord?.fullName || payload.assignee || payload.employeeName || payload.assignedTo || "").trim();
        const email = (payload.employeeEmail || payload.assignedEmail || facultyRecord?.email || "").trim().toLowerCase();
        const location = payload.location || payload.deskLocation || "";
        const resolvedFacultyId = facultyRecord?.facultyId || facultyId || "";

        this.state.assets = this.state.assets.map(a => {
          if (a.id === targetId || a.tag === targetId) {
            return {
              ...a,
              status: "Assigned",
              assignedFacultyId: resolvedFacultyId,
              assignedTo: assignee || a.assignedTo,
              assignedUser: assignee || a.assignedUser,
              assignedEmail: email || a.assignedEmail || "",
              employeeEmail: email || a.employeeEmail || "",
              labRoom: payload.labRoom || a.labRoom || "",
              roomId: payload.roomId !== undefined ? payload.roomId : (a.roomId || ""),
              location: location || a.location || a.labRoom,
              timeline: [
                ...(a.timeline || []),
                {
                  date: new Date().toISOString().slice(0, 10),
                  event: `Assigned to ${assignee}`,
                  notes: payload.notes || `Assigned by ${actor} (${role})`
                }
              ]
            };
          }
          return a;
        });

        // Ensure assigned employee exists in registered employees if email present
        if (assignee && email) {
          const exists = this.state.registeredEmployees.some(e => e.email.toLowerCase() === email);
          if (!exists) {
            this.state.registeredEmployees.push({
              id: `USR-EMP-${Date.now().toString().slice(-4)}`,
              facultyId: resolvedFacultyId,
              name: assignee,
              email: email,
              password: "Employee@123",
              department: payload.department || facultyRecord?.department || "General",
              category: "Engineering",
              subBranch: payload.department || facultyRecord?.department || "General",
              role: "Employee",
              title: facultyRecord?.designation || "Faculty / Staff Member",
              photoUrl: facultyRecord?.photoUrl || "",
              avatar: assignee.charAt(0).toUpperCase() || "E",
              permissions: ["tickets:create", "assets:view_assigned", "loaners:request"]
            });
          }
        }

        this.touch();
        break;
      }

      case "ASSET_UNASSIGN": {
        const targetId = String(payload.id || payload.tag || "");
        this.state.assets = this.state.assets.map(a => {
          if (a.id === targetId || a.tag === targetId) {
            return {
              ...a,
              status: "Available",
              assignedFacultyId: "",
              assignedTo: "",
              assignedUser: "Unassigned",
              assignedEmail: "",
              employeeEmail: "",
              timeline: [
                ...(a.timeline || []),
                {
                  date: new Date().toISOString().slice(0, 10),
                  event: "Returned to Available Pool",
                  notes: `Unassigned by ${actor} (${role})`
                }
              ]
            };
          }
          return a;
        });
        this.touch();
        break;
      }

      case "ASSET_ADD": {
        const newItems = Array.isArray(payload.assets) ? payload.assets : (payload.asset ? [payload.asset] : []);
        if (newItems.length > 0) {
          const existingIds = new Set(this.state.assets.map(a => a.id));
          const toAdd = newItems.filter(item => !existingIds.has(item.id));
          this.state.assets = [...toAdd, ...this.state.assets];
          this.touch();
        }
        break;
      }

      case "ASSET_UPDATE": {
        const targetId = String(payload.id || payload.tag || "");
        const updates = payload.updates || payload;
        this.state.assets = this.state.assets.map(a => {
          if (a.id === targetId || a.tag === targetId) {
            return { ...a, ...updates };
          }
          return a;
        });
        this.touch();
        break;
      }

      case "FACULTY_ADD": {
        const fac = payload.faculty || payload;
        const cleanName = (fac.fullName || "").trim().replace(/\s+/g, " ");
        if (!cleanName) break;
        const norm = cleanName.toLowerCase();
        const dup = this.state.faculty.some(f => f.normalizedName === norm);
        if (!dup) {
          const fid = (fac.facultyId || "").trim() || `FAC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
          const newRecord = {
            id: fid,
            facultyId: fid,
            fullName: cleanName,
            normalizedName: norm,
            department: (fac.department || "").trim(),
            designation: (fac.designation || "").trim(),
            email: (fac.email || "").trim().toLowerCase(),
            photoUrl: fac.photoUrl || "",
            photoPublicId: fac.photoPublicId || "",
            isActive: fac.isActive !== false
          };
          this.state.faculty = [newRecord, ...this.state.faculty];
          this.touch();
        }
        break;
      }

      case "FACULTY_UPDATE": {
        const targetId = String(payload.facultyId || payload.id || "");
        const updates = payload.updates || payload;
        let updatedFaculty = null;
        this.state.faculty = this.state.faculty.map(f => {
          if (f.facultyId === targetId || f.id === targetId) {
            const nextName = updates.fullName !== undefined ? updates.fullName.trim().replace(/\s+/g, " ") : f.fullName;
            updatedFaculty = {
              ...f,
              ...updates,
              fullName: nextName,
              normalizedName: nextName.toLowerCase()
            };
            return updatedFaculty;
          }
          return f;
        });
        // Keep linked assets' display name/email aligned when faculty profile changes
        if (updatedFaculty) {
          this.state.assets = this.state.assets.map(a => {
            if (a.assignedFacultyId === updatedFaculty.facultyId) {
              return {
                ...a,
                assignedTo: updatedFaculty.fullName,
                assignedUser: updatedFaculty.fullName,
                assignedEmail: updatedFaculty.email || a.assignedEmail || "",
                employeeEmail: updatedFaculty.email || a.employeeEmail || ""
              };
            }
            return a;
          });
        }
        this.touch();
        break;
      }

      case "FACULTY_DELETE": {
        const targetId = String(payload.facultyId || payload.id || "");
        if (targetId) {
          const removed = this.state.faculty.find(f => f.facultyId === targetId || f.id === targetId);
          this.state.faculty = this.state.faculty.filter(f => f.facultyId !== targetId && f.id !== targetId);
          this.state.deletedFacultyIds = Array.from(new Set([...(this.state.deletedFacultyIds || []), targetId]));
          if (removed) {
            const removedEmail = (removed.email || "").toLowerCase();
            const removedName = (removed.fullName || "").toLowerCase();
            this.state.registeredEmployees = this.state.registeredEmployees.filter(
              e =>
                e.facultyId !== targetId &&
                (!removedEmail || (e.email || "").toLowerCase() !== removedEmail) &&
                (!removedName || (e.name || "").toLowerCase() !== removedName)
            );
          }
          this.touch();
        }
        break;
      }

      case "ROOM_ADD": {
        const room = payload.room || payload;
        const cleanName = (room.name || "").trim().replace(/\s+/g, " ");
        if (!cleanName) break;
        const norm = cleanName.toLowerCase();
        const exists = (this.state.rooms || []).some(r => r.normalizedName === norm);
        if (!exists) {
          const rid = (room.roomId || "").trim() || `ROOM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
          this.state.rooms = [
            ...(this.state.rooms || []),
            {
              id: rid,
              roomId: rid,
              name: cleanName,
              normalizedName: norm,
              building: (room.building || "").trim(),
              department: (room.department || "").trim(),
              capacity: room.capacity !== undefined && room.capacity !== "" ? Number(room.capacity) : null,
              isActive: room.isActive !== false,
              isCustom: true
            }
          ];
          this.touch();
        }
        break;
      }

      case "ROOM_UPDATE": {
        const targetId = String(payload.roomId || payload.id || "");
        const updates = payload.updates || payload;
        let oldName = "";
        let newName = "";
        this.state.rooms = (this.state.rooms || []).map(r => {
          if (r.roomId === targetId || r.id === targetId) {
            oldName = r.name;
            newName = updates.name !== undefined ? updates.name.trim().replace(/\s+/g, " ") : r.name;
            return {
              ...r,
              ...updates,
              name: newName,
              normalizedName: newName.toLowerCase()
            };
          }
          return r;
        });
        if (oldName && newName && oldName !== newName) {
          this.state.assets = this.state.assets.map(a => {
            if (a.roomId === targetId || (a.labRoom && a.labRoom.trim().toLowerCase() === oldName.toLowerCase())) {
              return { ...a, labRoom: newName, roomId: targetId };
            }
            return a;
          });
        }
        this.touch();
        break;
      }

      case "ROOM_DELETE": {
        const targetId = String(payload.roomId || payload.id || "");
        if (targetId) {
          this.state.rooms = (this.state.rooms || []).filter(r => r.roomId !== targetId && r.id !== targetId);
          this.state.assets = this.state.assets.map(a => (a.roomId === targetId ? { ...a, roomId: "" } : a));
          this.touch();
        }
        break;
      }

      case "EMPLOYEE_REGISTER": {
        const emp = payload.employee || payload;
        const cleanEmail = (emp.email || "").trim().toLowerCase();
        if (cleanEmail) {
          const idx = this.state.registeredEmployees.findIndex(e => e.email.toLowerCase() === cleanEmail);
          if (idx >= 0) {
            this.state.registeredEmployees[idx] = { ...this.state.registeredEmployees[idx], ...emp };
          } else {
            this.state.registeredEmployees.unshift(emp);
          }
          this.touch();
        }
        break;
      }

      case "SUBSCRIPTION_ADD": {
        const sub = payload.subscription || payload;
        if (sub && sub.id) {
          this.state.subscriptions = [sub, ...this.state.subscriptions.filter(s => s.id !== sub.id)];
          this.touch();
        }
        break;
      }

      case "SUBSCRIPTION_UPDATE": {
        const targetId = String(payload.id || "");
        const updates = payload.updates || payload;
        this.state.subscriptions = this.state.subscriptions.map(s => {
          if (s.id === targetId) return { ...s, ...updates };
          return s;
        });
        this.touch();
        break;
      }

      case "SUBSCRIPTION_DELETE": {
        const targetId = String(payload.id || "");
        this.state.subscriptions = this.state.subscriptions.filter(s => s.id !== targetId);
        this.touch();
        break;
      }

      case "BULK_SYNC": {
        if (Array.isArray(payload.assets)) {
          this.state.assets = payload.assets;
        }
        if (Array.isArray(payload.subscriptions)) {
          this.state.subscriptions = payload.subscriptions;
        }
        if (Array.isArray(payload.registeredEmployees)) {
          this.state.registeredEmployees = payload.registeredEmployees;
        }
        if (Array.isArray(payload.faculty)) {
          this.state.faculty = this.dedupeFacultyList(payload.faculty);
        }
        if (Array.isArray(payload.rooms)) {
          this.state.rooms = payload.rooms;
        }
        this.touch();
        break;
      }

      default:
        break;
    }

    return {
      success: true,
      lastModified: this.state.lastModified,
      version: this.state.version
    };
  }

  // --- FACULTY HELPERS FOR REST ROUTES ---
  getFaculty() {
    return this.state.faculty || [];
  }

  getFacultyById(id) {
    const target = String(id || "").toLowerCase().trim();
    return (this.state.faculty || []).find(
      f => f.facultyId?.toLowerCase() === target || f.id?.toLowerCase() === target
    ) || null;
  }

  findFacultyByName(name) {
    const clean = String(name || "").trim().replace(/\s+/g, " ").toLowerCase();
    if (!clean) return null;
    return (this.state.faculty || []).find(f => {
      if (f.normalizedName === clean) return true;
      if (Array.isArray(f.aliases)) {
        return f.aliases.some(al => al.toLowerCase() === clean);
      }
      return false;
    }) || null;
  }

  // --- ROOM HELPERS FOR REST ROUTES ---
  getRoomsWithCounts() {
    const roomMap = new Map();

    // Only keep managed rooms (the 7 canonical rooms + any Admin-added custom rooms)
    for (const r of this.state.rooms || []) {
      const key = (r.name || "").trim().replace(/\s+/g, " ").toLowerCase();
      if (!key) continue;
      roomMap.set(key, {
        ...r,
        id: r.roomId || r.id,
        assetCount: 0
      });
    }

    // Count assets dynamically per room from actual asset records
    for (const asset of this.state.assets || []) {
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

    return Array.from(roomMap.values());
  }

  // --- ASSET HELPERS FOR REST ROUTES ---
  getAssets(user = null, filter = {}) {
    let list = [...this.state.assets];

    // Strictly scope Employee role to only their assigned equipment
    if (user && user.role === "Employee") {
      const uName = (user.name || "").toLowerCase().trim();
      const uEmail = (user.email || "").toLowerCase().trim();
      const uFacultyId = (user.facultyId || "").toLowerCase().trim();
      const uAliases = Array.isArray(user.aliases) ? user.aliases.map(a => a.toLowerCase().trim()) : [];
      const namesToMatch = [uName, ...uAliases].filter(Boolean);

      list = list.filter(a => {
        if (a.status !== "Assigned") return false;
        const aTo = (a.assignedTo || a.assignee || "").toLowerCase().trim();
        const aUser = (a.assignedUser || "").toLowerCase().trim();
        const aEmail = (a.assignedEmail || a.employeeEmail || "").toLowerCase().trim();
        const aFacId = (a.assignedFacultyId || "").toLowerCase().trim();

        const matchesFacId = Boolean(uFacultyId && aFacId === uFacultyId);
        const matchesEmail = Boolean(uEmail && aEmail === uEmail);
        const matchesName = namesToMatch.some(n => {
          const firstNameU = n.split(" ")[0] || "";
          const firstNameA = (aTo || aUser) ? (aTo || aUser).split(" ")[0] : "";
          return (
            aTo === n ||
            aUser === n ||
            (aTo && aTo !== "unassigned" && (aTo.includes(n) || n.includes(aTo))) ||
            (aUser && aUser !== "unassigned" && (aUser.includes(n) || n.includes(aUser))) ||
            (firstNameU.length > 2 && firstNameU === firstNameA)
          );
        });

        return matchesFacId || matchesEmail || matchesName;
      });
    }

    if (filter.status) {
      list = list.filter(a => a.status?.toLowerCase() === filter.status.toLowerCase());
    }
    if (filter.department) {
      list = list.filter(a => (a.department || a.subBranch)?.toLowerCase() === filter.department.toLowerCase());
    }
    if (filter.room) {
      const rKey = filter.room.trim().replace(/\s+/g, " ").toLowerCase();
      list = list.filter(a => {
        const aRoom = (a.labRoom || a.roomName || a.location || "").trim().replace(/\s+/g, " ").toLowerCase();
        const aRoomId = (a.roomId || "").toLowerCase();
        return aRoom === rKey || aRoomId === rKey;
      });
    }
    if (filter.facultyId) {
      const fid = filter.facultyId.toLowerCase().trim();
      list = list.filter(a => (a.assignedFacultyId || "").toLowerCase() === fid);
    }
    if (filter.search) {
      const q = filter.search.toLowerCase().trim();
      list = list.filter(a =>
        a.name?.toLowerCase().includes(q) ||
        a.id?.toLowerCase().includes(q) ||
        a.tag?.toLowerCase().includes(q) ||
        a.serialNumber?.toLowerCase().includes(q) ||
        a.assignedTo?.toLowerCase().includes(q) ||
        a.assignedUser?.toLowerCase().includes(q) ||
        a.category?.toLowerCase().includes(q) ||
        a.location?.toLowerCase().includes(q) ||
        a.labRoom?.toLowerCase().includes(q)
      );
    }

    return list;
  }

  getAssetById(id) {
    const target = String(id || "").toLowerCase();
    return this.state.assets.find(a => 
      (a.id && a.id.toLowerCase() === target) ||
      (a.tag && a.tag.toLowerCase() === target) ||
      (a.serialNumber && a.serialNumber.toLowerCase() === target)
    ) || null;
  }

  // --- EMPLOYEE HELPERS FOR REST ROUTES ---
  getEmployees() {
    return this.state.registeredEmployees;
  }

  findEmployee(email) {
    const clean = String(email || "").toLowerCase().trim();
    return this.state.registeredEmployees.find(e => e.email.toLowerCase() === clean) || null;
  }

  // --- SUBSCRIPTIONS HELPERS ---
  getSubscriptions(filter = {}) {
    let list = [...this.state.subscriptions];
    if (filter.status) {
      list = list.filter(s => s.status?.toLowerCase() === filter.status.toLowerCase());
    }
    if (filter.department) {
      list = list.filter(s => s.department?.toLowerCase() === filter.department.toLowerCase());
    }
    return list;
  }
}

export const syncStore = new SyncStore();
export default syncStore;
