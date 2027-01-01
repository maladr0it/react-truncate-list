import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

// Serves tests/page.tsx and the cases against the library source.
export default defineConfig({
  root: path("."),
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "react-truncate-list/dist": path("../packages/react-truncate-list/src"),
      "react-truncate-list": path("../packages/react-truncate-list/src/index.tsx"),
    },
  },
  server: { port: 5199, fs: { allow: [path("..")] } },
  logLevel: "error",
});
