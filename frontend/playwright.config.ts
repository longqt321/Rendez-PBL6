import { defineConfig, devices } from "@playwright/test"

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5199"
const backendURL = process.env.E2E_BACKEND_URL

export default defineConfig({
  testDir: "./e2e",

  retries: 1,
  timeout: 60_000,
  workers: 2,
  reporter: [["list"]],
  globalSetup: backendURL ? "./e2e/global-setup.ts" : undefined,

  globalTeardown: backendURL ? "./e2e/global-teardown.ts" : undefined,
  use: {
    baseURL,
    locale: "vi-VN",
    trace: "on-first-retry",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "bun run dev --port 5199 --strictPort",
    url: baseURL,

    reuseExistingServer: !backendURL,
    timeout: 60_000,
    env: backendURL
      ? { VITE_ENABLE_MOCKS: "false", VITE_PROXY_TARGET: backendURL }
      : { VITE_ENABLE_MOCKS: "true" },
  },
  projects: [
    {
      name: "mock",
      use: { ...devices["Desktop Chrome"] },
    },

    ...(backendURL
      ? [
          {
            name: "backend",
            use: {
              ...devices["Desktop Chrome"],
            },
          },
        ]
      : []),
  ],
})
