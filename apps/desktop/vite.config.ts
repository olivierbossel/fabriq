import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
// @ts-expect-error type error without @types/node package
import process from "node:process";
// @ts-expect-error type error without @types/node package
import { fileURLToPath } from "node:url";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), tailwindcss()],
  // `@/` points at src (shadcn/ui components import `@/lib/utils` and `@/components/ui/*`).
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },

  build: {
    rolldownOptions: {
      output: {
        // Libraries in chunks of their own, apart from the app's code: each stays under the size warning, and an app
        // update does not change them. Sections, dictionaries, the 3D view and the exporters are split by their dynamic
        // imports (React.lazy, import()).
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "engine", test: /node_modules[\\/]zod[\\/]|packages[\\/]engine[\\/]src[\\/]/ },
            {
              name: "ui",
              test: /node_modules[\\/](radix-ui|@radix-ui|@floating-ui|cmdk|sonner|lucide-react|tailwind-merge|class-variance-authority|clsx|react-remove-scroll[^\\/]*|aria-hidden|use-callback-ref|use-sidecar|get-nonce|react-style-singleton|detect-node-es|tslib)[\\/]/,
            },
          ],
        },
      },
    },
    // The 3D view's chunk (three.js and react-three-fiber, about 950 kB) cannot be split usefully: three.js is one ES
    // module and the view needs all of it. It loads only when the 3D view opens. Every other chunk stays under 500 kB.
    chunkSizeWarningLimit: 1000,
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1520,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1521,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
