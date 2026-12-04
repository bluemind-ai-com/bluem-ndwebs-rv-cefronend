import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/checkout", outputDir: "./test-results/checkout", workers: 1, timeout: 60000,
  use: { baseURL: process.env.BASE_URL || "http://localhost:3201", trace: "retain-on-failure", video: "on" },
  webServer: process.env.BASE_URL ? undefined : { command: "npm run start -- --port 3201", url: "http://localhost:3201", env: { VERCEL_ENV: "preview" }, timeout: 60000 },
});
