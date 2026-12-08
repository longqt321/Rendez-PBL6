import { createApp } from "./app"
import { env } from "./env"
import { encode as encodeEmbeddings, warmEmbeddings } from "./lib/embeddings"
import { scorePairsLocal } from "./lib/search/reranker"
import { logger } from "./lib/logger"
import { prisma } from "./lib/prisma"
import { pubsub } from "./lib/pubsub"
import { startQueue, stopQueue } from "./lib/queue"
import { closeRedis } from "./lib/redis"

const app = createApp()

// Khởi tạo Postgres PubSub (LISTEN/NOTIFY) cho giao tiếp đa tiến trình SSE
await pubsub.init().catch((err) => logger.error({ err }, "Lỗi khởi tạo PubSub"))

// Chỉ instance đầu tiên (hoặc nếu không có biến WORKER_DISABLED) mới chạy pg-boss cron & warm-up ONNX
const isWorkerDisabled =
  process.env.WORKER_DISABLED === "true" || process.env.WORKER_DISABLED === "1"
if (!isWorkerDisabled) {
  await startQueue()
  void warmEmbeddings()
}

const embeddingPort = Number(process.env.EMBEDDING_INTERNAL_PORT ?? 0)
const embeddingServer =
  !isWorkerDisabled && Number.isInteger(embeddingPort) && embeddingPort > 0
    ? Bun.serve({
        hostname: "127.0.0.1",
        port: embeddingPort,
        idleTimeout: 10,
        fetch: async (request) => {
          const pathname = new URL(request.url).pathname
          if (request.method !== "POST") {
            return new Response("Not Found", { status: 404 })
          }
          if (pathname === "/embed") {
            try {
              const body = (await request.json()) as { texts?: unknown }
              if (!Array.isArray(body.texts) || !body.texts.every((t) => typeof t === "string")) {
                return Response.json({ error: "Invalid texts" }, { status: 400 })
              }
              const vectors = await encodeEmbeddings(body.texts)
              if (!vectors) {
                return Response.json({ error: "Embedding unavailable" }, { status: 503 })
              }
              return Response.json({ vectors: vectors.map((vec) => Array.from(vec)) })
            } catch {
              return Response.json({ error: "Bad Request" }, { status: 400 })
            }
          }
          if (pathname === "/rerank") {
            try {
              const body = (await request.json()) as { query?: unknown; docs?: unknown }
              if (
                typeof body.query !== "string" ||
                !Array.isArray(body.docs) ||
                !body.docs.every((d) => typeof d === "string")
              ) {
                return Response.json({ error: "Invalid rerank payload" }, { status: 400 })
              }
              const scores = await scorePairsLocal(body.query, body.docs)
              if (!scores) {
                return Response.json({ error: "Reranker unavailable" }, { status: 503 })
              }
              return Response.json({ scores })
            } catch {
              return Response.json({ error: "Bad Request" }, { status: 400 })
            }
          }
          return new Response("Not Found", { status: 404 })
        },
      })
    : null

const server = Bun.serve({
  port: env.PORT,
  reusePort: true, // Cho phép nhiều tiến trình Bun bind cùng 1 cổng để tận dụng đa nhân CPU
  idleTimeout: 30,

  fetch: (request, bunServer) =>
    app.fetch(request, { remoteAddress: bunServer.requestIP(request)?.address ?? "" }),
})

logger.info(
  {
    pid: process.pid,
    port: server.port,
    env: env.NODE_ENV,
    worker: !isWorkerDisabled,
  },
  "API instance đã khởi động",
)

let shuttingDown = false
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true
  logger.info({ signal, pid: process.pid }, "Nhận tín hiệu tắt — đóng server")

  // Force-exit guard: nếu kết nối SSE dài hạn không tự đóng sau 10s, ép thoát sạch để không treo deploy.
  const forceTimer = setTimeout(() => {
    logger.warn({ signal, pid: process.pid }, "Graceful shutdown quá 10s — ép thoát tiến trình")
    process.exit(1)
  }, 10_000)
  forceTimer.unref?.()

  await server.stop()
  await embeddingServer?.stop()
  await pubsub.cleanup().catch((error) => logger.error({ err: error }, "Đóng PubSub lỗi"))
  if (!isWorkerDisabled) {
    await stopQueue().catch((error) => logger.error({ err: error }, "Đóng queue lỗi"))
  }
  await prisma.$disconnect().catch((error) => logger.error({ err: error }, "Đóng Prisma lỗi"))
  await closeRedis()
  clearTimeout(forceTimer)
  process.exit(0)
}

process.on("SIGTERM", () => void shutdown("SIGTERM"))
process.on("SIGINT", () => void shutdown("SIGINT"))
