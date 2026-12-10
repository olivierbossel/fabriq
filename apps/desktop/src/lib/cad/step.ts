import { cadModel, pieceFrame, rgb, type CadSource, type Vec3 } from "./model";
import { shapedFaces } from "../shaped-piece";

/**
 * STEP (ISO 10303-21) of the whole furniture, schema AP214 (AUTOMOTIVE_DESIGN), written here in TypeScript (no CAD
 * kernel in the app, see design.md). Units: millimetres.
 *
 * Structure: one root assembly (the project) → one sub-assembly per cabinet → one part per parts-list line, used once
 * per piece (NEXT_ASSEMBLY_USAGE_OCCURRENCE with its placement), so a CAD bill of materials counts the same quantities
 * as the cut list. Each part is a rectangular box B-rep in its own frame (X along the length/grain, Y along the width,
 * Z through the thickness): holes, grooves and edge banding are not modelled. A line of shaped pieces (under a sloped
 * top, shaped-units) gets one part per piece instead, its solid the piece's outline extruded, in the cabinet's
 * coordinates (mirrored pieces cannot share one solid). Its colour is the board's decor colour
 * (STYLED_ITEM on the solid). Entity numbers follow the model order, so the same furniture gives the same file except
 * for the timestamp in the header.
 */

export interface StepOptions {
  /** Written in the header (FILE_NAME); injectable for reproducible files. */
  timestamp: Date;
  /** File name written in the header. */
  fileName: string;
}

