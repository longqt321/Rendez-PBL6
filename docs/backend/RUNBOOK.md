# RUNBOOK — vận hành backend Rendez

> Đối tượng: người chạy/dev backend. Mọi lệnh chạy từ thư mục gốc repo
> (`~/Projects/rendez`) trừ khi ghi khác. Cập nhật: 2026-12-18.

## 1. Yêu cầu môi trường

| Thành phần | Phiên bản | Kiểm tra |
|---|---|---|
| Bun | 1.3.14 | `bun --version` |
| Docker + compose | 24+ | `docker compose version` |
| PostgreSQL | 17 (container) | `docker compose ps postgres` |
| Redis | 7-alpine (container) | `docker compose ps redis` |

## 2. Chạy dev (không container hoá API)

```bash
bun run db:up                          # Postgres 17 (:5432) + Redis 7 (:6379)
cd backend
cp .env.example .env                   # nếu chưa có; điền BETTER_AUTH_SECRET >= 32 ký tự
bun install                            # từ root nếu chưa: bun install
bunx prisma migrate deploy             # áp migration đã commit
bun run seed                           # corpus 1.729 POI (idempotent, SEED_MODE=dev|prod|test)
                                       # dev/test/mock: 1.728 công khai (1 quán chưa duyệt); prod: 1.729/1.729
bun run scripts/embed-places.ts        # nạp vector bge-m3 1024d (cần ml-service hoặc model local)
bun run dev                            # API ở http://localhost:8000, watch mode
```

Kiểm tra nhanh:

```bash
xh GET :8000/healthz                   # {"status":"ok"}
xh GET :8000/readyz                    # {"status":"ok"} — có kiểm DB
xh GET :8000/api/v1/places --limit 5   # Page<Place>
```

Frontend dev (`bun run dev` hoặc `bun run dev:web` ở root) proxy `/api/v1` sang `:8000`, không cần
CORS. `bun run dev:all` khởi động cả Postgres/Redis, migration rồi hai dev server song song.

## 3. Biến môi trường

| Biến | Bắt buộc | Mặc định | Ghi chú |
|---|---|---|---|
| `DATABASE_URL` | ✔ | — | Phải bắt đầu bằng `postgres` |
| `PORT` | — | `8000` | Khớp `VITE_PROXY_TARGET` của FE |
| `NODE_ENV` | — | `development` | `production` chặn secret dev |
| `BETTER_AUTH_SECRET` | ✔ (prod) | secret dev | ≥ 32 ký tự; production **phải** đổi |
| `BETTER_AUTH_URL` | — | `http://localhost:8000` | Dùng dựng cookie/callback |
| `CORS_ORIGINS` | — | rỗng | CSV origin FE; rỗng = không CORS (dev qua proxy) |
| `APP_ORIGIN` | — | `http://localhost:5173` (`env.ts`), `https://localhost:5173` trong `compose.yaml` | Origin FE — đích redirect của link xác thực email; tự thêm vào `trustedOrigins` |
| `LOG_LEVEL` | — | `info` | `fatal\|error\|warn\|info\|debug\|trace` |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | — | rỗng | Đủ 4 → bật presigned URL R2; thiếu → dùng kho cục bộ (xem `MEDIA_LOCAL_FALLBACK`) |
| `R2_PUBLIC_BASE_URL` | — | rỗng | Domain đọc ảnh công khai (Custom Domain hoặc `r2.dev`); thiếu thì `publicUrl` trả endpoint storage không đọc công khai được |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | — | rỗng | Đủ → gửi mail xác thực đăng ký **và** đặt lại mật khẩu thật; thiếu → dev log link khi `DEMO_AUTO_VERIFY_EMAIL=false` (nếu `true` thì fallback tự xác thực), production chỉ ghi nhận |
| `TRUSTED_PROXIES` | — | rỗng | CSV IP/mạng proxy tin tưởng (để lấy IP client thật cho rate limit); rỗng = chỉ tin socket trực tiếp |
| `REDIS_URL` | — | rỗng (`env.ts`); `dev:api` ở root mặc định `redis://127.0.0.1:6379` | Rate limit, cache, dedupe `/events`, vị trí GPS đồng bộ; rỗng → fallback in-memory |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | — | rỗng | Đủ cặp → bật đăng nhập Google OAuth (nút hiện ở trang đăng nhập/đăng ký) |
| `DEMO_AUTO_VERIFY_EMAIL` | — | `false` (`backend/.env.example`, `compose.yaml`) | Chỉ khi `true` + `NODE_ENV != production` + SMTP gửi thất bại mới tự đánh dấu email đã xác thực; SMTP gửi thành công vẫn bắt buộc bấm link. Demo local đặt `true` trong root `.env` làm fallback; production luôn bỏ qua cờ này |
| `DATA_DIR` | — | source `backend/data` / `backend/data` theo cwd | Thư mục runtime cho model `models/hetero-lightgcn.json` và ảnh upload `uploads/`; trong Docker là `/app/backend/data` (tile cache hiện tính theo cwd, không đọc `DATA_DIR`) |
| `MEDIA_LOCAL_FALLBACK` | — | bật | `false` → tắt kho ảnh cục bộ `DATA_DIR/uploads`; khi đó thiếu R2 sẽ trả `503` |
| `EMBEDDING_SERVICE_URL` | — | rỗng | URL `ml-service` (vd `http://ml-service:8001`) cho `/embed`; rỗng → nạp model local trong tiến trình |
| `TRANSFORMERS_CACHE_DIR` | — | `$TMPDIR/rendez-transformers-cache` | Thư mục cache model `Xenova/bge-m3` khi nạp local |
| `SEED_MODE` | — | theo `NODE_ENV` | `dev` \| `prod` \| `test` — quyết định mức làm giàu dữ liệu seed |
| `SEED_ADMIN_EMAIL` | — | rỗng | Email được nâng lên vai trò `admin` sau khi seed |
| `APP_ENV` | — | theo `NODE_ENV` | Cờ môi trường hiển thị trên `/admin/overview` và dùng cho ẩn PII log |
| `BYPASS_RATE_LIMIT` | — | rỗng | `1` → bỏ qua rate limit (**chỉ** dùng cho test/load-test) |

