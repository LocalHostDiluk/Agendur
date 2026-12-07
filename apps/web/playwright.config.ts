import { defineConfig } from "@playwright/test";

const customBaseURL = process.env.PLAYWRIGHT_BASE_URL?.trim();
const baseURL = customBaseURL || "http://127.0.0.1:3107";
const channel = process.env.PLAYWRIGHT_CHANNEL?.trim() || undefined;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "*.pw.ts",
  use: {
    baseURL,
    browserName: "chromium",
    ...(channel ? { channel } : {}),
  },
  webServer: customBaseURL
    ? undefined
    : {
        command: "bun run dev --hostname 127.0.0.1 --port 3107",
        url: "http://127.0.0.1:3107/register",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