/** Writes the STEP file of a build's furniture. */
export function toStep(src: CadSource, opts: StepOptions): string {
  const model = cadModel(src);
  const w = new Writer();

  // Contexts and units ----------------------------------------------------------------------------------------------
  const appCtx = w.add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
  w.add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${ref(appCtx)})`);
  const productCtx = w.add(`PRODUCT_CONTEXT('',${ref(appCtx)},'mechanical')`);
  const pdCtx = w.add(`PRODUCT_DEFINITION_CONTEXT('part definition',${ref(appCtx)},'design')`);
  const mm = w.add("( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) )");
  const rad = w.add("( NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.) )");
  const sr = w.add("( NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT() )");
  const unc = w.add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),${ref(mm)},'distance_accuracy_value','confusion accuracy')`);
  const ctx = w.add(
    `( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${ref(unc)})) ` +
      `GLOBAL_UNIT_ASSIGNED_CONTEXT((${ref(mm)},${ref(rad)},${ref(sr)})) REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY') )`,
  );

  const products: number[] = [];
  const styled: number[] = [];

  /** PRODUCT … SHAPE_DEFINITION_REPRESENTATION; `rep` is reserved by the caller. */
  const product = (id: string, name: string, description: string, rep: number) => {
    const p = w.add(`PRODUCT(${str(id)},${str(name)},${str(description)},(${ref(productCtx)}))`);
    products.push(p);
    const pdf = w.add(`PRODUCT_DEFINITION_FORMATION('','',${ref(p)})`);
    const pd = w.add(`PRODUCT_DEFINITION('design','',${ref(pdf)},${ref(pdCtx)})`);
    const pds = w.add(`PRODUCT_DEFINITION_SHAPE('','',${ref(pd)})`);
    w.add(`SHAPE_DEFINITION_REPRESENTATION(${ref(pds)},${ref(rep)})`);
    return pd;
  };
  const axis = (origin: Vec3, z: Vec3 = [0, 0, 1], x: Vec3 = [1, 0, 0]) => {
    const o = w.add(`CARTESIAN_POINT('',${vec(origin)})`);
    const dz = w.add(`DIRECTION('',${vec(z)})`);
    const dx = w.add(`DIRECTION('',${vec(x)})`);
    return w.add(`AXIS2_PLACEMENT_3D('',${ref(o)},${ref(dz)},${ref(dx)})`);
  };
  /** Places the child (its origin axis `childOrigin`) at `placement` in the parent. */
  const occurrence = (o: { id: string; name: string; parentPd: number; parentRep: number; childPd: number; childRep: number; childOrigin: number; placement: number }) => {
    const nauo = w.add(`NEXT_ASSEMBLY_USAGE_OCCURRENCE(${str(o.id)},${str(o.name)},'',${ref(o.parentPd)},${ref(o.childPd)},$)`);
    const pds = w.add(`PRODUCT_DEFINITION_SHAPE('','',${ref(nauo)})`);
    const idt = w.add(`ITEM_DEFINED_TRANSFORMATION('','',${ref(o.childOrigin)},${ref(o.placement)})`);
    const rr = w.add(
      `( REPRESENTATION_RELATIONSHIP('','',${ref(o.childRep)},${ref(o.parentRep)}) REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(${ref(idt)}) SHAPE_REPRESENTATION_RELATIONSHIP() )`,
    );
    w.add(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(${ref(rr)},${ref(pds)})`);
  };
  // One surface style per decor colour.
  const styles = new Map<string, number>();
  const style = (hex: string, label: string) => {
    let psa = styles.get(hex);
    if (psa === undefined) {
      const [r, g, b] = rgb(hex);
      const colour = w.add(`COLOUR_RGB(${str(label)},${real(r)},${real(g)},${real(b)})`);
      const fasc = w.add(`FILL_AREA_STYLE_COLOUR('',${ref(colour)})`);
      const fas = w.add(`FILL_AREA_STYLE('',(${ref(fasc)}))`);
      const ssfa = w.add(`SURFACE_STYLE_FILL_AREA(${ref(fas)})`);
      const sss = w.add(`SURFACE_SIDE_STYLE('',(${ref(ssfa)}))`);
      const ssu = w.add(`SURFACE_STYLE_USAGE(.BOTH.,${ref(sss)})`);
      psa = w.add(`PRESENTATION_STYLE_ASSIGNMENT((${ref(ssu)}))`);
      styles.set(hex, psa);
    }
    return psa;
  };

  // Root assembly ---------------------------------------------------------------------------------------------------
  const rootRep = w.reserve();
  const rootOrigin = axis([0, 0, 0]);
  const rootPd = product(model.name, model.name, "", rootRep);
  const rootItems = [rootOrigin];

  model.cabinets.forEach((cab, ci) => {
    const cabRep = w.reserve();
    const cabOrigin = axis([0, 0, 0]);
    const cabPd = product(cab.cabinet.id, cab.name, `${cab.cabinet.width} × ${cab.cabinet.height} × ${cab.cabinet.depth} mm`, cabRep);
    // The cabinet's origin: left outer face, carcass front face, floor (pieces are laid out in furniture coordinates).
    const at: Vec3 = [cab.placement.x, cab.placement.y, cab.placement.z];
    const cabPlacement = axis(at);
    rootItems.push(cabPlacement);
    occurrence({ id: `${ci + 1}`, name: cab.name, parentPd: rootPd, parentRep: rootRep, childPd: cabPd, childRep: cabRep, childOrigin: cabOrigin, placement: cabPlacement });

    const cabItems = [cabOrigin];
    for (const part of cab.parts) {
      const { line } = part;
      if (part.pieces.some((p) => p.outline)) {
        part.pieces.forEach((piece, i) => {
          const faces = shapedFaces(piece, 0, true);
          if (!faces) return;
          const name = part.pieces.length > 1 ? `${part.name} (${i + 1}/${part.pieces.length})` : part.name;
          const partRep = w.reserve();
          const partOrigin = axis([0, 0, 0]);
          const board = part.board ? `${part.board.id} ${part.board.name}` : line.boardId;
          const partPd = product(`${line.id}.${i + 1}`, name, `${board} · ${num(line.length)} × ${num(line.width)} × ${num(line.thickness)} mm`, partRep);
          const solid = polyhedron(w, name, faces.map((f) => f.map((v): Vec3 => [v[0] - at[0], v[1] - at[1], v[2] - at[2]])));
          w.set(partRep, `ADVANCED_BREP_SHAPE_REPRESENTATION(${str(name)},(${ref(partOrigin)},${ref(solid)}),${ref(ctx)})`);
          styled.push(w.add(`STYLED_ITEM('color',(${ref(style(part.color, part.board?.id ?? line.boardId))}),${ref(solid)})`));
          const placement = axis([0, 0, 0]);
          cabItems.push(placement);
          occurrence({ id: `${line.id}.${i + 1}`, name, parentPd: cabPd, parentRep: cabRep, childPd: partPd, childRep: partRep, childOrigin: partOrigin, placement });
        });
        continue;
      }
      const partRep = w.reserve();
      const partOrigin = axis([0, 0, 0]);
      const board = part.board ? `${part.board.id} ${part.board.name}` : line.boardId;
      const partPd = product(line.id, part.name, `${board} · ${num(line.length)} × ${num(line.width)} × ${num(line.thickness)} mm`, partRep);
      const solid = box(w, part.name, line.length, line.width, line.thickness);
      w.set(partRep, `ADVANCED_BREP_SHAPE_REPRESENTATION(${str(part.name)},(${ref(partOrigin)},${ref(solid)}),${ref(ctx)})`);
      styled.push(w.add(`STYLED_ITEM('color',(${ref(style(part.color, part.board?.id ?? line.boardId))}),${ref(solid)})`));

      part.pieces.forEach((piece, i) => {
        const f = pieceFrame(piece);
        const placement = axis([f.origin[0] - at[0], f.origin[1] - at[1], f.origin[2] - at[2]], f.zDir, f.xDir);
        cabItems.push(placement);
        const name = part.pieces.length > 1 ? `${part.name} (${i + 1}/${part.pieces.length})` : part.name;
        occurrence({ id: `${line.id}.${i + 1}`, name, parentPd: cabPd, parentRep: cabRep, childPd: partPd, childRep: partRep, childOrigin: partOrigin, placement });
      });
    }
    w.set(cabRep, `SHAPE_REPRESENTATION(${str(cab.name)},(${cabItems.map(ref).join(",")}),${ref(ctx)})`);
  });
  w.set(rootRep, `SHAPE_REPRESENTATION(${str(model.name)},(${rootItems.map(ref).join(",")}),${ref(ctx)})`);

  w.add(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${products.map(ref).join(",")}))`);
  if (styled.length) w.add(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${styled.map(ref).join(",")}),${ref(ctx)})`);

  const header = [
    "ISO-10303-21;",
    "HEADER;",
    `FILE_DESCRIPTION((${str(`${model.name}: furniture model, one solid per panel`)}),'2;1');`,
    `FILE_NAME(${str(opts.fileName)},${str(opts.timestamp.toISOString().slice(0, 19))},(''),(''),'timbr','timbr','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));",
    "ENDSEC;",
    "DATA;",
  ];
  return [...header, ...w.lines(), "ENDSEC;", "END-ISO-10303-21;", ""].join("\r\n");
}

