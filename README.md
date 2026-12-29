# Rendez

Mạng xã hội khám phá địa điểm tại Đà Nẵng: tìm quán theo ngữ nghĩa tiếng Việt (không dấu, tự nhiên), bản đồ cụm, gợi ý cá nhân hóa và phòng nhóm cộng tác chốt điểm hẹn theo thời gian thực.

Monorepo TypeScript dùng **Bun 1.3.14** (workspace catalog): React 19 + Vite 8 + Hono + Prisma 7/Kysely + PostgreSQL 17 (`pgvector`) + Redis 7 + FastAPI ML Service (`Xenova/bge-m3` ONNX quantized).

![Màn hình Khám phá địa điểm](docs/readme/hero.png)

## Tính năng chính

- **Khám phá & bản đồ cụm:** Duyệt **1.729 địa điểm** thuộc 7 hạng mục trên 12 phường/xã Đà Nẵng (địa giới 2025), hiển thị cụm điểm bằng Leaflet + `supercluster` kèm ranh giới phường/xã.
- **Tìm kiếm lai ghép (Hybrid Search):** Kết hợp khớp từ khóa/FTS, khớp tên (chính xác/tiền tố/mờ), suy luận cấu trúc truy vấn (`@rendez/schema`) và vector ngữ nghĩa `Xenova/bge-m3` (1024 chiều, `halfvec` + HNSW trên PostgreSQL `pgvector`), hợp nhất bằng RRF có trọng số.
- **Gợi ý cá nhân hóa & cold-start:** Kết hợp hồ sơ gu (`taste_prefs`), mô hình nhẹ **PR-STEM**, bộ nhớ đệm tương tác `affinity`, tín hiệu ngữ cảnh (khoảng cách, giờ mở cửa) và đa dạng hóa MMR.
- **Mạng xã hội & đánh giá:** Đăng bài kèm ảnh (upload ký HMAC-SHA256, xử lý `sharp`), bình luận, đánh giá 4 mức, bộ sưu tập lưu quán và đề xuất địa điểm mới từ cộng đồng.
- **Phòng nhóm chốt điểm hẹn (Rooms):** Tạo phòng, chia sẻ link mời, gợi ý quán cho nhóm (LAGA), bỏ phiếu xếp hạng loại trừ dần (IRV) và đồng bộ thời gian thực qua SSE (`LISTEN/NOTIFY`).
- **Cổng quản trị tách biệt:** 5 tab quản trị (Tổng quan, Báo cáo, Đề xuất quán, Địa điểm, Người dùng) tách riêng khỏi ứng dụng người dùng, có ghi nhận `audit_logs`.

| Tìm kiếm lai ghép | Bản đồ cụm | Phòng nhóm | Mạng xã hội |
| :---: | :---: | :---: | :---: |
| ![Tìm kiếm](docs/readme/search.png) | ![Bản đồ](docs/readme/map.png) | ![Phòng nhóm](docs/readme/rooms.png) | ![Mạng xã hội](docs/readme/social.png) |

## Thành phần & cấu trúc thư mục

| Đường dẫn | Vai trò | Công nghệ chính trong mã nguồn |
| --- | --- | --- |
| `frontend/` | SPA người dùng cuối & Cổng quản trị 5 tab | React 19, Vite 8, TypeScript, Tailwind CSS 4, React Router, TanStack Query/Table, Leaflet + `supercluster`, `react-hook-form`, `@fontsource/be-vietnam-pro`, PWA |
| `backend/` | API REST & tác vụ nền | Hono 4 trên Bun, Prisma 7 + Kysely, Better Auth 1.7, Zod 4, `pg` + `pgvector`, Redis (`unstorage`/`lru-cache`), `sharp`, `nodemailer`, `pino`, `cockatiel`, `croner` |
| `packages/schema/` | Schema Zod & helper dùng chung hai đầu | Zod, chuẩn hóa truy vấn tự nhiên (`natural-query`), giờ mở cửa, làm sạch tìm kiếm |
| `ml-service/` | Dịch vụ embedding & script huấn luyện/đánh giá | FastAPI, ONNX Runtime (CPU), `Xenova/bge-m3` (`onnx/model_quantized.onnx`), `transformers`, `numpy` |
| `data/` | Corpus địa điểm & ảnh nguồn | `places.json` (1.729 địa điểm), `cold-start-places.json`, `images/venues/` |
| `scripts/` | Kiểm tra cụm từ cấm, load test & tiện ích dữ liệu | TypeScript / shell scripts |
| `deploy/` | Triển khai production & tiện ích | `compose.prod.yml`, `Caddyfile`, `backup-db.sh`, `tailscale-serve.json` |
| `docs/bao-cao/` | Báo cáo đồ án & artifact đo lường | `BAO-CAO-DO-AN.md`, `RESEARCH-PROTOCOL.md`, `data/test-summary.md` |

### Backend API & tác vụ nền

- **Health check:** `GET /healthz`, `GET /readyz` (kiểm tra PostgreSQL), `GET /api/v1/healthz`.
- **15 router module** dưới `/api/v1` (`backend/src/routes/index.ts`): `auth`, `places`, `users`, `posts`, `notifications`, `reviews`, `collections`, `rooms`, `media`, `tiles`, `og`, `events`, `admin`, `location`, `submissions` (cùng Better Auth tại `/api/v1/auth/*`).
- **4 nhóm route quản trị** (`backend/src/routes/admin/`): `overview`, `reports`, `places`, `users`.
- **4 tác vụ nền `croner`** (múi giờ `Asia/Ho_Chi_Minh`, chống chạy trùng bằng PostgreSQL advisory lock trong `backend/src/lib/queue.ts`):
  - `place-detect` (`*/5 * * * *`): quét bài đăng để phát hiện đề xuất địa điểm.
  - `refresh-affinity` (`30 3 * * *`): làm mới cache độ thuộc người dùng–địa điểm.
  - `event-retention` (`0 4 * * *`): bảo trì phân vùng bảng sự kiện tương tác.
  - `auth-cleanup` (`15 4 * * *`): dọn session, verification và idempotency key hết hạn.
