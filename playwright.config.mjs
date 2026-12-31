import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4179";

export default defineConfig({
  testDir: "./tests",
  use: { baseURL },
  webServer: {
    command: "npm run preview --workspace=packages/sandbox -- --host 127.0.0.1 --port 4179 --strictPort",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
