import { afterEach, describe, expect, it } from "vitest";
import { openLock, RENEW_MS, STALE_MS, type Access, type LockHandle } from "./locks";
import { diskFiles, type Disk } from "./testing";

const open: LockHandle[] = [];
afterEach(async () => {
  for (const l of open.splice(0)) await l.close();
});
const NEVER = 2 ** 30;

function folder() {
  const disk: Disk = new Map();
  const at = { now: 1_000_000, online: true };
  const files = diskFiles(disk, () => at.now, () => at.online);
  const as = async (computer: string, name: string) => {
    const seen: Access[] = [];
    const lock = await openLock(files, "p1", { computer, name }, (a) => seen.push(a), NEVER);
    open.push(lock);
    return { lock, seen };
  };
  return { disk, at, as };
}

describe("who has a project open", () => {
  it("the first edits, the second reads until it is closed", async () => {
    const { as } = folder();
    const anna = await as("a", "Anna");
    const marc = await as("m", "Marc");
    expect(anna.lock.access()).toEqual({ kind: "edit" });
    expect(marc.lock.access()).toEqual({ kind: "read", by: "Anna" });
    await anna.lock.close();
    await marc.lock.check();
    expect(marc.seen[marc.seen.length - 1]).toEqual({ kind: "edit" });
    await anna.lock.check(); // closed: it does not come back
    expect(marc.lock.access()).toEqual({ kind: "edit" });
  });

  it("stays while it is renewed, and is free once it no longer is, by the server's clock", async () => {
    const { as, at } = folder();
    const anna = await as("a", "Anna");
    const marc = await as("m", "Marc");
    for (let i = 0; i < 10; i++) {
      at.now += RENEW_MS;
      await anna.lock.check();
      await marc.lock.check();
      expect(marc.lock.access().kind).toBe("read");
    }
    at.now += STALE_MS + 1;
    await marc.lock.check();
    expect(marc.lock.access()).toEqual({ kind: "edit" });
    // The first one, back from sleep, sees that it was taken.
    await anna.lock.check();
    expect(anna.lock.access()).toEqual({ kind: "read", by: "Marc" });
  });

  it("is taken with Edit anyway, and the other one is told", async () => {
    const { as } = folder();
    const anna = await as("a", "Anna");
    const marc = await as("m", "Marc");
    await marc.lock.takeOver();
    expect(marc.lock.access()).toEqual({ kind: "edit" });
    await anna.lock.check();
    expect(anna.seen).toEqual([{ kind: "read", by: "Marc" }]);
    await anna.lock.close(); // does not remove Marc's
    await marc.lock.check();
    expect((await as("z", "Zoe")).lock.access()).toEqual({ kind: "read", by: "Marc" });
  });

  it("keeps the last answer while the folder does not answer", async () => {
    const { as, at } = folder();
    await as("a", "Anna");
    const marc = await as("m", "Marc");
    at.online = false;
    expect((await as("z", "Zoe")).lock.access()).toEqual({ kind: "edit" });
    await marc.lock.check();
    expect(marc.lock.access().kind).toBe("read");
  });

  it("a lock cut short counts until it is old", async () => {
    const { as, at, disk } = folder();
    disk.set("locks/p1.json", { bytes: new TextEncoder().encode("{"), modified: at.now });
    const anna = await as("a", "Anna");
    expect(anna.lock.access()).toEqual({ kind: "read", by: "" });
    at.now += STALE_MS + 1;
    await anna.lock.check();
    expect(anna.lock.access()).toEqual({ kind: "edit" });
  });
});
