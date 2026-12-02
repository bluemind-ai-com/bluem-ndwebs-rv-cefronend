import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/intro",
  outputDir: "./test-results/intro",
  workers: 1,
  timeout: 45000,
  use: { baseURL: process.env.BASE_URL || "http://localhost:3204", browserName: "chromium", trace: "retain-on-failure" },
  webServer: process.env.BASE_URL ? undefined : {
    command: "npm run start -- --port 3204",
    url: "http://localhost:3204", reuseExistingServer: false, timeout: 60000,
  },
});