- **ML Service (`ml-service/app.py`):** Cung cấp `GET /health` và `POST /embed` trả về vector CLS chuẩn hóa L2 từ mô hình `Xenova/bge-m3` lượng tử hóa.

## Chạy thử

Cần Bun **1.3.14** (workspace catalog) và Docker.

```bash
bun install
cp backend/.env.example backend/.env   # đặt BETTER_AUTH_SECRET >= 32 ký tự
bun run db:up                          # Postgres 17 (pgvector) + Redis 7
bun run db:migrate                     # chạy migration
bun run db:seed                        # nạp corpus 1.729 địa điểm (idempotent)
bun run db:seed:demo                   # nạp thêm persona demo (SEED_RICH_DEMO=true)
cd backend && bun run scripts/embed-places.ts   # nạp vector bge-m3
bun run dev:api                        # API tại :8000, cần backend/.env
bun run dev                            # frontend tại :5173
```

Hoặc chạy full stack bằng Docker Compose (`postgres`, `redis`, `ml-service`, `migrate`, `api`, `web`):

```bash
docker compose up -d --build
```

> Lưu ý: dịch vụ `web` trong `compose.yaml` phục vụ HTTPS qua Nginx ở cổng `5173` (mount chứng chỉ từ `./deploy/certs`). Các profile tùy chọn: `funnel` (`tailscale`) và `bench` (`postgres-bench`).

Không cần database, chạy giao diện bằng mock in-memory:

```bash
cd frontend && bun run dev:mock
```

## Lệnh kiểm tra & build

| Lệnh                           | Việc                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `bun run check`                | typecheck, lint, format, banned-phrases, ruff, shellcheck, actionlint, yamllint |
| `bun run check:dead-code`      | phát hiện code/dependency không sử dụng (`knip`)                                |
| `bun run check:deps`           | vòng lặp dependency (`dependency-cruiser`)                                      |
| `bun run test`                 | unit/component frontend (Vitest)                                                |
| `bun run test:coverage`        | unit/component frontend + coverage (`v8`, gate CI)                              |
| `bun run test:api`             | tích hợp backend, mỗi tệp một Testcontainer PostgreSQL                          |
| `bun run e2e`                  | Playwright project `mock`                                                       |
| `bun run build:all`            | build production frontend và backend                                            |
| `docker compose up -d --build` | full stack: `postgres`, `redis`, `migrate`, `api`, `ml-service`, `web`          |

## Công cụ & phụ thuộc

- Phiên bản dùng chung (`zod`, `typescript`, `prettier`, `date-fns`, `es-toolkit`, `fast-check`, `@turf/*`, ...) khai báo một lần trong `catalog` của `package.json` gốc; workspace dùng `"catalog:"`.
- `unstorage` được ghim bản ổn định `1.17.6` (API `createStorage` + `fs-lite` tương thích) thay cho bản beta 2.0.
- `@axe-core/playwright` đã có sẵn trong `frontend` để viết smoke test accessibility trong `frontend/e2e` (hiện không gắn vào CI).
- E2E vẫn chạy Playwright bằng Node runner: `bunx --bun playwright test` với cấu hình hiện tại làm Vite webServer không khởi động kịp trong 60s.
- Coverage frontend chạy trong CI với ngưỡng tối thiểu lines 50 / statements 48 / functions 45 / branches 35.
- `bun audit` không còn advisory critical/high; còn 3 moderate: `minimatch` (2 GHSA: GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) và `glob` (GHSA-3g3m-2fjr-6pw4), đều là transitive của công cụ build/test; chưa override major để tránh rủi ro tương thích.
- Test backend vẫn chạy tuần tự từng tệp trong `scripts/test-all.sh` vì mỗi tệp tự dựng Testcontainer; `bun test --isolate` và `--parallel=2` đã chạy thử thành công nhưng chưa bật mặc định để tránh tăng RAM CI.
- Nâng major chờ: Prisma 8 (mới GA), Leaflet 2 (beta), TypeScript 7 (mới), fast-check 5.

## Quy mô hiện hành

- Corpus **1.729 địa điểm**, 7 hạng mục, 12 phường/xã Đà Nẵng (địa giới 2025); **1.564 địa điểm** có ảnh thật lưu cục bộ.
- Schema **38 model**, **14 enum**; **15 router module** + `/healthz`, `/readyz`, `/api/v1/healthz`.
- Bốn tầng kiểm thử: schema (`packages/schema`: 4 tệp, 23/23 ca), backend API (54 tệp, Testcontainers + `fast-check`), frontend Vitest (56 tệp, 246/246 ca), Playwright E2E (23 spec, 53/53 ca).

## Giới hạn

- Đồ án môn học PBL 6, chưa có người dùng thật ngoài nhóm; dữ liệu tương tác là seed/mô phỏng.
- Triển khai trên một máy chủ; E2E trong CI chỉ chạy project `mock`.
- 165/1.729 địa điểm chưa có ảnh thật, dùng placeholder theo hạng mục.
- Số liệu chi tiết, giao thức đánh giá và hạn chế: [báo cáo đồ án](docs/bao-cao/BAO-CAO-DO-AN.md), [giao thức đánh giá](docs/RESEARCH-PROTOCOL.md), [tóm tắt kiểm thử](docs/bao-cao/data/test-summary.md).

## Giấy phép

[MIT](LICENSE)