Env được validate **một lần lúc boot** (`backend/src/env.ts`); sai → process thoát ngay
với thông báo rõ, không chạy nửa vời.

`compose.yaml` nạp `backend/.env` qua `env_file`, nhưng ghi đè `DEMO_AUTO_VERIFY_EMAIL`,
`APP_ORIGIN`, `BETTER_AUTH_URL` bằng giá trị interpolate từ root `.env`/shell. Sửa 3 biến này xong
phải recreate `api`; riêng `APP_ORIGIN` còn phải build lại `web` (`VITE_APP_ORIGIN`).

## 4. Migration và seed

```bash
cd backend
bunx prisma migrate deploy     # production/CI: chỉ áp migration đã commit
bunx prisma migrate dev        # dev: tạo migration mới (KHÔNG sửa migration đã commit)
bunx prisma generate           # sau mỗi lần đổi schema
bun run seed                   # idempotent: upsert theo id place
```

Quy tắc: migration đã commit là bất biến. Cần đổi schema → migration mới.

## 5. Test

```bash
cd backend
bun run test                   # 52 file test qua scripts/test-all.sh (Testcontainers Postgres 17 thật)
bun test --parallel=1          # chạy trực tiếp; bắt buộc tuần tự
bun run typecheck              # tsc --noEmit
```

- `--parallel=1` là **bắt buộc**: mỗi file test tự dựng container riêng; chạy chung process
  sẽ khiến file sau dùng connection của container đã bị file trước dừng (ECONNREFUSED).
- Mỗi file test: start container → `prisma migrate deploy` → seed → chạy → stop container.
  Cần Docker đang chạy; tốn ~8s/file.
- Chạy `scripts/test-all.sh` tuần tự từng file; kiểm tra lại số ca thực tế sau mỗi lần đổi schema/route.
- Nhóm kết nối dùng chung: `src/lib/prisma.ts` tạo `PrismaPg(pgPool, { disposeExternalPool: true })`
  để `prisma.$disconnect()` đóng luôn pool. Thiếu cờ này, mọi script CLI và tiến trình test
  treo thêm đúng `idleTimeoutMillis` (30s) sau khi in dòng kết thúc.

## 6. Docker (production-like)

```bash
export BETTER_AUTH_SECRET=$(openssl rand -hex 32)   # production BẮT BUỘC
docker compose build                                 # api + migrate + web + ml-service
docker compose up -d                                 # postgres/redis/ml-service → migrate → api/web
docker compose ps
docker compose logs -f api
```

Thứ tự khởi động: `postgres` + `redis` + `ml-service` (healthy) → `migrate` (one-shot:
`prisma migrate deploy → seed.ts → embed-places.ts`) → `api` (`depends_on:
service_completed_successfully`) và `web`.

- Image runtime chạy bằng user `bun`, không chứa devDependency.
- Healthcheck của container gọi `/healthz`; dùng `/readyz` cho load balancer.
- Service `migrate` chạy `prisma migrate deploy` → `seed.ts` → `embed-places.ts` (gọi `ml-service` healthy trước khi xong). Seed idempotent; có thể chạy lại tay: `docker compose run --rm migrate bun run seed`.

## 7. Job nền (`croner` + advisory lock)

Một tiến trình Bun đơn chạy 4 cron trong `backend/src/lib/queue.ts`, múi giờ `Asia/Ho_Chi_Minh`;
mỗi lần chạy giành khóa `pg_try_advisory_lock` để an toàn khi có nhiều instance:

| Tên | Cron | Việc làm |
|---|---|---|
| `place-detect` | `*/5 * * * *` | Phát hiện địa điểm trong bài chưa gắn thẻ |
| `refresh-affinity` | `30 3 * * *` | Tính lại cache item-item affinity |
| `event-retention` | `0 4 * * *` | Tạo partition tháng T+1, xoá partition > 180 ngày |
| `auth-cleanup` | `15 4 * * *` | Xoá session/verification/idempotency hết hạn |

- Không còn hàng đợi `pg-boss`, DLQ hay `daily-picks`.
- Idempotence: bảng `place_suggestion_notifications` khoá chính `post_id` — một bài chỉ
  được thông báo một lần.
- Sau khi tạo bài chưa gắn địa điểm, route gọi `enqueuePlaceDetect` (chạy nền ngay, không chờ cron).
- Theo dõi qua log Pino `... xong`; không có bảng job để query.

## 8. Sự cố thường gặp

| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| `Biến môi trường không hợp lệ: DATABASE_URL…` | thiếu/sai URL | điền `.env`, URL phải bắt đầu `postgres` |
| `BETTER_AUTH_SECRET phải được đặt riêng ở production` | chạy prod với secret dev | đặt secret ≥ 32 ký tự |
| `prisma migrate deploy` báo `CLI.COMMAND_MOVED` | `bunx` tải Prisma mới (8.x) | dùng Prisma trong `node_modules` (image builder/migrator) hoặc `bun run db:deploy` |
| Test fail `ECONNREFUSED` | chạy `bun test` không có `--parallel=1` | thêm `--parallel=1` |
| `Prisma schema mismatch: Missing columns …` | client cũ sau migration | `bunx prisma generate` |
| `/media` trả 503 | thiếu R2 **và** `MEDIA_LOCAL_FALLBACK=false` | điền 4 biến `R2_*`, hoặc bỏ cờ tắt fallback — hướng dẫn: [R2-SETUP.md](./R2-SETUP.md) |
| Upload ảnh báo lỗi CORS trong console | bucket chưa có CORS Policy | thêm CORS Policy cho bucket (mục 3 của R2-SETUP.md) |
| Không nhận được mail quên mật khẩu | chưa cấu hình SMTP hoặc key/domain sai | điền `SMTP_*` + `MAIL_FROM` — hướng dẫn: [SMTP-SETUP.md](./SMTP-SETUP.md); xem log `Gửi email đặt lại mật khẩu thất bại` |
| Không nhận được mail xác thực khi đăng ký | chưa cấu hình SMTP | như trên; dev xem log `DEV ONLY — link xác thực email` (khi `DEMO_AUTO_VERIFY_EMAIL=false`), lỗi gửi xem log `Gửi email xác thực thất bại` |
| Đăng ký báo cần xác thực nhưng không có mail, đăng nhập lại được | SMTP gửi thất bại + `DEMO_AUTO_VERIFY_EMAIL=true` (non-prod) đã tự kích hoạt email | xem log `DEMO_AUTO_VERIFY_EMAIL=true — tự động kích hoạt...`; sửa SMTP để nhận mail thật; muốn chặn cứng luồng chờ xác thực thì đặt `false` rồi recreate `api` |
| Đăng nhập báo "Email chưa được xác thực" | user tạo trước khi bật verification mà migration backfill chưa chạy | chạy `bun run db:deploy` (migration `20261112010000_email_verified_backfill`); hoặc gửi lại mail xác thực từ trang đăng nhập |
| 429 liên tục khi test tay | rate limit Redis (khoá `rl:*`, fallback in-memory) theo IP/tài khoản | chờ hết cửa sổ, xoá khoá `rl:*` trong Redis (hoặc đặt `BYPASS_RATE_LIMIT=1` khi chạy test/load-test) |
| SSE không nhận cập nhật | `pubsub` chưa init hoặc kết nối DB lỗi | Sự kiện phòng/thông báo đi qua **PostgreSQL `LISTEN/NOTIFY`** (`src/lib/pubsub.ts`); kiểm tra log `pubsub.init()` và kết nối Postgres |
| `422 Idempotency-Key` | client gửi lại cùng key với payload khác | dùng key mới cho request khác nội dung |
| `409` khi POST có `Idempotency-Key` | request trước cùng key còn `pending` | đợi request đầu hoàn tất hoặc gửi key mới |

## 9. Vận hành DB

```bash
docker exec -it rendez-postgres psql -U rendez -d rendez
\dt                                  # danh sách bảng
select count(*) from places;
select count(*) from idempotency_keys where expires_at < now();   -- key hết hạn chờ dọn
```

