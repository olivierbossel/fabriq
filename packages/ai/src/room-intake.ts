import { askModel, notesLanguage, problemLines, type AskOptions, type AskResult, type IntakeProblem } from "./intake.ts";

/**
 * Reading the sketch of a room seen from above. The model says where things are on the image and which dimensions are
 * written; it never computes the plan: the app does, from what is written (the desktop app's lib/scene/solve-plan.ts).
 */

/** A place on the image, in pixels from its top left corner. */
export type RoomPoint = [number, number];

export interface RoomWall {
  id: string;
  from: RoomPoint;
  to: RoomPoint;
  /** Written length and thickness (mm); null: not written. */
  length: number | null;
  thickness: number | null;
  /** Stands inside the room rather than around it. */
  inner: boolean;
  /** Ends the drawing cuts: the wall goes on past them. */
  cutFrom: boolean;
  cutTo: boolean;
}

export interface RoomOpening {
  kind: "window" | "door" | "opening";
  /** The wall's id; null: the nearest one. */
  wall: string | null;
  from: RoomPoint;
  to: RoomPoint;
  width: number | null;
  sill: number | null;
  height: number | null;
  /** Doors: which end the hinges are at, and whether the leaf is drawn inside the room. */
  hinge: "from" | "to";
  swing: "in" | "out";
  unsure: boolean;
}

/** A thing with a footprint: [left, top, right, bottom] on the image, and its sizes along those sides when written. */
export interface RoomBox {
  box: [number, number, number, number];
  /** The wall it stands against; null: none. */
  wall: string | null;
  /** Written size along its wall, and out from it. */
  width: number | null;
  depth: number | null;
  unsure: boolean;
}

export interface RoomObstacle extends RoomBox {
  kind: "pillar" | "beam" | "radiator" | "chimney";
  height: number | null;
}

export interface RoomSlope {
  wall: string;
  low: number | null;
  depth: number | null;
}

/** A dimension written between two places (not the full length of one wall, opening or unit). */
export interface RoomDimension {
  mm: number;
  from: RoomPoint;
  to: RoomPoint;
}

export interface RoomReading {
  roomType: string | null;
  ceiling: number | null;
  walls: RoomWall[];
  openings: RoomOpening[];
  obstacles: RoomObstacle[];
  slopes: RoomSlope[];
  furniture: RoomBox[];
  dimensions: RoomDimension[];
  /** What the model says it is not sure of. */
  notes: string[];
}

export interface RoomIntakeOptions extends AskOptions {
  /** The image's size in pixels: places are given in it. */
  width: number;
  height: number;
  /** The types of room it may name. */
  roomTypes: readonly string[];
  locale?: string;
  /** Reading again: the answer before, and what the person said about it. */
  previous?: RoomReading | undefined;
  correction?: string | undefined;
}

export type RoomIntakeResult = AskResult<RoomReading>;

export const ROOM_INSTRUCTION = "Read this sketch of a room seen from above. Answer with the JSON object only.";

export function roomSystemPrompt(roomTypes: readonly string[]): string {
  return `You read sketches of a room seen from above (a floor plan), usually drawn by hand by a joiner on site, and describe what is drawn as JSON. The software computes the plan: you only say WHERE things are on the image and WHICH dimensions are written.

How such sketches are drawn:
- A wall is a thick line, a double line or a single line around the room. Give its face on the room's side.
- A door is a gap in a wall, often with an arc (its swing) and a line (its leaf). A gap without a leaf is an opening.
- A window is thin parallel lines in a wall, or a gap closed by a thin line.
- A BOX WITH A CROSS (two diagonals) is a piece of furniture that the workshop builds: list it under "furniture", never as an obstacle. Other furniture that is merely sketched is left out.
- A radiator is a thin box along a wall, often under a window. A filled or hatched box is a pillar, or a chimney breast when it is against a wall. Dashed lines across the room are a beam.
- A dimension line has a number at its middle and ends at what it measures. A dimension line is never a wall.

The object:
{
  "notes": ["what is unclear, one short sentence each; [] when all is clear"],
  "roomType": ${roomTypes.map((t) => `"${t}"`).join(" | ")} | null,
  "ceiling": ceiling height in mm when written, else null,
  "walls": [{ "id": "w1", "from": [x, y], "to": [x, y], "length": mm | null, "thickness": mm | null, "inner": false, "cutFrom": false, "cutTo": false }],
  "openings": [{ "kind": "window" | "door" | "opening", "wall": "w1", "from": [x, y], "to": [x, y], "width": mm | null, "sill": mm | null, "height": mm | null, "hinge": "from" | "to", "swing": "in" | "out", "unsure": false }],
  "furniture": [{ "box": [left, top, right, bottom], "wall": "w1" | null, "width": mm | null, "depth": mm | null, "unsure": false }],
  "obstacles": [{ "kind": "pillar" | "beam" | "radiator" | "chimney", "box": [left, top, right, bottom], "wall": "w1" | null, "width": mm | null, "depth": mm | null, "height": mm | null, "unsure": false }],
  "slopes": [{ "wall": "w1", "low": mm | null, "depth": mm | null }],
  "dimensions": [{ "mm": 1200, "from": [x, y], "to": [x, y] }]
}

Rules:
- Places are pixels of the image, origin at its top left corner, x to the right and y down.
- List the walls around the room in order, each starting where the one before ends. A wall with a door or a window in it stays ONE wall from corner to corner. Give only the walls that are drawn: never close the room yourself. "cutFrom" / "cutTo": that end is where the drawing stops (a break line, or a wall simply left open), not a corner.
- "inner": true for a wall that stands inside the room.
- "width" of furniture and obstacles is along the wall, "depth" out from it. "wall" is the wall behind its back.
- Lengths are in mm. Convert: 2.40 m and 240 cm are 2400. On a plan, numbers such as 420 or 3.85 for a room are centimetres and metres.
- "length", "width", "depth" and the like hold ONLY numbers that are written on the sketch. Never measure, guess or compute one: give null.
- Every other written dimension (from a corner to a window, between two things, a chain, an overall size) goes in "dimensions", its "from" and "to" at the two places it measures, not at the number. Do not repeat one already given as a length or width. Give dimensions that contradict each other as they are written.
- "low" is the height of a sloped ceiling at its wall, "depth" how far from the wall it reaches the full height.
- "unsure": true when you are not sure what the thing is or where it is.`;
}

