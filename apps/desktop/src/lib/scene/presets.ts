import type { EnvironmentId, FloorKind, RoomPreset } from "@timbr/project-file";

/**
 * What the room presets, floors and environments are made of. Data only (no three.js), shared by the room maths, the
 * 3D scene and the interface. Lengths in mm.
 */

/** The objects there are models of, in the order they are offered. */
export const PROP_KINDS = [
  "plant", "rug", "runner", "floorLamp", "tableLamp",
  "sofa", "coffeeTable", "sideTable",
  "counter", "stool", "pendant", "bowl",
  "desk", "chair",
  "bed", "nightstand",
  "bench", "mirror", "coatRack",
] as const;
export type PropKind = (typeof PROP_KINDS)[number];

/** Length of the kitchen counter prop along its wall (sink, crock and hob side by side). */
export const COUNTER_LENGTH = 1800;
/** How far the floor plant's stems and leaves reach from its pot's axis, mm; it stands that far (plus a gap) from the furniture. */
export const FLOOR_PLANT_SPREAD = 380;

export interface RoomPresetSpec {
  /** Smallest room for the preset (inside), mm. */
  width: number;
  depth: number;
  /** Clear floor kept on each side of the furniture before the side walls. */
  side: number;
  /** Clear floor kept in front of the furniture (where the camera stands). */
  front: number;
  wallColor: string;
  floor: FloorKind;
  window: boolean;
  /** Props of the preset, placed by the room layout. */
  props: PropKind[];
  /** A cyclorama-like studio: no ceiling, no skirting, the floor meets the wall in a soft light. */
  studio?: boolean;
}

export const ROOM_SPECS: Record<RoomPreset, RoomPresetSpec> = {
  kitchen: { width: 4200, depth: 4200, side: 1500, front: 2600, wallColor: "#eeebe5", floor: "tiles", window: true, props: ["counter", "bowl", "plant", "runner"] },
  living: { width: 5200, depth: 4800, side: 1500, front: 3000, wallColor: "#ebe7e0", floor: "oak", window: true, props: ["sofa", "sideTable", "rug", "coffeeTable", "plant", "floorLamp"] },
  bedroom: { width: 5600, depth: 4400, side: 2200, front: 2800, wallColor: "#e9e6e1", floor: "carpet", window: true, props: ["bed", "nightstand", "tableLamp", "rug", "plant"] },
  office: { width: 4200, depth: 4000, side: 1400, front: 2600, wallColor: "#e7e8e4", floor: "oak", window: true, props: ["desk", "chair", "tableLamp", "plant"] },
  entrance: { width: 3600, depth: 3600, side: 1100, front: 2400, wallColor: "#ede9e2", floor: "tiles", window: false, props: ["bench", "mirror", "runner", "coatRack", "plant"] },
  studio: { width: 4400, depth: 4400, side: 1400, front: 2600, wallColor: "#e4e2de", floor: "concrete", window: false, props: [], studio: true },
};

export interface FloorSpec {
  /** Texture set under /scene/textures (`<set>_diff.jpg`, `_nor.jpg`, `_rough.jpg`). */
  set: string;
  /** Real size of one texture tile, mm (from the source's dimensions). */
  tile: number;
  roughness: number;
  /** Clear lacquer on top (parquet), 0–1. */
  clearcoat: number;
  /** Colour multiplied with the texture. */
  tint: string;
}

export const FLOOR_SPECS: Record<FloorKind, FloorSpec> = {
  oak: { set: "parquet", tile: 3400, roughness: 0.55, clearcoat: 0.18, tint: "#ffffff" },
  tiles: { set: "tiles", tile: 1900, roughness: 0.4, clearcoat: 0.15, tint: "#ffffff" },
  concrete: { set: "concrete", tile: 2000, roughness: 0.75, clearcoat: 0.1, tint: "#d9d6d1" },
  carpet: { set: "carpet", tile: 1000, roughness: 1, clearcoat: 0, tint: "#cfc8bd" },
};

export interface EnvironmentSpec {
  /** The HDRI's Poly Haven id; files `/scene/hdri/<id>_1k.hdr` and the preview `/scene/hdri/<id>.jpg`. */
  hdri: string;
  /** The 4k version (downloaded on demand): size and SHA-256. */
  hd: { size: number; sha256: string };
  /** Exposure of the final image (linear multiplier before tone mapping). */
  exposure: number;
  /** Camera white balance (multipliers per channel) that keeps the light's mood without a colour cast. */
  whiteBalance: [number, number, number];
  /** Elevation of the sun brought through the window, degrees (the HDRI's own sun when it has one). */
  sunElevation: number;
}

/** The environments, matched to the time of day. CC0, Poly Haven (authors in design.md and Settings › About). */
export const ENVIRONMENT_SPECS: Record<EnvironmentId, EnvironmentSpec> = {
  morning: { hdri: "spruit_sunrise", hd: { size: 23830974, sha256: "b5654f184ffa7f6e4f08d6ac5c59b46556f384dfdc2c9e8f3b982c8f4aff5b46" }, exposure: 1.6, whiteBalance: [0.96, 1, 1.06], sunElevation: 14 },
  midday: { hdri: "meadow_2", hd: { size: 25792146, sha256: "69d2ff4b090f0da4e4cd4b5a83ff7e898f085db8b18e1cbe9c624e5760fad964" }, exposure: 1.1, whiteBalance: [0.96, 1, 1.05], sunElevation: 40 },
  overcast: { hdri: "kloofendal_overcast", hd: { size: 25195459, sha256: "34ea1a9cdb9a378db3d14f7ecc52ffefdcb9cf2787b51a1c1df96eb8b38f72f5" }, exposure: 2.2, whiteBalance: [1.02, 1, 0.98], sunElevation: 30 },
  evening: { hdri: "venice_sunset", hd: { size: 22841596, sha256: "f243a060f84df1437705d2e50bbdbcce66aa55ddb2d913c18eb3f87873213b10" }, exposure: 1.9, whiteBalance: [0.9, 1, 1.12], sunElevation: 8 },
};

/** Where the bundled scene assets are served from. */
export const SCENE_ASSETS = "/scene";
export const hdriUrl = (id: string) => `${SCENE_ASSETS}/hdri/${id}_1k.hdr`;
export const hdriPreviewUrl = (id: string) => `${SCENE_ASSETS}/hdri/${id}.jpg`;
export const hdUrl = (id: string) => `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/${id}_4k.hdr`;
export const textureUrl = (set: string, map: "diff" | "nor" | "rough") => `${SCENE_ASSETS}/textures/${set}_${map}.jpg`;
export const OIDN_WEIGHTS = `${SCENE_ASSETS}/oidn/rt_hdr_alb_nrm_small.tza`;

/** Wall colours offered (paint, not board data). */
export const WALL_COLOURS = ["#ebe7e0", "#f4f2ee", "#e4e2de", "#d9d3c7", "#c9cfc6", "#c8cdd3", "#3c4043"] as const;
