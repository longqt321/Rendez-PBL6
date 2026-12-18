# Backend — Rendez API

Hono 4 + Bun 1.3 + Prisma 7 + Kysely + PostgreSQL 17 (`pgvector`, `pg_trgm`, `unaccent`, `pg_stat_statements`) + Redis 7 + Better Auth + `croner` + `ml-service` (FastAPI/ONNX `bge-m3`).

- Stack đầy đủ: [`../docs/STACK.md`](../docs/STACK.md)
- Tài liệu API: [`../docs/backend/API.md`](../docs/backend/API.md)
- Vận hành & deploy: [`../docs/backend/RUNBOOK.md`](../docs/backend/RUNBOOK.md)

## Hiện trạng hệ thống

- **Cơ sở dữ liệu:** **37 migration**, **38 model Prisma** và **14 enum** (`prisma/schema.prisma`, chuẩn hóa 3NF cho `tags`/`place_tags` và `sources`/`place_sources`); nguồn dữ liệu chuẩn duy nhất cho seed và frontend mock là **1.729 địa điểm** (7 hạng mục, 12 địa bàn Đà Nẵng 2025) trong `data/places.json` — 1.728 công khai ở `SEED_MODE=dev`/`test` và mock giao diện (1 quán giữ chưa duyệt), 1.729 ở `SEED_MODE=prod`.
- **Tầng truy vấn lai:** Prisma 7 cho CRUD chuẩn kết hợp Kysely (`src/lib/kysely.ts`, sinh kiểu tự động qua `prisma-kysely`) cho các truy vấn ghép bảng phức tạp, CTE và `distinctOn`.
- **Route & Kiểm thử:** **15 router module** (`src/routes/index.ts`: `auth`, `places`, `users`, `posts`, `notifications`, `reviews`, `collections`, `rooms`, `media`, `tiles`, `og`, `events`, `admin`, `location`, `submissions`) cùng `/healthz`, `/readyz` và better-auth `/auth/*`; **52 tệp test / 402 ca** trong `test/` (`bun run test` chạy tuần tự từng file qua `scripts/test-all.sh` cùng Testcontainers Postgres) — đo thực tế **402/402 ca đạt trên 52/52 tệp (11.933 assertions)**.
- **Xác thực (`better-auth`):** Hỗ trợ email/mật khẩu (bắt buộc xác thực email, gửi mail thật qua SMTP khi đủ `SMTP_*` + `MAIL_FROM`), đăng nhập Google OAuth có điều kiện, khôi phục mật khẩu và cron `auth-cleanup` dọn token hết hạn lúc `04:15` giờ VN.
- **Tính năng & Hạ tầng:**
  - **Tìm kiếm & Gợi ý:** Hybrid search (`pg_trgm` + FTS + vector `Xenova/bge-m3` 1024 chiều `halfvec(1024)`/HNSW nhị phân + khớp tên bốn mức + EGRF, không còn reranker), mô hình đồ thị tự huấn luyện **Hetero-Geo-LightGCN** (`backend/data/models/hetero-lightgcn.json`), gợi ý cá nhân hóa + DES cold-start (`GET /places/recommended`), thu thập hành vi bulk `unnest` (`POST /events`).
  - **Phòng nhóm & Thông báo SSE:** Điều phối phòng nhóm (đề xuất ứng viên, tọa độ thành viên, tính khoảng cách bằng `@turf/distance` & xếp hạng đáp ứng tiêu chí), thông báo qua SSE phát sự kiện thời gian thực qua Postgres `LISTEN/NOTIFY` (`src/lib/pubsub.ts`). Không còn nhắn tin trực tiếp, chặn người dùng hay điểm neo vị trí cá nhân.
  - **Lưu trữ ảnh & Bên thứ ba:** Cloudflare R2 ký URL tải ảnh trực tiếp bằng `aws4fetch` (`src/lib/r2.ts`) kèm fallback kho cục bộ (`MEDIA_LOCAL_FALLBACK`), proxy tile bản đồ chống SSRF; `cockatiel` circuit breaker cho embeddings/SMTP/tiles.
  - **Redis & Độ bền:** `Bun.RedisClient` (`src/lib/redis.ts`) cho rate-limit, cache và dedupe `/events` (kèm fallback in-memory).
  - **Tác vụ nền:** `croner` + `pg_try_advisory_lock` trong một tiến trình Bun (`src/lib/queue.ts`) cho 4 cron: `place-detect` (5 phút), `refresh-affinity`, `event-retention`, `auth-cleanup`. Không còn `pg-boss`/worker/cluster.
  - **Quan sát vận hành:** `AsyncLocalStorage` (`src/lib/request-context.ts`) + Pino Canonical Log Line phân rã độ trễ (`db`, `redis`, `embed`, `external`, `app`), nối `traceparent` / `X-Request-Id`, hai endpoint `/healthz` và `/readyz`. Đã cắt endpoint telemetry/RUM và trang Observability trong Cổng quản trị.

## Chạy dev

```bash
cd ..                      # về thư mục gốc repo
bun run db:up              # Postgres 17 (:5432) + Redis 7 (:6379)
cp backend/.env.example backend/.env
bun run db:migrate         # chạy migration
bun run db:seed            # chạy seed độc lập (idempotent)
cd backend && bun run scripts/embed-places.ts   # nạp vector bge-m3 (1.729 quán)
cd .. && bun run dev:api   # http://localhost:8000/healthz
```

## Kiểm tra

```bash
bun run typecheck                    # tsc --noEmit
bun test test/observability.test.ts  # unit test nhanh không cần Docker
bun run test                         # toàn bộ 52 file test / 402 ca (402/402 đạt — Testcontainers Postgres)
bun run build                        # bundle backend/dist/server.js
```

## Ghi chú

- `generated/` và `.env` được bỏ qua khỏi git; không chỉnh sửa migration lịch sử trong `prisma/migrations/`.
- Prisma 7 dùng driver adapter `@prisma/adapter-pg` với URL cấu hình trong `prisma.config.ts`.