/* ---------- answer ---------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

/**
 * The reading in an answer, with what is wrong with it. Pieces that cannot be used are left out of `reading`, which is
 * null when no wall can: the last answer is then still worth something.
 */
export function readRoom(data: unknown, size: { width: number; height: number }, roomTypes: readonly string[]): { reading: RoomReading | null; problems: IntakeProblem[] } {
  const o = isObj(data) ? (isObj(data.room) ? data.room : data) : {};
  const problems: IntakeProblem[] = [];
  const problem = (path: string, code: string, message: string) => problems.push({ path, code, message });
  // A little past the edge is a wall along it.
  const slack = 0.05;
  const inX = (x: number) => x >= -size.width * slack && x <= size.width * (1 + slack);
  const inY = (y: number) => y >= -size.height * slack && y <= size.height * (1 + slack);

  const point = (v: unknown, path: string): RoomPoint | null => {
    const p = Array.isArray(v) && v.length === 2 ? v.map(num) : [null, null];
    if (p[0] !== null && p[1] !== null && inX(p[0]!) && inY(p[1]!)) return [p[0]!, p[1]!];
    problem(path, "bad_point", `must be [x, y] in pixels of the image (${size.width} × ${size.height})`);
    return null;
  };
  const boxOf = (v: unknown, path: string): RoomBox["box"] | null => {
    const b = Array.isArray(v) && v.length === 4 ? v.map(num) : [];
    const [l, t, r, d] = b;
    if (b.length === 4 && b.every((x) => x !== null) && inX(l!) && inX(r!) && inY(t!) && inY(d!) && l !== r && t !== d) return [Math.min(l!, r!), Math.min(t!, d!), Math.max(l!, r!), Math.max(t!, d!)];
    problem(path, "bad_box", `must be [left, top, right, bottom] in pixels of the image (${size.width} × ${size.height})`);
    return null;
  };
  /** A written length: null when absent or not believable (then a problem). */
  const mm = (v: unknown, path: string, min = 1, max = 50000): number | null => {
    if (v === null || v === undefined) return null;
    const n = num(v);
    if (n !== null && n >= min && n <= max) return Math.round(n);
    problem(path, "bad_length", `must be a length in mm between ${min} and ${max}, or null when it is not written`);
    return null;
  };

  const ids = new Set<string>();
  const walls = list(o.walls).flatMap((w, i): RoomWall[] => {
    const path = `walls.${i}`;
    if (!isObj(w)) return [];
    const from = point(w.from, `${path}.from`);
    const to = point(w.to, `${path}.to`);
    if (!from || !to) return [];
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 2) {
      problem(path, "no_length", "its two ends are at the same place");
      return [];
    }
    let id = typeof w.id === "string" && w.id.trim() ? w.id.trim().slice(0, 40) : `w${i + 1}`;
    while (ids.has(id)) id = `${id}_`;
    ids.add(id);
    return [{ id, from, to, length: mm(w.length, `${path}.length`, 10), thickness: mm(w.thickness, `${path}.thickness`, 20, 1500), inner: w.inner === true, cutFrom: w.cutFrom === true, cutTo: w.cutTo === true }];
  });
  if (!walls.some((w) => !w.inner)) problem("walls", "no_wall", "no wall around the room is given: list every wall that is drawn");

  const wallOf = (v: unknown, path: string): string | null => {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "string" && ids.has(v.trim())) return v.trim();
    problem(path, "unknown_wall", `must be the id of one of the walls (${[...ids].join(", ")})`);
    return null;
  };
  const openings = list(o.openings).flatMap((x, i): RoomOpening[] => {
    const path = `openings.${i}`;
    if (!isObj(x)) return [];
    const from = point(x.from, `${path}.from`);
    const to = point(x.to, `${path}.to`);
    if (!from || !to) return [];
    const kind = x.kind === "window" || x.kind === "door" || x.kind === "opening" ? x.kind : null;
    if (!kind) problem(`${path}.kind`, "bad_kind", 'must be "window", "door" or "opening"');
    return [{
      kind: kind ?? "opening", wall: wallOf(x.wall, `${path}.wall`), from, to, width: mm(x.width, `${path}.width`, 50), sill: mm(x.sill, `${path}.sill`, 0, 5000), height: mm(x.height, `${path}.height`, 50, 10000),
      hinge: x.hinge === "to" ? "to" : "from", swing: x.swing === "out" ? "out" : "in", unsure: x.unsure === true || !kind,
    }];
  });
  const boxed = (x: Obj, path: string): RoomBox[] => {
    const box = boxOf(x.box, `${path}.box`);
    return box ? [{ box, wall: wallOf(x.wall, `${path}.wall`), width: mm(x.width, `${path}.width`), depth: mm(x.depth, `${path}.depth`), unsure: x.unsure === true }] : [];
  };
  const furniture = list(o.furniture).flatMap((x, i) => (isObj(x) ? boxed(x, `furniture.${i}`) : []));
  const obstacles = list(o.obstacles).flatMap((x, i): RoomObstacle[] => {
    const path = `obstacles.${i}`;
    if (!isObj(x)) return [];
    const kind = x.kind === "pillar" || x.kind === "beam" || x.kind === "radiator" || x.kind === "chimney" ? x.kind : null;
    if (!kind) problem(`${path}.kind`, "bad_kind", 'must be "pillar", "beam", "radiator" or "chimney" (a box with a cross goes in "furniture")');
    return kind ? boxed(x, path).map((b) => ({ ...b, kind, height: mm(x.height, `${path}.height`) })) : [];
  });
  const slopes = list(o.slopes).flatMap((x, i): RoomSlope[] => {
    if (!isObj(x)) return [];
    const wall = wallOf(x.wall ?? "?", `slopes.${i}.wall`);
    return wall ? [{ wall, low: mm(x.low, `slopes.${i}.low`, 0, 10000), depth: mm(x.depth, `slopes.${i}.depth`) }] : [];
  });
  const dimensions = list(o.dimensions).flatMap((x, i): RoomDimension[] => {
    if (!isObj(x)) return [];
    const path = `dimensions.${i}`;
    const from = point(x.from, `${path}.from`);
    const to = point(x.to, `${path}.to`);
    const value = mm(x.mm ?? "?", `${path}.mm`);
    return from && to && value !== null ? [{ mm: value, from, to }] : [];
  });
  const notes = list(o.notes).filter((n): n is string => typeof n === "string" && n.trim() !== "").map((n) => n.trim().slice(0, 300)).slice(0, 20);
  const reading: RoomReading | null = walls.some((w) => !w.inner)
    ? { roomType: typeof o.roomType === "string" && roomTypes.includes(o.roomType) ? o.roomType : null, ceiling: mm(o.ceiling, "ceiling", 1500, 10000), walls, openings, obstacles, slopes, furniture, dimensions, notes }
    : null;
  return { reading, problems };
}

