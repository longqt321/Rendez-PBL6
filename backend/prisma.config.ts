

import { defineConfig, env } from "prisma/config"

const loadEnvFile = (process as unknown as { loadEnvFile?: (path?: string) => void }).loadEnvFile
try {
  loadEnvFile?.()
} catch {

}

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
  },
  migrations: {
    path: "prisma/migrations",
    seed: "bun run scripts/seed.ts",
  },
})
