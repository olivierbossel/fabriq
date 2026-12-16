import type { SharedFiles } from "./files";

/** A shared folder in memory, for unit tests. `clock` is the server's. */
export type Disk = Map<string, { bytes: Uint8Array; modified: number }>;

export function diskFiles(disk: Disk, clock: () => number = () => 0, online: () => boolean = () => true): SharedFiles {
  const reach = () => {
    if (!online()) throw new Error("offline: no answer");
  };
  return {
    async list(path) {
      reach();
      const at = path ? `${path}/` : "";
      const inside = [...disk.keys()].filter((k) => k.startsWith(at)).map((k) => k.slice(at.length));
      if (path && !inside.length) throw new Error("not_found: folder");
      return [...new Set(inside.map((k) => k.split("/")[0]!))].map((name) => {
        const f = disk.get(at + name);
        return { name, dir: !f, size: f?.bytes.length ?? 0, modified: f?.modified ?? 0 };
      });
    },
    async read(path) {
      reach();
      const f = disk.get(path);
      if (!f) throw new Error("not_found: file");
      return f.bytes;
    },
    async create(path, bytes) {
      reach();
      if (disk.has(path)) throw new Error("exists: file");
      disk.set(path, { bytes, modified: clock() });
    },
    async replace(path, bytes) {
      reach();
      disk.set(path, { bytes, modified: clock() });
    },
    async delete(path) {
      reach();
      disk.delete(path);
    },
  };
}
