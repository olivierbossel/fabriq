import { z } from "zod";
import { folderErrorCode } from "../folders/errors";
import { bytesOf, isCode, parseBytes, type SharedFiles } from "./files";

/**
 * Who has a project open: the first one edits it, the others see it read-only and follow. A lock is renewed while the
 * project is open; one not renewed for a while (the computer was left or crashed) is free again. Ages are told by the
 * server's clock: those of the computers may differ. Without an answer from the folder, the project stays editable: two
 * versions are then both kept (`sync.ts`).
 */
export const RENEW_MS = 20_000;
export const STALE_MS = 90_000;

const LockSchema = z.object({ computer: z.string(), name: z.string().max(200) });
export type Lock = z.infer<typeof LockSchema>;

export type Access = { kind: "edit" } | { kind: "read"; by: string };

export interface LockHandle {
  access(): Access;
  /** Takes the project from the one who has it. */
  takeOver(): Promise<void>;
  /** Renews, or looks whether it is free now; runs by itself every `RENEW_MS`. */
  check(): Promise<void>;
  /** `keep`: the project is open here once more, and stays this computer's. */
  close(keep?: boolean): Promise<void>;
}

const pathOf = (project: string) => `locks/${project}.json`;

async function holderOf(files: SharedFiles, project: string): Promise<Lock | null> {
  const raw = await files.read(pathOf(project)).catch((e) => {
    if (folderErrorCode(e) === "not_found") return null;
    throw e;
  });
  if (!raw) return null;
  try {
    return LockSchema.parse(parseBytes(raw));
  } catch {
    return { computer: "", name: "" }; // being written now, or left incomplete: its age decides
  }
}

async function isStale(files: SharedFiles, project: string, me: Lock): Promise<boolean> {
  const now = `now.${me.computer}.json`;
  await files.replace(`locks/${now}`, bytesOf(me));
  const list = await files.list("locks");
  const age = (name: string) => list.find((f) => f.name === name)?.modified;
  const [mine, theirs] = [age(now), age(`${project}.json`)];
  return theirs === undefined || (mine !== undefined && mine - theirs > STALE_MS);
}

/** Who else has the project open, without opening it. */
export async function lockHolder(files: SharedFiles, project: string, me: Lock): Promise<string | null> {
  const h = await holderOf(files, project);
  return h && h.computer !== me.computer && !(await isStale(files, project, me)) ? h.name : null;
}

export async function openLock(files: SharedFiles, project: string, me: Lock, onChange: (a: Access) => void, every = RENEW_MS): Promise<LockHandle> {
  const path = pathOf(project);
  const own = bytesOf(me);
  let access: Access = { kind: "edit" };
  let closed = false;
  let queue: Promise<unknown> = Promise.resolve();
  const one = (work: () => Promise<void>) => {
    const next = queue.then(work).catch(() => {}); // offline: the last answer stands
    queue = next;
    return next;
  };
  const set = (a: Access) => {
    if (closed || JSON.stringify(a) === JSON.stringify(access)) return;
    access = a;
    onChange(a);
  };
  const holder = () => holderOf(files, project);
  const stale = () => isStale(files, project, me);
  const look = async () => {
    if (closed) return;
    const h = await holder();
    if (h && h.computer !== me.computer && !(await stale())) return set({ kind: "read", by: h.name });
    if (h) await files.replace(path, own);
    else {
      const taken = await files.create(path, own).then(() => false, (e) => {
        if (isCode(e, "exists")) return true;
        throw e;
      });
      if (taken) {
        const other = await holder();
        if (other && other.computer !== me.computer) return set({ kind: "read", by: other.name });
      }
    }
    set({ kind: "edit" });
  };

  await one(look);
  const timer = setInterval(() => void one(look), every);
  return {
    access: () => access,
    check: () => one(look),
    takeOver: async () => {
      await one(() => files.replace(path, own));
      set({ kind: "edit" });
    },
    close: async (keep = false) => {
      closed = true;
      clearInterval(timer);
      if (keep) return;
      await one(async () => {
        if ((await holder())?.computer === me.computer) await files.delete(path);
      });
    },
  };
}
