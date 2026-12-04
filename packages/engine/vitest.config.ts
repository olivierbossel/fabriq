import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./test/setup.ts"],
    // Property tests set their own limit (PROPERTY_TIMEOUT in test/property.ts); the others are fast but share the
    // machine with every other package's tests under `pnpm test`.
    testTimeout: 15_000,
  },
});
