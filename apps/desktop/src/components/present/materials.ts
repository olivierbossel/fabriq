import { isLibraryTextureId, textureMapping, type Board, type Finish, type MapRole, type Texture as TextureRecord, type TextureMapping } from "@timbr/engine";
import {
  CanvasTexture, Color, DataTexture, MeshPhysicalMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader,
} from "three";
import { loadTexture, mapBitmap, peekTexture } from "../../lib/textures/service";
import { HARDBOARD_ALBEDO, HARDBOARD_SATURATION, plausibleAlbedo } from "../../lib/scene/albedo";
import { FLOOR_SPECS, textureUrl } from "../../lib/scene/presets";
import type { FloorKind } from "@timbr/project-file";

/**
 * Physically based materials of the presentation scene. Textures are CC0 scans (Poly Haven, ambientCG; credits in
 * design.md and Settings › About), 1k or 512 px JPEG under /scene/textures. Every texture and material made here is
 * owned by one `MaterialKit` and disposed with it, when Present mode closes.
 *
 * Board colours stay data (DESIGN.md: The Board Is Data Rule): a wood decor is the board's colour carried by a real
 * grain (the scan's luminance, normalised), never the scan's own colour, unless the board's finish names the texture.
 */

/** Real size of a texture tile, mm (from the sources' dimensions). */
export const VENEER_TILE = 1830;
const WOOD_SETS = new Set(["oak", "walnut"]);

export type HandleFinish = "steel" | "black" | "brass" | "white" | "chrome";

export interface BoardLook {
  /** The face material (the board's decor). */
  face: MeshPhysicalMaterial;
  /** The edge band material (thin faces). */
  edge: MeshPhysicalMaterial;
  /** Texture tile size in mm of the built-in sets (UVs are written in mm / tile). */
  tile: number;
  /** How the texture lies on the parts: tile in mm along and across the grain. */
  mapping: TextureMapping;
  glass: boolean;
}

/** The mapping of the built-in sets: a square tile, grain along the image's width. */
export const VENEER_MAPPING: TextureMapping = { tileU: 1830, tileV: 1830, swap: false };

/** Present renders use the maps as they are; the editor's 3D view uses smaller maps (albedo and normal only). */
export type KitQuality = "full" | "light";

const srgb = (hex: string) => new Color(hex);

export class MaterialKit {
  private textures = new Map<string, Promise<Texture>>();
  private owned: Array<{ dispose(): void }> = [];
  private boards = new Map<string, BoardLook>();
  private loader = new TextureLoader();
  private disposed = false;
  private jobs: Array<Promise<unknown>> = [];
  /** Copies of a material (selection tints in the editor) that must get its maps when they arrive. */
  private variants = new Map<MeshPhysicalMaterial, Map<string, MeshPhysicalMaterial>>();

  constructor(readonly quality: KitQuality = "full") {}

  /**
   * A copy of `base` changed by `change` (cached by key), which gets the maps `base` gets, now or when they arrive: the
   * editor's selected, pointed and see-through parts.
   */
  variant(base: MeshPhysicalMaterial, key: string, change: (m: MeshPhysicalMaterial) => void): MeshPhysicalMaterial {
    let byKey = this.variants.get(base);
    if (!byKey) this.variants.set(base, (byKey = new Map()));
    let m = byKey.get(key);
    if (!m) {
      m = this.own(base.clone());
      change(m);
      byKey.set(key, m);
    }
    return m;
  }

  /** Applies maps to a material and to its variants. */
  private withVariants(m: MeshPhysicalMaterial, f: (x: MeshPhysicalMaterial) => void) {
    f(m);
    m.needsUpdate = true;
    for (const v of this.variants.get(m)?.values() ?? []) {
      const color = v.color.clone();
      const opacity = v.opacity;
      const transparent = v.transparent;
      f(v);
      // A variant keeps its own tint and transparency.
      v.color.copy(color);
      v.opacity = opacity;
      v.transparent = transparent;
      v.needsUpdate = true;
    }
  }
  /** Settles once every texture asked for so far is on its material (before a render starts). */
  async ready(): Promise<void> {
    let n = -1;
    while (n !== this.jobs.length) {
      n = this.jobs.length;
      await Promise.allSettled(this.jobs);
    }
  }

