import { describe, expect, it } from "vitest";
import type { ConnectedFolder } from "../folders/api";
import { movedTo, type TextureFolder } from "./folder-list";

const f: TextureFolder = { id: "a", name: "Décors", tile: { width: 1000, height: 1000 }, location: { kind: "smb", server: "nas", share: "Decors", path: "Egger", username: "anna" } };
const now = (p: object): ConnectedFolder => ({ id: "a", connection: "s", kind: "smb", server: "nas", share: "Decors", path: "Egger", username: "anna", ...p });

describe("a texture folder follows its share", () => {
  it("to another server, without the share's id", () => {
    expect(movedTo(f, now({ server: "nas2" }))).toEqual({ ...f, location: { ...f.location, server: "nas2" } });
  });
  it("but another login, or no share here, changes nothing in the profile", () => {
    for (const n of [now({ username: "marc" }), now({ server: "NAS", share: "decors" }), undefined]) expect(movedTo(f, n)).toBe(f);
  });
});
