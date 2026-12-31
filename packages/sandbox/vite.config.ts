import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: "./",
  // Edit the source live, but exercise the package entry points in production builds.
  resolve: { tsconfigPaths: command === "serve" },
}));