/**
 * A box [0, l] × [0, w] × [0, t] as a manifold solid B-rep: 8 vertices, 12 edges on lines, 6 planar faces whose loops
 * run counter-clockwise seen from outside (normals point out).
 */
function box(w: Writer, name: string, l: number, wd: number, t: number): number {
  const at = (i: number, j: number, k: number): Vec3 => [i * l, j * wd, k * t];
  const vertices = new Map<string, number>();
  const vertex = (i: number, j: number, k: number) => {
    const key = `${i}${j}${k}`;
    let v = vertices.get(key);
    if (v === undefined) {
      const p = w.add(`CARTESIAN_POINT('',${vec(at(i, j, k))})`);
      v = w.add(`VERTEX_POINT('',${ref(p)})`);
      vertices.set(key, v);
    }
    return v;
  };
  const edges = new Map<string, number>();
  /** The oriented edge from corner a to corner b; the edge curve runs from the lower key to the higher one. */
  const orientedEdge = (a: [number, number, number], b: [number, number, number]) => {
    const ka = a.join("");
    const kb = b.join("");
    const forward = ka < kb;
    const [s, e] = forward ? [a, b] : [b, a];
    const key = `${s.join("")}-${e.join("")}`;
    let edge = edges.get(key);
    if (edge === undefined) {
      const ps = at(...s);
      const pe = at(...e);
      const d: Vec3 = [pe[0] - ps[0], pe[1] - ps[1], pe[2] - ps[2]];
      const len = Math.hypot(...d);
      const p = w.add(`CARTESIAN_POINT('',${vec(ps)})`);
      const dir = w.add(`DIRECTION('',${vec([d[0] / len, d[1] / len, d[2] / len])})`);
      const v = w.add(`VECTOR('',${ref(dir)},${real(len)})`);
      const line = w.add(`LINE('',${ref(p)},${ref(v)})`);
      edge = w.add(`EDGE_CURVE('',${ref(vertex(...s))},${ref(vertex(...e))},${ref(line)},.T.)`);
      edges.set(key, edge);
    }
    return w.add(`ORIENTED_EDGE('',*,*,${ref(edge)},${forward ? ".T." : ".F."})`);
  };
  type C = [number, number, number];
  // Corner loops, counter-clockwise from outside, with the outward normal and an in-plane reference direction.
  const faces: Array<{ loop: C[]; normal: Vec3; ref: Vec3 }> = [
    { loop: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], normal: [0, 0, -1], ref: [1, 0, 0] },
    { loop: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], normal: [0, 0, 1], ref: [1, 0, 0] },
    { loop: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], normal: [0, -1, 0], ref: [1, 0, 0] },
    { loop: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], normal: [0, 1, 0], ref: [1, 0, 0] },
    { loop: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], normal: [-1, 0, 0], ref: [0, 1, 0] },
    { loop: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], normal: [1, 0, 0], ref: [0, 1, 0] },
  ];
  const faceIds = faces.map((f) => {
    const oe = f.loop.map((c, i) => orientedEdge(c, f.loop[(i + 1) % 4]!));
    const loop = w.add(`EDGE_LOOP('',(${oe.map(ref).join(",")}))`);
    const bound = w.add(`FACE_OUTER_BOUND('',${ref(loop)},.T.)`);
    const o = w.add(`CARTESIAN_POINT('',${vec(at(...f.loop[0]!))})`);
    const n = w.add(`DIRECTION('',${vec(f.normal)})`);
    const r = w.add(`DIRECTION('',${vec(f.ref)})`);
    const ax = w.add(`AXIS2_PLACEMENT_3D('',${ref(o)},${ref(n)},${ref(r)})`);
    const plane = w.add(`PLANE('',${ref(ax)})`);
    return w.add(`ADVANCED_FACE('',(${ref(bound)}),${ref(plane)},.T.)`);
  });
  const shell = w.add(`CLOSED_SHELL('',(${faceIds.map(ref).join(",")}))`);
  return w.add(`MANIFOLD_SOLID_BREP(${str(name)},${ref(shell)})`);
}

