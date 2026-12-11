/**
 * Lets the bench import desktop modules (written for Vite, with extensionless relative imports) under plain Node:
 * a relative specifier without extension that Node cannot find is retried with `.ts`, then `.tsx`.
 * Registered with `node --import ./src/ts-resolve.ts`.
 */
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (!/^\.\.?\//.test(specifier) || /\.[cm]?[jt]sx?$/.test(specifier)) throw e;
      for (const ext of [".ts", ".tsx"]) {
        try {
          return next(specifier + ext, context);
        } catch {
          // next extension
        }
      }
      throw e;
    }
  },
});
