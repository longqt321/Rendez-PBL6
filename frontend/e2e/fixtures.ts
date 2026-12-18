import { readFileSync } from "node:fs"
import { expect, request, test as base, type APIRequestContext } from "@playwright/test"
import { e2eAccount } from "./credentials.js"

type BrowserStorageState = Awaited<ReturnType<APIRequestContext["storageState"]>>

const EMPTY_STATE: BrowserStorageState = { cookies: [], origins: [] }

export const test = base.extend<{ freshSession: boolean }>({
  freshSession: [false, { option: true }],
  storageState: async ({ freshSession }, provide) => {
    const backendURL = process.env.E2E_BACKEND_URL
    if (!backendURL) {
      await provide(EMPTY_STATE)
      return
    }

    if (!freshSession) {
      try {
        const saved = JSON.parse(
          readFileSync("e2e/.auth/backend.json", "utf8"),
        ) as BrowserStorageState
        await provide(saved)
      } catch {
        await provide(EMPTY_STATE)
      }
      return
    }

    const account = e2eAccount()
    const api = await request.newContext({ baseURL: backendURL })
    try {
      const login = await api.post("/api/v1/session", {
        data: { email: account.email, password: account.password },
      })
      if (!login.ok()) {
        throw new Error(
          `Không đăng nhập được tài khoản e2e: ${login.status()} ${await login.text()}`,
        )
      }
      await provide(await api.storageState())
    } finally {
      await api.dispose()
    }
  },
})

export { expect }