/**
 * A convex solid given by its planar faces (each counter-clockwise seen from outside) as a manifold solid B-rep: shared
 * vertices and edges on lines, one planar face per polygon (normal out).
 */
function polyhedron(w: Writer, name: string, faces: Vec3[][]): number {
  const key = (v: Vec3) => v.map((c) => real(c)).join(",");
  const vertices = new Map<string, number>();
  const vertex = (v: Vec3) => {
    const k = key(v);
    let id = vertices.get(k);
    if (id === undefined) {
      const p = w.add(`CARTESIAN_POINT('',${vec(v)})`);
      id = w.add(`VERTEX_POINT('',${ref(p)})`);
      vertices.set(k, id);
    }
    return id;
  };
  const edges = new Map<string, number>();
  const orientedEdge = (a: Vec3, b: Vec3) => {
    const forward = key(a) < key(b);
    const [s, e] = forward ? [a, b] : [b, a];
    const k = `${key(s)}|${key(e)}`;
    let edge = edges.get(k);
    if (edge === undefined) {
      const d: Vec3 = [e[0] - s[0], e[1] - s[1], e[2] - s[2]];
      const len = Math.hypot(...d);
      const p = w.add(`CARTESIAN_POINT('',${vec(s)})`);
      const dir = w.add(`DIRECTION('',${vec([d[0] / len, d[1] / len, d[2] / len])})`);
      const v = w.add(`VECTOR('',${ref(dir)},${real(len)})`);
      const line = w.add(`LINE('',${ref(p)},${ref(v)})`);
      edge = w.add(`EDGE_CURVE('',${ref(vertex(s))},${ref(vertex(e))},${ref(line)},.T.)`);
      edges.set(k, edge);
    }
    return w.add(`ORIENTED_EDGE('',*,*,${ref(edge)},${forward ? ".T." : ".F."})`);
  };
  const faceIds = faces.map((f) => {
    const oe = f.map((c, i) => orientedEdge(c, f[(i + 1) % f.length]!));
    const loop = w.add(`EDGE_LOOP('',(${oe.map(ref).join(",")}))`);
    const bound = w.add(`FACE_OUTER_BOUND('',${ref(loop)},.T.)`);
    // Newell normal, and the first edge as the in-plane reference.
    const n: Vec3 = [0, 0, 0];
    f.forEach((a, i) => {
      const b = f[(i + 1) % f.length]!;
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    });
    const nl = Math.hypot(...n);
    const r: Vec3 = [f[1]![0] - f[0]![0], f[1]![1] - f[0]![1], f[1]![2] - f[0]![2]];
    const rl = Math.hypot(...r);
    const o = w.add(`CARTESIAN_POINT('',${vec(f[0]!)})`);
    const nd = w.add(`DIRECTION('',${vec([n[0] / nl, n[1] / nl, n[2] / nl])})`);
    const rd = w.add(`DIRECTION('',${vec([r[0] / rl, r[1] / rl, r[2] / rl])})`);
    const ax = w.add(`AXIS2_PLACEMENT_3D('',${ref(o)},${ref(nd)},${ref(rd)})`);
    const plane = w.add(`PLANE('',${ref(ax)})`);
    return w.add(`ADVANCED_FACE('',(${ref(bound)}),${ref(plane)},.T.)`);
  });
  const shell = w.add(`CLOSED_SHELL('',(${faceIds.map(ref).join(",")}))`);
  return w.add(`MANIFOLD_SOLID_BREP(${str(name)},${ref(shell)})`);
}