- Backup: `docker exec rendez-postgres pg_dump -U rendez rendez > backup.sql`
- Khôi phục: `docker exec -i rendez-postgres psql -U rendez -d rendez < backup.sql`
- **Không** chạy `prisma migrate reset` trên DB không phải DB dev của mình.

## 10. Graceful shutdown

`SIGTERM`/`SIGINT` (`src/server.ts`) → `server.stop()` (ngừng nhận request) → `stopQueue()` (dừng croner) →
`pubsub.cleanup()` → `prisma.$disconnect()` → `closeRedis()` → thoát. Có force-exit sau 10s;
thời gian chờ tối đa do orchestrator quyết định (khuyến nghị 30s).

## 10b. Circuit breaker & vector nhúng

Bốn cầu dao `cockatiel` bảo vệ phần phụ thuộc ngoài: `encodeBreaker` (embeddings),
`mailerBreaker` (SMTP), `osmBreaker` & `cartoBreaker` (tile bản đồ). Trạng thái cầu dao ghi qua
metric/log nội bộ (không còn route `/admin/observability`).

> Khi quản trị thêm/sửa địa điểm trực tiếp ở `/admin/places`, vector ngữ nghĩa cho nhánh tìm kiếm
> dense **không** tự cập nhật: phải chạy tay `cd backend && bun run scripts/embed-places.ts`
> (hoặc gọi lại script sau khi sửa). Route `/admin/places` có xoá cache đọc; route duyệt
> `/admin/submissions` có enqueue embed nền nhưng không ghi `place_tags` và không xoá cache đọc ngay.

## 11. Runbook Benchmark Thực nghiệm (Search & Recommendation)

> Các baseline lịch sử trong `backend/data/eval/` (v7, v9) đóng băng trước khi corpus lên 1.729 địa điểm;
> `search-eval-v7` gồm 344 truy vấn với 357 định danh địa điểm, `rec-eval-baseline` gồm
> 279 tác nhân eval trên catalog 355 địa điểm. `backend/scripts/eval-search.ts` và
> `gen-yelp-queries.ts` đã được chuyển sang đối chiếu thẻ qua bảng nối `place_tags`/`tags` (thay
> cho cột `places.tags` đã bị xoá ở migration `20261121190000_normalize_tags_3nf_partial_indexes_locking`)
> và dùng chung biểu thức `HAYSTACK` của `src/lib/search/lexical.ts`, nên chạy lại được trên lược
> đồ 3NF; bộ chuẩn báo cáo hiện hành là `search-eval-v10` (344 truy vấn, 1.729 địa điểm); quy trình tạo bộ mới ở `EVAL-PROTOCOL.md`.

### 11.1 Benchmark Tìm kiếm (Search)

```bash
# 1. Benchmark trên tập nội bộ Đà Nẵng v7 (344 queries)
DATABASE_URL="postgresql://rendez:rendez_dev@localhost:5432/rendez" bun run backend/scripts/eval-search.ts --set 7

# 2. Benchmark trên tập Yelp Challenge (58 queries, container postgres-bench trên port 5434)
DATABASE_URL="postgresql://rendez:rendez@localhost:5434/rendez" bun run backend/scripts/eval-search.ts --file search-eval-yelp.json

# 3. Benchmark Zero-Shot trên BEIR SciFact (5,183 tài liệu y sinh)
bun run backend/scripts/eval-beir-scifact.ts

# 4. Benchmark Zero-Shot trên BEIR NFCorpus (3,633 tài liệu dinh dưỡng)
bun run backend/scripts/eval-beir-nfcorpus.ts
```

### 11.2 Benchmark Gợi ý (Recommendation)

```bash
# 1. Khởi tạo/Cập nhật dataset tương tác nội bộ Đà Nẵng (rec-eval-internal.json)
DATABASE_URL="postgresql://rendez:rendez_dev@localhost:5432/rendez" bun run backend/scripts/generate-internal-rec-dataset.ts

# 2. Đánh giá Leave-One-Out trên dataset nội bộ
DATABASE_URL="postgresql://rendez:rendez_dev@localhost:5432/rendez" bun run backend/scripts/eval-rec.ts

# 3. Đánh giá trên MovieLens 100k (GroupLens Research)
bun run backend/scripts/eval-movielens.ts

# 4. Đánh giá trên MovieLens 1M (1 triệu ratings, 3,533 phim)
bun run backend/scripts/eval-movielens1m.ts

# 5. Đánh giá trên Yelp RecSys Challenge (10,354 địa điểm, 1,709 users)
bun run backend/scripts/eval-yelp-rec.ts
```

### 11.3 Kiểm thử đơn vị DES & Cold-Start Gate
```bash
DATABASE_URL="postgresql://rendez:rendez_dev@localhost:5432/rendez" bun test backend/test/recommendations-des.test.ts
```
