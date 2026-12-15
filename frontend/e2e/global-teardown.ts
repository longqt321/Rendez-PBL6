import { execSync } from "node:child_process"

export default function globalTeardown(): void {
  if (!process.env.E2E_BACKEND_URL) return

  const sql =
    "delete from users where email like '%@rendez.local' or email like '%@rendez.test' or handle like 'e2e\\_%';"
  try {
    execSync(`docker exec rendez-postgres psql -U rendez -d rendez -c "${sql}"`, { stdio: "pipe" })
  } catch (error) {
    console.warn("[e2e-teardown] Không dọn được dữ liệu kiểm thử:", error)
  }
}