/** Numbered entity instances; ids can be reserved and filled later (STEP allows forward references). */
class Writer {
  private rows: Array<string | null> = [];
  add(text: string): number {
    this.rows.push(text);
    return this.rows.length;
  }
  reserve(): number {
    this.rows.push(null);
    return this.rows.length;
  }
  set(id: number, text: string) {
    this.rows[id - 1] = text;
  }
  lines(): string[] {
    return this.rows.map((text, i) => {
      if (text === null) throw new Error(`STEP entity #${i + 1} was reserved but never written`);
      return `#${i + 1}=${text};`;
    });
  }
}

const ref = (id: number) => `#${id}`;

/** A STEP REAL: always with a decimal point ("0.", "12.5", "1.E-07"), rounded to 1e-6 mm. */
export function real(n: number): string {
  const v = Math.round(n * 1e6) / 1e6;
  if (Object.is(v, -0) || v === 0) return "0.";
  const s = String(v);
  if (s.includes("e")) {
    const [m, e] = s.split("e");
    return `${m!.includes(".") ? m : `${m}.`}E${e!.startsWith("-") ? "-" : ""}${e!.replace(/^[+-]/, "").padStart(2, "0")}`;
  }
  return s.includes(".") ? s : `${s}.`;
}

const vec = (v: Vec3) => `(${v.map(real).join(",")})`;
const num = (n: number) => String(Math.round(n * 10) / 10);

/**
 * A STEP string: apostrophes and backslashes doubled, characters outside printable ASCII written as \X2\…\X0\ (UTF-16
 * code units in hex, ISO 10303-21 §6.4.3.3), so names like "Côté" survive in every reader.
 */
export function str(s: string): string {
  let out = "";
  let wide = "";
  const flush = () => {
    if (wide) out += `\\X2\\${wide}\\X0\\`;
    wide = "";
  };
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      flush();
      const ch = s[i]!;
      out += ch === "'" ? "''" : ch === "\\" ? "\\\\" : ch;
    } else {
      wide += code.toString(16).toUpperCase().padStart(4, "0");
    }
  }
  flush();
  return `'${out}'`;
}
