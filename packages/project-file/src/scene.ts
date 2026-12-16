import { isLibraryTextureId, LEGACY_MEUBLE_ID } from "@timbr/engine";
import { z } from "zod";
import { RoomPlanSchema } from "./room-plan.ts";

/**
 * The presentation scene of a project (`scene.json`): the room the furniture is shown in, the light, where the furniture
 * stands, the camera, the render settings and the renders made so far. Lengths in mm; every field has a default so an
 * older or partial scene (`{ schemaVersion: 1 }`, written before scenes existed) reads as the default scene.
 */

/** 2: `placements` by meuble instead of one `furniture` placement (version 1 scenes migrate when read). */
export const SCENE_SCHEMA_VERSION = 2;

export const ROOM_PRESETS = ["kitchen", "living", "bedroom", "office", "entrance", "studio"] as const;
export type RoomPreset = (typeof ROOM_PRESETS)[number];

export const FLOORS = ["oak", "tiles", "concrete", "carpet"] as const;
export type FloorKind = (typeof FLOORS)[number];

export const ENVIRONMENTS = ["morning", "midday", "overcast", "evening"] as const;
export type EnvironmentId = (typeof ENVIRONMENTS)[number];

export const BACKGROUNDS = ["visible", "blurred", "hidden"] as const;

export const CAMERA_PRESETS = ["front", "left", "right", "closeUp", "free"] as const;
export type CameraPreset = (typeof CAMERA_PRESETS)[number];

export const ASPECTS = ["16:9", "4:3", "1:1", "a4"] as const;
export type Aspect = (typeof ASPECTS)[number];

/** The long side of the output image, in pixels. */
export const OUTPUT_SIZES = [1920, 2560, 3840] as const;
export type OutputSize = (typeof OUTPUT_SIZES)[number];

/** Samples per pixel offered; the first is the draft quality. */
export const SAMPLE_COUNTS = [32, 128, 256, 512] as const;

export const RENDER_ENGINES = ["pathtraced", "fast"] as const;
export type RenderEngine = (typeof RENDER_ENGINES)[number];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const vec3 = z.tuple([z.number(), z.number(), z.number()]);

/**
 * A texture on a room surface (the floor, or every wall): a built-in veneer (`oak`, `walnut`) or a library texture
 * (`tex_…`), shown at its real size, turned a quarter and scaled like a board's finish.
 */
export const SurfaceTextureSchema = z.object({
  textureId: z.string().min(1).max(64),
  rotation: z.union([z.literal(0), z.literal(90)]).default(0),
  scale: z.number().min(0.1).max(10).default(1),
});
export type SurfaceTexture = z.infer<typeof SurfaceTextureSchema>;

/**
 * A room surface's texture, or null (the built-in floor, painted walls). Absent in scenes saved before room textures;
 * a value this version cannot read is dropped rather than failing the whole scene.
 */
const surfaceTexture = SurfaceTextureSchema.nullable().default(null).catch(null);

export const RoomSchema = z.object({
  preset: z.enum(ROOM_PRESETS).default("living"),
  /** Inside width and depth; null: sized to the furniture and the preset. */
  width: z.number().min(1500).max(20000).nullable().default(null),
  depth: z.number().min(1500).max(20000).nullable().default(null),
  height: z.number().min(2200).max(5000).default(2600),
  wallColor: hex.default("#ebe7e0"),
  floor: z.enum(FLOORS).default("oak"),
  /** A texture over the floor; `floor` stays the fallback when the texture is missing from the library. */
  floorTexture: surfaceTexture,
  /** A texture on every wall instead of the painted `wallColor`. */
  wallTexture: surfaceTexture,
  window: z.boolean().default(true),
  door: z.boolean().default(false),
  /** Furniture and objects placed automatically to give the scale (sofa, stools, plant…); see `objects` and `decor`. */
  props: z.boolean().default(true),
  /**
   * The plan of the real room; null: a standard room. One this version cannot read is dropped rather than failing the
   * whole scene.
   */
  plan: RoomPlanSchema.nullable().default(null).catch(null),
});
export type Room = z.infer<typeof RoomSchema>;

export const EnvironmentSchema = z.object({
  id: z.enum(ENVIRONMENTS).default("midday"),
  /** Turn of the environment in degrees, added to the turn that brings its sun through the window. */
  rotation: z.number().min(-180).max(180).default(0),
  /** Multiplies the light of the environment and its sun. */
  intensity: z.number().min(0.1).max(4).default(1),
  background: z.enum(BACKGROUNDS).default("visible"),
});
export type Environment = z.infer<typeof EnvironmentSchema>;