  /** A texture of a set, loaded once; colour maps in sRGB, data maps linear. */
  texture(set: string, map: "diff" | "nor" | "rough"): Promise<Texture> {
    const key = `${set}/${map}`;
    let t = this.textures.get(key);
    if (!t) {
      t = this.loader.loadAsync(textureUrl(set, map)).then((tex) => {
        tex.wrapS = tex.wrapT = RepeatWrapping;
        tex.colorSpace = map === "diff" ? SRGBColorSpace : NoColorSpace;
        tex.anisotropy = 8;
        this.own(tex);
        return tex;
      });
      this.textures.set(key, t);
    }
    return t;
  }

  /**
   * The grain of a wood scan without its colour: luminance divided by its mean (mean 0.82, so the board's colour stays
   * the average colour of the face), as an sRGB-neutral greyscale map.
   */
  grain(set: string): Promise<Texture> {
    const key = `${set}/grain`;
    let t = this.textures.get(key);
    if (!t) {
      t = this.texture(set, "diff").then((diff) => {
        const img = diff.image as HTMLImageElement | ImageBitmap;
        const w = img.width;
        const h = img.height;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, w, h);
        const px = data.data;
        const lin = (v: number) => (v / 255) ** 2.2;
        let sum = 0;
        const l = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) {
          l[i] = 0.2126 * lin(px[i * 4]!) + 0.7152 * lin(px[i * 4 + 1]!) + 0.0722 * lin(px[i * 4 + 2]!);
          sum += l[i]!;
        }
        const mean = sum / (w * h) || 1;
        for (let i = 0; i < w * h; i++) {
          // Contrast eased a little: a decor board's grain is printed, flatter than raw veneer.
          const v = Math.min(1, 0.82 * (1 + (l[i]! / mean - 1) * 0.8));
          const s = Math.round(255 * v ** (1 / 2.2));
          px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = s;
        }
        ctx.putImageData(data, 0, 0);
        const tex = new CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = RepeatWrapping;
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = 8;
        return this.own(tex);
      });
      this.textures.set(key, t);
    }
    return t;
  }

  /** A soft roughness variation (smooth value noise), for melamine and lacquer so their sheen is not plastic-flat. */
  private sheenNoise(): Texture {
    const key = "noise";
    const cached = this.owned.find((o) => (o as { name?: string }).name === key) as Texture | undefined;
    if (cached) return cached;
    const n = 256;
    const cells = 16;
    const grid = Array.from({ length: (cells + 1) * (cells + 1) }, (_, i) => {
      const x = Math.sin(i * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    });
    const data = new Uint8Array(n * n * 4);
    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const gx = (x / n) * cells;
        const gy = (y / n) * cells;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = smooth(gx - x0);
        const fy = smooth(gy - y0);
        const at = (i: number, j: number) => grid[((j % cells) * (cells + 1)) + (i % cells)]!;
        const v = at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy) + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy;
        // Green channel: roughness (glTF convention), 0.85–1.0 of the material's roughness.
        const g = Math.round(255 * (0.85 + 0.15 * v));
        data.set([g, g, g, 255], (y * n + x) * 4);
      }
    }
    const tex = new DataTexture(data, n, n);
    tex.name = key;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.colorSpace = NoColorSpace;
    tex.needsUpdate = true;
    return this.own(tex);
  }

  private own<T extends { dispose(): void }>(o: T): T {
    if (this.disposed) o.dispose();
    else this.owned.push(o);
    return o;
  }

  /**
   * The look of a board with its finish: wood decor (grain along the panel), melamine (soft sheen), lacquer (MDF,
   * clear coat), glass (transmission, IOR 1.5) or raw hardboard. Textures arrive asynchronously; `onReady` is called
   * when they are on the material (the path tracer then reads the materials again).
   */
  board(board: Board | undefined, finish: Finish | undefined, onReady: () => void): BoardLook {
    const color = finish?.tint ?? board?.color ?? "#d6d2c9";
    const textureId = finish?.textureId ?? board?.finish?.textureId;
    const rotation = finish?.textureId ? finish.rotation : finish?.rotation ?? board?.finish?.rotation;
    const scale = finish?.textureId ? finish.scale : finish?.scale ?? board?.finish?.scale;
    const library = textureId && isLibraryTextureId(textureId) && board?.kind !== "glass" ? peekTexture(textureId) : undefined;
    if (textureId && isLibraryTextureId(textureId) && library === undefined) void loadTexture(textureId).then(onReady);
    const key = `${board?.id ?? "?"}|${color}|${textureId ?? ""}|${finish?.roughness ?? board?.finish?.roughness ?? ""}|${rotation ?? 0}|${scale ?? 1}|${library ? "L" : ""}`;
    const cached = this.boards.get(key);
    if (cached) return cached;
    const kind = board?.kind ?? "chipboard";
    const roughness = finish?.roughness ?? board?.finish?.roughness;

    if (kind === "glass") {
      const tint = srgb(color).lerp(new Color("#ffffff"), 0.55);
      const glass = this.own(new MeshPhysicalMaterial({
        color: "#ffffff", metalness: 0, roughness: roughness ?? 0.02, transmission: 1, ior: 1.5, thickness: board?.thickness ?? 6,
        attenuationColor: tint, attenuationDistance: 400, specularIntensity: 1,
      }));
      const look = { face: glass, edge: glass, tile: VENEER_TILE, mapping: VENEER_MAPPING, glass: true };
      this.boards.set(key, look);
      return look;
    }

    if (library) return this.libraryLook(key, board, finish, library.texture, { rotation, scale }, onReady);
    const wood = (textureId && WOOD_SETS.has(textureId)) || board?.grain === true || kind === "solid" || kind === "plywood";
    const lacquer = kind === "mdf";
    const raw = kind === "hdf";
    // Raw hardboard reflects 35–45 %: a darker profile colour keeps its hue but not its darkness in a render.
    const face = this.own(new MeshPhysicalMaterial({
      color: srgb(raw ? plausibleAlbedo(color, HARDBOARD_ALBEDO, HARDBOARD_SATURATION) : color),
      roughness: roughness ?? (raw ? 0.85 : lacquer ? 0.42 : wood ? 0.55 : 0.4),
      metalness: 0,
      clearcoat: lacquer ? 0.7 : wood ? 0.12 : 0.05,
      clearcoatRoughness: lacquer ? 0.1 : 0.35,
      specularIntensity: raw ? 0.3 : 0.7,
    }));
    // The edge band: the same decor, a touch darker and smoother (ABS).
    const edge = this.own(face.clone());
    edge.color.multiplyScalar(0.9);
    edge.roughness = Math.max(0.25, face.roughness - 0.1);
    edge.clearcoat = 0.15;

    if (wood) {
      const set = textureId && WOOD_SETS.has(textureId) ? textureId : "oak";
      // A named texture shows its own colour (tinted by the finish); otherwise the grain carries the board's colour.
      const named = !!textureId && WOOD_SETS.has(textureId);
      this.jobs.push(Promise.all([named ? this.texture(set, "diff") : this.grain(set), this.texture(set, "nor"), this.texture(set, "rough")]).then(([map, nor, rough]) => {
        for (const m of [face, edge]) {
          m.map = map;
          m.normalMap = nor;
          m.normalScale.set(0.35, 0.35);
          m.roughnessMap = rough;
          if (named && !finish?.tint) m.color.set("#ffffff");
          m.needsUpdate = true;
        }
        onReady();
      }).catch(() => {}));
    } else if (!raw) {
      const noise = this.sheenNoise();
      for (const m of [face, edge]) {
        m.roughnessMap = noise;
        m.needsUpdate = true;
      }
    }
    const look = { face, edge, tile: VENEER_TILE, mapping: VENEER_MAPPING, glass: false };
    this.boards.set(key, look);
    return look;
  }

  /**
   * A board in a library texture: its own colour map (tinted by the finish, else by the texture's default tint), its
   * normal (DirectX maps flipped), roughness (gloss inverted), ambient occlusion and metalness maps, at real size. Until
   * the maps are decoded the face shows the board's colour.
   */
  private libraryLook(key: string, board: Board | undefined, finish: Finish | undefined, tex: TextureRecord, place: Pick<Finish, "rotation" | "scale">, onReady: () => void): BoardLook {
    const roughness = finish?.roughness ?? board?.finish?.roughness ?? tex.defaults.roughness;
    const tint = finish?.tint ?? tex.defaults.tint;
    const lacquer = board?.kind === "mdf";
    const face = this.own(new MeshPhysicalMaterial({
      color: srgb(board?.color ?? "#d6d2c9"), roughness: roughness ?? 0.55, metalness: 0, clearcoat: lacquer ? 0.5 : 0.08, clearcoatRoughness: lacquer ? 0.12 : 0.35, specularIntensity: 0.7,
    }));
    const edge = this.own(face.clone());
    const light = this.quality === "light";
    const side = light ? 1024 : 4096;
    const roles: MapRole[] = light ? ["albedo", "normal"] : ["albedo", "normal", "roughness", "ao", "metalness"];
    const want = roles.filter((r) => tex.maps[r]);
    const toTexture = (bmp: ImageBitmap, colour: boolean) => {
      const t = new Texture(bmp);
      t.flipY = false; // flipped when decoded (see mapBitmap)
      t.wrapS = t.wrapT = RepeatWrapping;
      t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return this.own(t);
    };
    this.jobs.push(Promise.all(want.map((role) => mapBitmap(tex.maps[role]!.sha256, tex.maps[role]!.ext, { maxSide: side, invert: role === "roughness" && tex.roughnessFrom === "gloss" })
      .then((bmp) => [role, toTexture(bmp, role === "albedo")] as const)
      .catch(() => null)))
      .then((loaded) => {
        const maps = new Map(loaded.filter((x): x is NonNullable<typeof x> => x !== null));
        if (!maps.has("albedo")) return;
        const n = tex.normalConvention === "dx" ? -1 : 1;
        for (const [i, m] of [face, edge].entries()) {
          this.withVariants(m, (x) => {
            x.map = maps.get("albedo")!;
            x.color.set(tint ?? "#ffffff");
            if (i === 1) x.color.multiplyScalar(0.92);
            const normal = maps.get("normal");
            if (normal) {
              x.normalMap = normal;
              x.normalScale.set(0.8, 0.8 * n);
            }
            const rough = maps.get("roughness");
            if (rough) {
              x.roughnessMap = rough;
              x.roughness = roughness ?? 1;
            }
            const ao = maps.get("ao");
            if (ao) x.aoMap = ao;
            const metal = maps.get("metalness");
            if (metal && tex.maps.metalness?.sha256 !== tex.maps.roughness?.sha256) {
              x.metalnessMap = metal;
              x.metalness = 1;
            }
          });
        }
        onReady();
      }).catch(() => {}));
    const rotation = place.rotation ?? tex.defaults.rotation;
    const look = { face, edge, tile: VENEER_TILE, mapping: textureMapping(tex.tile, tex.grain, { ...place, ...(rotation !== undefined ? { rotation } : {}) }), glass: false };
    this.boards.set(key, look);
    return look;
  }

  /** Handle metals: brushed steel (anisotropic), chrome, black powder coat, brass, white. */
  handle(finish: string | undefined): MeshPhysicalMaterial {
    const f = (finish ?? "steel") as HandleFinish;
    const key = `handle|${f}`;
    const found = this.owned.find((o) => (o as { name?: string }).name === key) as MeshPhysicalMaterial | undefined;
    if (found) return found;
    const m = f === "black"
      ? new MeshPhysicalMaterial({ color: "#1c1d1e", metalness: 0.3, roughness: 0.45, clearcoat: 0.2 })
      : f === "white"
        ? new MeshPhysicalMaterial({ color: "#f1f0ec", metalness: 0, roughness: 0.35, clearcoat: 0.3 })
        : f === "brass"
          ? new MeshPhysicalMaterial({ color: "#c9a45f", metalness: 1, roughness: 0.28, anisotropy: 0.5 })
          : f === "chrome"
            ? new MeshPhysicalMaterial({ color: "#e8e9ea", metalness: 1, roughness: 0.06 })
            : new MeshPhysicalMaterial({ color: "#c8cbcd", metalness: 1, roughness: 0.3, anisotropy: 0.7 });
    m.name = key;
    return this.own(m);
  }

  /** A plain physical material owned by the kit (props, paint, fabric…). */
  plain(params: ConstructorParameters<typeof MeshPhysicalMaterial>[0], name?: string): MeshPhysicalMaterial {
    if (name) {
      const found = this.owned.find((o) => (o as { name?: string }).name === name) as MeshPhysicalMaterial | undefined;
      if (found) return found;
    }
    const m = new MeshPhysicalMaterial(params);
    if (name) m.name = name;
    return this.own(m);
  }

  /** A material with maps from a texture set (fabric, plaster…): `tile` mm per repeat is applied by the UVs. */
  textured(name: string, params: ConstructorParameters<typeof MeshPhysicalMaterial>[0], set: string, maps: Array<"diff" | "nor" | "rough">, normalScale: number, onReady: () => void): MeshPhysicalMaterial {
    const found = this.owned.find((o) => (o as { name?: string }).name === name) as MeshPhysicalMaterial | undefined;
    if (found) return found;
    const m = this.plain(params, name);
    this.jobs.push(Promise.all(maps.map((k) => this.texture(set, k))).then((tex) => {
      maps.forEach((k, i) => {
        if (k === "diff") m.map = tex[i]!;
        if (k === "nor") {
          m.normalMap = tex[i]!;
          m.normalScale.set(normalScale, normalScale);
        }
        if (k === "rough") m.roughnessMap = tex[i]!;
      });
      m.needsUpdate = true;
      onReady();
    }).catch(() => {}));
    return m;
  }

  /**
   * A room surface (the floor, the walls) in a built-in veneer or a library texture, at real size: the board path with
   * a white board, so the texture shows its own colour. Null while a library record is not known yet or when the
   * texture is not in the library (the room then keeps its built-in floor or painted walls).
   */
  surface(textureId: string, place: { rotation: 0 | 90; scale: number }, onReady: () => void): { material: MeshPhysicalMaterial; mapping: TextureMapping } | null {
    const library = isLibraryTextureId(textureId);
    if (library) {
      const known = peekTexture(textureId);
      if (known === undefined) this.jobs.push(loadTexture(textureId).then(onReady));
      if (!known) return null;
    } else if (!WOOD_SETS.has(textureId)) return null;
    const wood = !library;
    const board = { id: `room|${textureId}`, name: "", kind: wood ? "solid" : "chipboard", color: "#ffffff", thickness: 19, sheetLength: 2800, sheetWidth: 2070, sheetTrim: 0, sheetPrice: 0, wasteFactor: 0, chargeFullSheets: false, grain: wood } as Board;
    const look = this.board(board, { textureId, rotation: place.rotation, scale: place.scale }, onReady);
    // The built-in veneers are 1830 mm square scans; a library texture brings its own size.
    const mapping = library ? look.mapping : { ...VENEER_MAPPING, tileU: VENEER_TILE * place.scale, tileV: VENEER_TILE * place.scale, swap: place.rotation === 90 };
    return { material: look.face, mapping };
  }

  /** The floor: parquet with a satin lacquer, tiles with grout, polished concrete or carpet. */
  floor(kind: FloorKind, onReady: () => void): { material: MeshPhysicalMaterial; tile: number } {
    const spec = FLOOR_SPECS[kind];
    const material = this.textured(`floor|${kind}`, {
      color: srgb(spec.tint), roughness: 1, metalness: 0, clearcoat: spec.clearcoat, clearcoatRoughness: 0.18,
      ...(kind === "carpet" ? { sheen: 0.6, sheenRoughness: 0.8, sheenColor: new Color("#e8e2d8") } : {}),
    }, spec.set, ["diff", "nor", "rough"], kind === "carpet" ? 0.8 : 0.6, onReady);
    return { material, tile: spec.tile };
  }

  /** Painted plaster: the wall colour over a fine plaster relief. */
  wall(color: string, onReady: () => void): MeshPhysicalMaterial {
    const m = this.textured("wall", { color: srgb(color), roughness: 0.92, metalness: 0 }, "plaster", ["nor", "rough"], 0.25, onReady);
    m.color.set(color);
    return m;
  }

  dispose() {
    this.disposed = true;
    for (const o of this.owned) o.dispose();
    this.owned = [];
    this.boards.clear();
    this.variants.clear();
    for (const t of this.textures.values()) void t.then((x) => x.dispose()).catch(() => {});
    this.textures.clear();
  }
}

