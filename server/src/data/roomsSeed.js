// Canonical 7 rooms requested for ISE / AssetOrbit room-wise filtering
export const CANONICAL_ROOMS = [
  {
    roomId: "ROOM-01",
    name: "Classroom Room 30 (Smart Board & Projector)",
    normalizedName: "classroom room 30 (smart board & projector)",
    building: "Academic Block",
    department: "ISE",
    capacity: 60,
    isActive: true
  },
  {
    roomId: "ROOM-02",
    name: "Classroom Room 31 (Projector)",
    normalizedName: "classroom room 31 (projector)",
    building: "Academic Block",
    department: "ISE",
    capacity: 60,
    isActive: true
  },
  {
    roomId: "ROOM-03",
    name: "Classroom Room 32 (Projector)",
    normalizedName: "classroom room 32 (projector)",
    building: "Academic Block",
    department: "ISE",
    capacity: 60,
    isActive: true
  },
  {
    roomId: "ROOM-04",
    name: "ISE Seminar Hall (Projector)",
    normalizedName: "ise seminar hall (projector)",
    building: "Academic Block",
    department: "ISE",
    capacity: 120,
    isActive: true
  },
  {
    roomId: "ROOM-05",
    name: "ISE Lab 1",
    normalizedName: "ise lab 1",
    building: "ISE Block",
    department: "ISE",
    capacity: 40,
    isActive: true
  },
  {
    roomId: "ROOM-06",
    name: "ISE Lab 2",
    normalizedName: "ise lab 2",
    building: "ISE Block",
    department: "ISE",
    capacity: 40,
    isActive: true
  },
  {
    roomId: "ROOM-07",
    name: "ISE Lab 3",
    normalizedName: "ise lab 3",
    building: "ISE Block",
    department: "ISE",
    capacity: 40,
    isActive: true
  }
];

const LAB_1_IDS = new Set([
  "AST-ISE-001", "AST-ISE-002", "AST-ISE-007", "AST-ISE-008",
  "AST-ISE-012", "AST-ISE-013", "AST-ISE-016", "AST-ISE-026",
  "AST-ISE-033", "AST-ISE-034", "AST-ISE-038"
]);

const LAB_2_IDS = new Set([
  "AST-ISE-004", "AST-ISE-005", "AST-ISE-009", "AST-ISE-014",
  "AST-ISE-015", "AST-ISE-017", "AST-ISE-018", "AST-ISE-027",
  "AST-ISE-030", "AST-ISE-035", "AST-ISE-039", "AST-ISE-040",
  "AST-ISE-041", "AST-ISE-042"
]);

const LAB_3_IDS = new Set([
  "AST-ISE-003", "AST-ISE-006", "AST-ISE-010", "AST-ISE-011",
  "AST-ISE-019", "AST-ISE-020", "AST-ISE-021", "AST-ISE-028",
  "AST-ISE-031", "AST-ISE-032", "AST-ISE-036", "AST-ISE-037"
]);

/**
 * Normalize any legacy room name / asset ID into one of the 7 canonical rooms.
 */
export function resolveCanonicalRoomForAsset(asset) {
  if (!asset) return CANONICAL_ROOMS[4]; // ISE Lab 1
  const existingNorm = (asset.labRoom || "").trim().replace(/\s+/g, " ").toLowerCase();
  const exact = CANONICAL_ROOMS.find(r => r.normalizedName === existingNorm);
  if (exact) return exact;

  const id = String(asset.id || asset.tag || "").toUpperCase();
  if (id === "AST-ISE-022") return CANONICAL_ROOMS[3]; // ISE Seminar Hall (Projector)
  if (id === "AST-ISE-023" || id === "AST-ISE-029") return CANONICAL_ROOMS[0]; // Classroom Room 30 (Smart Board & Projector)
  if (id === "AST-ISE-024") return CANONICAL_ROOMS[1]; // Classroom Room 31 (Projector)
  if (id === "AST-ISE-025") return CANONICAL_ROOMS[2]; // Classroom Room 32 (Projector)
  if (LAB_1_IDS.has(id)) return CANONICAL_ROOMS[4]; // ISE Lab 1
  if (LAB_2_IDS.has(id)) return CANONICAL_ROOMS[5]; // ISE Lab 2
  if (LAB_3_IDS.has(id)) return CANONICAL_ROOMS[6]; // ISE Lab 3

  if (existingNorm.includes("seminar")) return CANONICAL_ROOMS[3];
  if (existingNorm.includes("30")) return CANONICAL_ROOMS[0];
  if (existingNorm.includes("31")) return CANONICAL_ROOMS[1];
  if (existingNorm.includes("32")) return CANONICAL_ROOMS[2];
  if (existingNorm.includes("lab 3") || existingNorm.includes("lab3")) return CANONICAL_ROOMS[6];
  if (existingNorm.includes("lab 2") || existingNorm.includes("lab2")) return CANONICAL_ROOMS[5];
  return CANONICAL_ROOMS[4]; // Default ISE Lab 1
}
