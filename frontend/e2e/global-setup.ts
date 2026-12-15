import { execSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { request } from "@playwright/test"

const RUN_SUFFIX = Date.now().toString(36)

const DEMO_USER = {
  name: "Minh Anh",
  email: `demo-${RUN_SUFFIX}@rendez.local`,
  password: "rendez-demo-123",
  handle: `minhanh${RUN_SUFFIX}`,
  acceptTerms: true,
}

export default async function globalSetup(): Promise<void> {
  const backendURL = process.env.E2E_BACKEND_URL
  if (!backendURL) return

  const context = await request.newContext({ baseURL: backendURL })
  try {
    const register = await context.post("/api/v1/register", { data: DEMO_USER })

    if (!register.ok() && register.status() !== 409) {
      throw new Error(`Không tạo được tài khoản e2e: ${register.status()} ${await register.text()}`)
    }

    execSync(
      `docker exec rendez-postgres psql -U rendez -d rendez -c "update users set email_verified = true where email = '${DEMO_USER.email}';"`,
      { stdio: "pipe" },
    )

    const login = await context.post("/api/v1/session", {
      data: { email: DEMO_USER.email, password: DEMO_USER.password },
    })
    if (!login.ok()) {
      throw new Error(`Không đăng nhập được tài khoản e2e: ${login.status()} ${await login.text()}`)
    }

    mkdirSync("e2e/.auth", { recursive: true })
    await context.storageState({ path: "e2e/.auth/backend.json" })

    writeFileSync("e2e/.auth/backend-account.json", JSON.stringify(DEMO_USER))
  } finally {
    await context.dispose()
  }
}
