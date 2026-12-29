import { defineConfig, devices } from "@playwright/test";
const testing = Boolean(process.env.MEREDIAN_TEST_STATE);
const baseURL = testing ? "http://localhost:15173" : "http://localhost:5173";
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL,
    launchOptions: process.env.MEREDIAN_BROWSER_PATH
      ? { executablePath: process.env.MEREDIAN_BROWSER_PATH }
      : undefined,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run dev",
    url: baseURL + "/api/health",
    reuseExistingServer: !testing && !process.env.CI,
    timeout: 120000,
  },
});
