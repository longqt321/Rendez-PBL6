# Rendez

Mạng xã hội khám phá địa điểm tại Đà Nẵng: tìm quán theo ngữ nghĩa tiếng Việt, bản đồ cụm, gợi ý cá nhân hóa và phòng nhóm chốt điểm hẹn.

Monorepo TypeScript: React 19 + Vite + Hono + Bun + PostgreSQL 17 (pgvector) + Redis 7 + Python ML service.

![Màn hình Khám phá địa điểm](docs/readme/hero.png)

## Thành phần

- `frontend/`: SPA React 19, giao diện người dùng và Cổng quản trị 5 tab.
- `backend/`: API Hono trên Bun, Prisma 7 + Kysely, Better Auth, 4 cron `croner` với advisory lock, SSE qua Postgres `LISTEN/NOTIFY`.
- `packages/schema/`: schema Zod dùng chung hai đầu.
- `ml-service/`: dịch vụ embedding `bge-m3` (FastAPI + ONNX) và script huấn luyện/đánh giá.
- `data/`: corpus địa điểm `places.json` và ảnh nguồn.
- `scripts/`: kiểm tra cụm từ cấm, load test và tiện ích dữ liệu.
- `deploy/`: compose production, Caddy, script backup.
- `docs/bao-cao/`: báo cáo đồ án và artifact đo lường.

## Chạy thử

Cần Bun 1.3.14 (workspace catalog) và Docker.

```bash
bun install
bun run db:up        # Postgres 17 + Redis 7
bun run db:migrate   # chạy migration
bun run db:seed      # nạp corpus 1.729 địa điểm (idempotent)
bun run db:seed:demo # nạp thêm persona demo (SEED_RICH_DEMO=true)
cd backend && bun run scripts/embed-places.ts   # nạp vector bge-m3
bun run dev:api      # API tại :8000, cần backend/.env (xem backend/.env.example)
bun run dev          # frontend tại :5173
```

Không cần database, chạy giao diện bằng mock in-memory:

```bash
cd frontend && bun run dev:mock
```

| Lệnh                           | Việc                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `bun run check`                | typecheck, lint, format, banned-phrases, ruff, shellcheck, actionlint, yamllint |
| `bun run check:dead-code`      | phát hiện code/dependency không sử dụng (knip)                                  |
| `bun run check:deps`           | vòng lặp dependency (dependency-cruiser)                                        |
| `bun run test`                 | unit/component frontend                                                         |
| `bun run test:coverage`        | unit/component frontend + coverage (v8, gate CI)                                |
| `bun run test:api`             | tích hợp backend, mỗi tệp một Testcontainer PostgreSQL                          |
| `bun run e2e`                  | Playwright project `mock`                                                       |
| `bun run build:all`            | build production frontend và backend                                            |
| `docker compose up -d --build` | full stack: postgres, redis, migrate, api, ml-service, web                      |

## Công cụ & phụ thuộc

- Phiên bản dùng chung (zod, typescript, prettier, date-fns, es-toolkit, fast-check, @turf/*, ...) khai báo một lần trong `catalog` của `package.json` gốc; workspace dùng `"catalog:"`.
- `unstorage` được ghim bản ổn định `1.17.6` (API `createStorage` + `fs-lite` tương thích) thay cho bản beta 2.0.
- `@axe-core/playwright` đã có sẵn trong `frontend` để viết smoke test accessibility trong `frontend/e2e` (hiện không gắn vào CI).
- E2E vẫn chạy Playwright bằng Node runner: `bunx --bun playwright test` với cấu hình hiện tại làm Vite webServer không khởi động kịp trong 60s.
- Coverage frontend chạy trong CI với ngưỡng tối thiểu lines 50 / statements 48 / functions 45 / branches 35.
- `bun audit` không còn advisory critical/high; còn 3 moderate: `minimatch` (2 GHSA: GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) và `glob` (GHSA-3g3m-2fjr-6pw4), đều là transitive của công cụ build/test; chưa override major để tránh rủi ro tương thích.
- Test backend vẫn chạy tuần tự từng tệp trong `scripts/test-all.sh` vì mỗi tệp tự dựng Testcontainer; `bun test --isolate` và `--parallel=2` đã chạy thử thành công nhưng chưa bật mặc định để tránh tăng RAM CI.
- Nâng major chờ: Prisma 8 (mới GA), Leaflet 2 (beta), TypeScript 7 (mới), fast-check 5.

## Quy mô hiện hành

- Corpus 1.729 địa điểm, 7 hạng mục, 12 phường Đà Nẵng (địa giới 2025); 1.564 địa điểm có ảnh thật lưu cục bộ.
- Schema 38 model, 14 enum; 15 router module + `/healthz`.
- Bốn tầng kiểm thử: schema, backend API (Testcontainers + fast-check), frontend Vitest, Playwright E2E.

## Giới hạn

- Đồ án môn học PBL 6, chưa có người dùng thật ngoài nhóm; dữ liệu tương tác là seed/mô phỏng.
- Triển khai trên một máy chủ; E2E trong CI chỉ chạy project `mock`.
- 165/1.729 địa điểm chưa có ảnh thật, dùng placeholder theo hạng mục.
- Số liệu chi tiết, giao thức đánh giá và hạn chế: [báo cáo đồ án](docs/bao-cao/BAO-CAO-DO-AN.md), [giao thức đánh giá](docs/RESEARCH-PROTOCOL.md), [tóm tắt kiểm thử](docs/bao-cao/data/test-summary.md).

## Giấy phép

[MIT](LICENSE)
