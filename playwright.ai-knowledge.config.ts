import { defineConfig } from "@playwright/test";

export default defineConfig({ testDir: "./tests/ai-knowledge", workers: 1, outputDir: "./test-results/ai-knowledge" });
