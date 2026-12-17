import { download, pickFile } from "./browser-io";
import type { ProjectFilesApi } from "./platform";

/** Project files in the browser preview, which has no paths: download and upload. End-to-end tests put a disk here (`e2e/tests/disk.fake.ts`). */
export const browserFiles: ProjectFilesApi = {
  native: false,
  pickOpen: async () => null,
  pickSave: async () => null,
  read: async () => {
    throw new Error("not_allowed: no file paths in the browser preview");
  },
  write: async () => {
    throw new Error("not_allowed: no file paths in the browser preview");
  },
  stat: async () => null,
  pending: async () => [],
  onOpen: () => () => {},
  recent: async () => [],
  addRecent: async () => {},
  removeRecent: async () => {},
  download: (name, bytes) => download(name, new Blob([bytes as BlobPart], { type: "application/x-timbr-project" })),
  upload: () => pickFile(".timbr,application/x-timbr-project,application/zip"),
};
