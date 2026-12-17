import { mergeConfig, type Plugin } from "vite";
import { fileURLToPath } from "node:url";
import base from "./vite.config";

/** The modules that call the shell, or stand for it in the browser, which the end-to-end tests replace by fakes (`page.route` on their URL). */
const FAKED = ["src/lib/folders/api.ts", "src/lib/updates/api.ts", "src/lib/browser-files.ts"];

/** Keeps each of these modules in a file of its own at its source path (+ `.js`), loaded from there by the app: a test can answer for it, as on the dev server. */
function faked(): Plugin {
  const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));
  return {
    name: "e2e-faked-modules",
    enforce: "pre",
    buildStart() {
      for (const path of FAKED) this.emitFile({ type: "chunk", id: file(path), fileName: `${path}.js`, preserveSignature: "strict" });
    },
    async resolveId(source, importer, options) {
      if (!importer || !/\/(api|browser-files)$/.test(source)) return null;
      const found = await this.resolve(source, importer, { ...options, skipSelf: true });
      const path = FAKED.find((p) => found?.id === file(p));
      return path ? { id: `/${path}.js`, external: "absolute" } : null;
    },
  };
}

/** The app built for the end-to-end tests (`e2e/playwright.config.ts`): the production build, with the modules above apart. */
export default mergeConfig(base({ command: "build", mode: "production" }), {
  plugins: [faked()],
  build: { outDir: fileURLToPath(new URL("../../e2e/.app", import.meta.url)), emptyOutDir: true, reportCompressedSize: false },
});
