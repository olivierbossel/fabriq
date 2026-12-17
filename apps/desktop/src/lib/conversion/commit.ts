import { addMeuble, meubleDesign, projectOf, type CompanyProfile, type DesignInput, type ProjectDesignInput } from "@timbr/engine";
import { apart, type Apart } from "../editor/apart";
import { sha256Hex, type ProjectAsset, type ProjectStore } from "../projects";
import { RECORD_MEDIA_TYPE, recordBytes, toRecord, type ConversionRecord } from "./record";
import { versionOf, type ConversionState } from "./session";

/**
 * Validating a conversion (DESIGN.md: Conversion workspace, Validate): the shown version becomes a new meuble of a
 * project, the only meuble of a new project, or the cabinets of the meuble the conversion came from. The drawing is kept
 * unchanged as the meuble's source asset, the session as its conversion record. Nothing is stored before this.
 */

export type ConversionTarget =
  /** A new meuble of a stored project. */
  | { kind: "add"; projectId: string }
  /** The meuble the conversion was reopened from: its cabinets, its drawing and its record are replaced. */
  | { kind: "update"; projectId: string; meubleId: string }
  /** A new project with the version as its only meuble. */
  | { kind: "new"; name: string; customer: string; notes: string };

export interface CommitInput {
  target: ConversionTarget;
  session: ConversionState;
  /** The version validated. */
  kept: number;
  /** The drawing file, unchanged. */
  drawing: { name: string; mediaType: string; bytes: Uint8Array };
  page?: number | undefined;
  /** The meuble's name (made unique in the project; an update keeps the meuble's own name). */
  meubleName: string;
  profile: CompanyProfile;
}

export interface CommitDeps {
  store: Pick<ProjectStore, "get" | "create" | "save" | "remove" | "addAsset" | "removeAsset" | "listAssets">;
  /** Stores the project's design (the app also writes its thumbnail and its file). */
  save: (projectId: string, design: ProjectDesignInput) => Promise<unknown>;
}

export interface Committed {
  projectId: string;
  projectName: string;
  meubleId: string;
  meubleName: string;
  /** The cabinets that were read in the same place as another one, and moved. */
  apart: Apart<DesignInput>;
}

/** The conversion record asset of a meuble, if it has one. */
export function recordAsset(assets: readonly ProjectAsset[], meubleId: string): ProjectAsset | null {
  return assets.find((a) => a.role === "other" && a.mediaType === RECORD_MEDIA_TYPE && a.meubleId === meubleId) ?? null;
}

export const recordName = (fileName: string) => `${fileName.replace(/\.[^.]+$/, "")}.conversion.json`;

/** Writes a meuble's record, replacing the one it had. */
export async function writeRecord(store: CommitDeps["store"], projectId: string, meubleId: string, record: ConversionRecord): Promise<ProjectAsset> {
  const before = (await store.listAssets(projectId)).filter((a) => a.role === "other" && a.mediaType === RECORD_MEDIA_TYPE && a.meubleId === meubleId);
  const asset = await store.addAsset(projectId, { name: recordName(record.fileName), mediaType: RECORD_MEDIA_TYPE, role: "other", meubleId, bytes: recordBytes(record) });
  for (const old of before) if (old.sha256 !== asset.sha256) await store.removeAsset(projectId, old.sha256);
  return asset;
}

export async function commitConversion(deps: CommitDeps, input: CommitInput): Promise<Committed> {
  const { store } = deps;
  const version = versionOf(input.session, input.kept);
  if (!version) throw new Error(`no version ${input.kept}`);
  // The record keeps the reading as it is; the unit is built without two cabinets in the same place.
  const placed = apart(null, version.design, input.profile);
  const sha = await sha256Hex(input.drawing.bytes);
  const record = toRecord(input.session, { source: sha, fileName: input.drawing.name, page: input.page, kept: input.kept });

  let projectId: string;
  let projectName: string;
  let design: ProjectDesignInput;
  let meubleId: string;
  let created = false;
  if (input.target.kind === "new") {
    const p = await store.create({
      name: input.target.name, customer: input.target.customer, notes: input.target.notes,
      design: projectOf(placed.design, input.meubleName, { sourceAssetSha: sha }),
    });
    created = true;
    projectId = p.id;
    projectName = p.name;
    design = p.design;
    meubleId = p.design.meubles[0]!.id;
  } else {
    projectId = input.target.projectId;
    const stored = await store.get(projectId);
    if (!stored) throw new Error(`no project ${projectId}`);
    projectName = stored.name;
    if (input.target.kind === "add") {
      const r = addMeuble(stored.design, placed.design, input.meubleName, { sourceAssetSha: sha });
      design = r.project;
      meubleId = r.id;
    } else {
      meubleId = input.target.meubleId;
      const id = meubleId;
      const m = stored.design.meubles.find((x) => x.id === id);
      if (!m) throw new Error(`no meuble ${id} in project ${projectId}`);
      // The meuble keeps its id (its place in the room), its name and its own defaults (its styling).
      const own = meubleDesign(stored.design, id).defaults;
      // Its cabinets and its trims (fascias, plinths, fillers) are the reading's, built as a new meuble would be: the old
      // trims referred to the old cabinets and go with them.
      const read = addMeuble({ ...stored.design, meubles: [] }, placed.design, m.name, { id }).project.meubles[0]!;
      design = {
        ...stored.design,
        meubles: stored.design.meubles.map((x) => {
          if (x.id !== id) return x;
          const { trims: _old, ...rest } = x;
          return { ...rest, ...(own ? { defaults: own } : {}), cabinets: read.cabinets, ...(read.trims?.length ? { trims: read.trims } : {}), sourceAssetSha: sha };
        }),
      };
    }
  }

  const before = await store.listAssets(projectId);
  const known = new Set(before.map((a) => a.sha256));
  const added: string[] = [];
  try {
    const src = await store.addAsset(projectId, { name: input.drawing.name, mediaType: input.drawing.mediaType, role: "source", meubleId, bytes: input.drawing.bytes });
    if (!known.has(src.sha256)) added.push(src.sha256);
    const rec = await store.addAsset(projectId, { name: recordName(input.drawing.name), mediaType: RECORD_MEDIA_TYPE, role: "other", meubleId, bytes: recordBytes(record) });
    if (!known.has(rec.sha256)) added.push(rec.sha256);
    await deps.save(projectId, design);
  } catch (e) {
    for (const h of added) await store.removeAsset(projectId, h).catch(() => false);
    if (created) await store.remove(projectId).catch(() => false);
    throw e;
  }

  // The meuble's earlier record, and (an update) the drawing it no longer names, go.
  const referenced = new Set(design.meubles.map((m) => m.sourceAssetSha).filter(Boolean));
  const recordSha = await sha256Hex(recordBytes(record));
  for (const a of before) {
    if (a.meubleId !== meubleId) continue;
    const oldRecord = a.role === "other" && a.mediaType === RECORD_MEDIA_TYPE && a.sha256 !== recordSha;
    const oldSource = input.target.kind === "update" && a.role === "source" && a.sha256 !== sha && !referenced.has(a.sha256);
    if (oldRecord || oldSource) await store.removeAsset(projectId, a.sha256).catch(() => false);
  }
  if (created) await store.save(projectId); // a new project is stored at once
  const meuble = design.meubles.find((m) => m.id === meubleId)!;
  return { projectId, projectName, meubleId, meubleName: meuble.name, apart: placed };
}
