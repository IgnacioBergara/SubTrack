import { defineConfig, devices } from "@playwright/test";
import { E2E_BASE_URL, E2E_PORT, E2E_SERVER_ENV } from "./tests/e2e/environment";

const CI = Boolean(process.env.CI);

/**
 * RNF-03: pocos E2E, solo los flujos principales, contra la app compilada y un Postgres real.
 * En CI el build ya corrió en un paso anterior; en local se compila antes de levantarla.
 */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // Comparten la base: de a uno, para que el orden no importe.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: E2E_BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `${CI ? "" : "npm run build && "}npm run start -- --port ${E2E_PORT}`,
    url: E2E_BASE_URL,
    reuseExistingServer: !CI,
    timeout: 180_000,
    env: E2E_SERVER_ENV,
  },
});