/** A front set open in Present: its design path and how far it opens (1: as far as its hardware allows). */
export const OpenFrontSchema = z.object({
  source: z.string().min(1).max(300),
  amount: z.number().min(0).max(1),
});
export type OpenFront = z.infer<typeof OpenFrontSchema>;

/** How the fronts of a meuble are shown and whether its open shelves are dressed. */
const frontsFields = {
  doorsOpen: z.boolean().default(false),
  /**
   * With `doorsOpen`: null opens every front fully; a list opens only those fronts (design paths), each by its amount
   * (0–1 of the hinge angle or runner length its hardware allows), in the order the user set them (the last one wins
   * when two cannot both open). Ignored while `doorsOpen` is false. Older scenes stored bare paths: each reads as
   * fully open.
   */
  openFronts: z.array(z.union([z.string().min(1).max(300).transform((source) => ({ source, amount: 1 })), OpenFrontSchema])).max(500).nullable().default(null),
  /** Present mode dresses the open shelves (books, ceramics, a plant): pictures only, never the design. */
  styling: z.boolean().default(true),
};

/** The single placement of version 1 scenes (kept to read them). */
export const FurniturePlacementSchema = z.object({
  /** Shift along the back wall from its centre, mm (positive to the right). */
  offset: z.number().min(-20000).max(20000).default(0),
  ...frontsFields,
});
export type FurniturePlacement = z.infer<typeof FurniturePlacementSchema>;

/**
 * Where one meuble stands in the room and how it is shown, in room mm (X across the room from its middle, Y from the
 * back wall's face towards the camera). `x`: the centre of its footprint; null: automatic (the next free stretch of the
 * back wall). `y`: its back face from the back wall before it is turned; null: against the back wall; below 0 only in a room whose plan goes further back beside that wall. `rotation`:
 * degrees about the footprint's centre, counter-clockwise seen from above.
 */
export const MeublePlacementSchema = z.object({
  x: z.number().min(-20000).max(20000).nullable().default(null),
  y: z.number().min(-20000).max(20000).nullable().default(null),
  rotation: z.number().min(-360).max(360).default(0),
  visible: z.boolean().default(true),
  ...frontsFields,
});
export type MeublePlacement = z.infer<typeof MeublePlacementSchema>;
export type MeublePlacementInput = z.input<typeof MeublePlacementSchema>;

/** A meuble's placement with every default (a meuble the scene does not name yet). */
export const defaultPlacement = (): MeublePlacement => MeublePlacementSchema.parse({});

/** The placement of a meuble: the scene's, or the defaults. */
export function placementOf(s: Pick<SceneSettings, "placements">, meubleId: string): MeublePlacement {
  return s.placements[meubleId] ?? defaultPlacement();
}

/**
 * Version 1 settings (one `furniture` placement) as version 2: the furniture becomes the placement of the meuble a
 * version 2 design migrates to (`m_1`); its offset along the back wall becomes `x`, against the back wall. Anything
 * else is returned as it is.
 */
export function migrateSceneSettings(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const o = raw as Record<string, unknown>;
  if (!("furniture" in o) || "placements" in o) return raw;
  const { furniture, ...rest } = o;
  const f = furniture && typeof furniture === "object" ? (furniture as Record<string, unknown>) : {};
  const { offset, ...fronts } = f;
  return { ...rest, placements: { [LEGACY_MEUBLE_ID]: { ...fronts, x: typeof offset === "number" ? offset : null, y: null } } };
}

export const CameraSchema = z.object({
  preset: z.enum(CAMERA_PRESETS).default("left"),
  /** 35 mm equivalent focal length. */
  focalLength: z.number().min(14).max(135).default(35),
  aspect: z.enum(ASPECTS).default("16:9"),
  depthOfField: z.boolean().default(false),
  fStop: z.number().min(1).max(22).default(4),
  /** Where the free camera stands and looks, mm in room coordinates; null until the camera is moved. */
  free: z.object({ position: vec3, target: vec3 }).nullable().default(null),
});
export type SceneCamera = z.infer<typeof CameraSchema>;

/**
 * An object of the room chosen by the user. `kind` names a model of the app (one it does not know is skipped);
 * `position` is in room coordinates, its height being what it stands on; `rotation` in degrees, counter-clockwise from
 * above.
 */
export const SceneObjectSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.string().min(1).max(40),
  position: vec3,
  rotation: z.number().min(-360).max(360).default(0),
  visible: z.boolean().default(true),
});
export type SceneObject = z.infer<typeof SceneObjectSchema>;

