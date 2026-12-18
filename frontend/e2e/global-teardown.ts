import { execSync } from "node:child_process"
import { readFileSync } from "node:fs"

function readDemoEmail(): string {
  try {
    const account = JSON.parse(readFileSync("e2e/.auth/backend-account.json", "utf8")) as {
      email?: string
    }
    return (account.email ?? "").replaceAll("'", "''")
  } catch {
    return ""
  }
}

export default function globalTeardown(): void {
  if (!process.env.E2E_BACKEND_URL) return

  const demoEmail = readDemoEmail()

  const conditions = ["email like 'e2e\\_%@rendez.test'", "handle like 'e2e\\_%'"]
  if (demoEmail) conditions.push(`email = '${demoEmail}'`)
  const sql = `delete from users where ${conditions.join(" or ")};`
  try {
    execSync(`docker exec rendez-postgres psql -U rendez -d rendez -c "${sql}"`, { stdio: "pipe" })
  } catch (error) {
    console.warn("[e2e-teardown] Không dọn được dữ liệu kiểm thử:", error)
  }
}