const repair = (previous: string, problems: readonly IntakeProblem[]) => [
  `Your previous answer was rejected by the software. Problems (path · code · message):\n${problemLines(problems)}`,
  `Your previous answer:\n${previous.slice(0, 12000)}`,
  "Look at the sketch again, fix every problem listed, and return the complete corrected JSON object.",
].join("\n\n");

/** Reads the sketch of a room. An answer wrong in places goes back for repair; the last one is used for what is right in it. */
export function runRoomIntake(o: RoomIntakeOptions): Promise<RoomIntakeResult> {
  const language = notesLanguage(o.locale);
  const said = o.correction?.trim();
  const firstText = [
    `${ROOM_INSTRUCTION} The image is ${o.width} × ${o.height} pixels.${language ? ` ${language}` : ""}`,
    o.previous ? `You read it before:\n${JSON.stringify(o.previous)}` : "",
    said ? `The person who knows the room says about that reading:\n${said}\nLook at the sketch again with this in mind, correct what it concerns, keep the rest, and give the complete object.` : "",
  ].filter(Boolean).join("\n\n");
  return askModel<RoomReading>(o, {
    system: roomSystemPrompt(o.roomTypes), firstText, repair,
    accept: (data, last) => {
      const { reading, problems } = readRoom(data, o, o.roomTypes);
      return reading && (last || problems.length === 0) ? { value: reading } : { problems };
    },
  });
}