/** A camera kept under a name. */
export const SceneViewSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(80),
  camera: CameraSchema,
});
export type SceneView = z.infer<typeof SceneViewSchema>;

export const RenderSettingsSchema = z.object({
  engine: z.enum(RENDER_ENGINES).default("pathtraced"),
  size: z.union([z.literal(1920), z.literal(2560), z.literal(3840)]).default(1920),
  samples: z.number().int().min(1).max(4096).default(128),
  denoise: z.boolean().default(true),
});
export type RenderSettings = z.infer<typeof RenderSettingsSchema>;

/** The settings a render was made with, kept with it. */
const settingsShape = {
  room: RoomSchema.prefault({}),
  environment: EnvironmentSchema.prefault({}),
  /** By meuble id; meubles without an entry stand where the defaults put them. */
  placements: z.record(z.string().min(1).max(64), MeublePlacementSchema).default({}),
  camera: CameraSchema.prefault({}),
  render: RenderSettingsSchema.prefault({}),
  /** Shows what only dresses the scene: the objects of the room and those on the furniture. */
  decor: z.boolean().default(true),
  /** The objects of the room; null: placed automatically (while `room.props`). */
  objects: z.array(SceneObjectSchema).max(200).nullable().default(null).catch(null),
  views: z.array(SceneViewSchema).max(100).default([]).catch([]),
};
export const SceneSettingsSchema = z.preprocess(migrateSceneSettings, z.object(settingsShape));
export type SceneSettings = z.infer<typeof SceneSettingsSchema>;

export const RenderRecordSchema = z.object({
  id: z.string().min(1).max(64),
  /** The image, an asset of the project with role "render". */
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  mediaType: z.enum(["image/png", "image/jpeg"]),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  createdAt: z.string(),
  engine: z.enum(RENDER_ENGINES),
  /** Samples per pixel reached (1 for a fast render). */
  samples: z.number().int().nonnegative(),
  denoised: z.boolean().default(false),
  durationMs: z.number().nonnegative(),
  /** The saved view it shows. */
  name: z.string().max(80).optional(),
  settings: SceneSettingsSchema,
});
export type RenderRecord = z.infer<typeof RenderRecordSchema>;

/** Reads version 1 scenes as version 2 (see `migrateSceneSettings`). */
function migrateScene(raw: unknown): unknown {
  const o = migrateSceneSettings(raw);
  if (!o || typeof o !== "object" || Array.isArray(o)) return o;
  const r = o as Record<string, unknown>;
  return r.schemaVersion === 1 ? { ...r, schemaVersion: SCENE_SCHEMA_VERSION } : r;
}

export const SceneSchema = z.preprocess(migrateScene, z.object({
  ...settingsShape,
  schemaVersion: z.literal(SCENE_SCHEMA_VERSION),
  renders: z.array(RenderRecordSchema).default([]),
  /** The render used as the project's thumbnail; null: the front elevation. */
  thumbnailRender: z.string().nullable().default(null),
}));
export type Scene = z.infer<typeof SceneSchema>;
export type SceneInput = z.input<typeof SceneSchema>;

export function defaultScene(): Scene {
  return SceneSchema.parse({ schemaVersion: SCENE_SCHEMA_VERSION });
}

/**
 * Reads a stored scene. Missing fields take their defaults; a scene that does not validate (or a newer one) falls back
 * to the default scene, keeping the renders that still validate, so no image is ever lost from the gallery.
 */
export function parseScene(raw: unknown): Scene {
  const ok = SceneSchema.safeParse(raw);
  if (ok.success) return ok.data;
  const scene = defaultScene();
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (Array.isArray(o.renders)) {
    for (const r of o.renders) {
      const rr = RenderRecordSchema.safeParse(r);
      if (rr.success) scene.renders.push(rr.data);
    }
  }
  if (typeof o.thumbnailRender === "string" && scene.renders.some((r) => r.id === o.thumbnailRender)) scene.thumbnailRender = o.thumbnailRender;
  return scene;
}

/** The settings part of a scene (what a render keeps). */
export function sceneSettings(s: Scene): SceneSettings {
  return {
    room: s.room, environment: s.environment, placements: s.placements, camera: s.camera, render: s.render,
    decor: s.decor, objects: s.objects, views: s.views,
  };
}

/** The library textures the room uses (floor and walls), for project files and "Used by". */
export function sceneTextures(s: Pick<SceneSettings, "room">): string[] {
  const ids = [s.room.floorTexture?.textureId, s.room.wallTexture?.textureId].filter((id): id is string => !!id && isLibraryTextureId(id));
  return [...new Set(ids)];
}
