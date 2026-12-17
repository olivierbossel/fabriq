import { projectOf } from "@timbr/engine";
import { readProjectFile } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { buildWorkspaceFile } from "../project-files";
import { contentOf, withFile } from "./project-content";

const sha = "0".repeat(64);
const design = projectOf(sampleDesign, "Unit");
/** The rows of one project in the shell's store and in the preview's. */
const shell = {
  projects: [{ name: "Kitchen", customer: "Muller", notes: "n", design: JSON.stringify(design), created_at: "2026-11-02T08:00:00Z", updated_at: "2026-11-03T08:00:00Z", thumbnail: null, scene: null, profile_link: '{"id":"w","name":"Atelier","version":null}' }],
  project_assets: [{ sha256: sha, name: "plan.pdf", media_type: "application/pdf", size: 3, role: "source", added_at: "2026-11-02T09:00:00Z", meuble_id: "m1" }],
  quotes: [{ id: "q1", quote: "{}" }],
};
const preview = {
  projects: [{ id: "p", name: "Kitchen", customer: "Muller", notes: "n", designJson: JSON.stringify(design), createdAt: "2026-11-02T08:00:00Z", updatedAt: "2026-11-03T08:00:00Z", thumbnail: null, sceneJson: null, profileLink: { id: "w", name: "Atelier", version: null } }],
  project_assets: [{ projectId: "p", sha256: sha, name: "plan.pdf", mediaType: "application/pdf", size: 3, role: "source", addedAt: "2026-11-02T09:00:00Z", meubleId: "m1" }],
  quotes: [{ id: "q1", quoteJson: "{}" }],
};
const deps = { projects: null as never, files: null as never };

describe("the rows of a project", () => {
  it("say the same from the shell's store and the preview's", () => {
    expect(contentOf(shell)).toEqual(contentOf(preview));
    expect(contentOf(shell)).toMatchObject({ createdAt: "2026-11-02T08:00:00Z", profileLink: { id: "w" }, assets: [{ mediaType: "application/pdf", meuble: "m1" }] });
  });

  it("take what a project file says, in the form of their store; the quotes stay", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const c = { ...contentOf(shell), name: "Bath" };
    const at = "2026-12-17T10:00:00.000Z";
    const built = await buildWorkspaceFile(c, async () => bytes, at, null, deps);
    expect(await buildWorkspaceFile(c, async () => bytes, at, null, deps)).toEqual(built); // the same again
    const file = await readProjectFile(built);
    const a = withFile(shell, file, at) as typeof shell;
    expect(Object.keys(a.projects[0]!).sort()).toEqual(Object.keys(shell.projects[0]!).sort());
    expect(Object.keys(a.project_assets[0]!).sort()).toEqual(Object.keys(shell.project_assets[0]!).sort());
    expect(a.projects[0]).toMatchObject({ name: "Bath", created_at: "2026-11-02T08:00:00Z", updated_at: at });
    expect(typeof a.projects[0]!.scene).toBe("string");
    expect(a.quotes).toEqual(shell.quotes);
    const b = withFile(preview, file, at) as typeof preview;
    expect(b.projects[0]).toMatchObject({ id: "p", name: "Bath", updatedAt: at });
    expect(JSON.parse(b.projects[0]!.designJson)).toEqual(file.design);
    expect(contentOf(a)).toEqual(contentOf(b));
    expect(b.project_assets[0]!.sha256).toBe(file.assets[0]!.sha256);
  });
});
