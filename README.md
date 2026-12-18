# Rendez

Tìm quán ăn, cà phê ở Đà Nẵng — và cùng bạn bè chốt được chỗ gặp trong một màn hình.

Monorepo TypeScript: React 19 + Hono + Bun + PostgreSQL 17 (pgvector) + Redis 7.

![Màn hình Khám phá địa điểm](docs/readme/hero.png)

## Vì sao làm cái này

Google Maps trả lời được "quán này ở đâu". Nó không trả lời được ba câu người Đà Nẵng hỏi hằng ngày:

Gõ "quan com ga" không dấu phải ra quán cơm gà. "Chỗ nào yên tĩnh để làm việc" phải hiểu là yên tĩnh chứ không phải khớp chữ. Và câu khó nhất: năm người ở năm quận khác nhau, mỗi người một ràng buộc (một người không ăn cay, một người chỉ có xe máy, một người phải về trước 9 giờ) — gặp ở đâu?

Rendez làm ba việc đó trên một bộ dữ liệu 1.729 quán thật ở Đà Nẵng.

## Ba phần chính

### Tìm kiếm tiếng Việt không dấu, kết hợp ngữ nghĩa

Hai nhánh chạy song song: `pg_trgm`/FTS cho khớp từ mờ và `pgvector` với `halfvec(1024)` (`Xenova/bge-m3`, HNSW lượng tử nhị phân) cho khớp ngữ nghĩa, hợp nhất bằng Reciprocal Rank Fusion có trọng số. Truy vấn "quán nướng ngoài trời" vẫn tìm ra quán BBQ sân vườn dù không có chữ nào trùng.

![Màn hình tìm kiếm không dấu](docs/readme/search.png)

### Bản đồ cụm và gợi ý theo ngữ cảnh

Marker gom cụm theo mức zoom, đồng bộ với bộ lọc trên URL nên copy link là bạn của bạn thấy đúng khung hình đang xem. Mục "Gợi ý cho bạn" xếp hạng bằng mô hình HeteroLightGCN huấn luyện offline trên log tương tác, kết hợp cold-start cho người chưa có lịch sử.

![Màn hình bản đồ cụm](docs/readme/map.png)

### Phòng nhóm chốt điểm hẹn

Đây là phần tôi tâm đắc nhất. Mỗi thành viên ghim vị trí của mình và đặt tiêu chí riêng. Hệ thống tính khoảng cách từ từng quán ứng viên tới **tất cả** thành viên, xếp hạng theo mức đáp ứng tiêu chí, và cảnh báo khi hai tiêu chí mâu thuẫn nhau. Cập nhật thời gian thực qua SSE (`LISTEN/NOTIFY` của Postgres), không cần polling.

![Phòng nhóm với xếp hạng ứng viên](docs/readme/rooms.png)

Ngoài ra còn có bảng tin cộng đồng, đánh giá 4 mức (`must_try` / `good` / `ok` / `not_for_me`), và trang quản trị kiểm duyệt. Đăng ký/quên mật khẩu gửi mail thật qua SMTP, ảnh upload trực tiếp lên Cloudflare R2 bằng presigned URL hoặc lưu kho cục bộ (fallback mặc định khi chưa cấu hình R2).

![Bảng tin cộng đồng](docs/readme/social.png)

## Quy mô

| Hạng mục | Số liệu |
|---|---|
| Dữ liệu địa điểm | 1.729 quán (`data/places.json`), 7 hạng mục, 12 phường Đà Nẵng sau sáp nhập 01/07/2025; 1.564/1.729 có ảnh thật nội bộ (`90,5%`, 165 quán dùng placeholder, trong đó 18 ảnh Street View bị Google trả 403) |
| Database | PostgreSQL 17, 38 model, 14 enum, 37 migration |
| Backend | Hono 4 trên Bun, 15 router module + `/healthz` + better-auth, 52 file test |
| Frontend | React 19 + Vite, 51 file test (233 test), 22 spec Playwright (mock) |
| Dịch vụ nền | Redis 7 (rate-limit, cache), `croner` với advisory lock Postgres cho 4 job định kỳ, ML service Python lo embedding `bge-m3` và huấn luyện LightGCN; SMTP gửi mail thật, lưu ảnh Cloudflare R2 hoặc kho cục bộ |

Chi tiết stack và quyết định kiến trúc: [`docs/STACK.md`](docs/STACK.md) · [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Chạy thử

Cần Bun và Docker.

```bash
bun install
bun run db:up        # Postgres 17 + Redis 7
bun run db:migrate   # chạy 37 migration
bun run db:seed      # nạp 1.729 địa điểm (idempotent, chạy lại không nhân đôi)
cd backend && bun run scripts/embed-places.ts   # nạp vector bge-m3 (1.729 quán)
bun run dev:api      # API tại :8000, cần backend/.env
bun run dev          # frontend tại :5173, nối backend thật
```

Không muốn dựng database? Frontend chạy được hoàn toàn bằng mock in-memory:

```bash
cd frontend && bun run dev:mock
```

| Lệnh | Việc |
|---|---|
| `bun run typecheck` / `lint` / `format:check` | Kiểm tra toàn workspace |
| `bun run test` | Unit test frontend |
| `bun run test:api` | Test backend, mỗi file một Testcontainer riêng |
| `bun run e2e` | Playwright ở chế độ mock |
| `bun run build:all` | Build production cả frontend và backend |
| `docker compose up -d --build` | Dựng full stack: postgres, redis, migrate, api, web |

## Giới hạn

Đây là đồ án môn học PBL 6, không phải sản phẩm đang chạy.

- Chưa có người dùng thật ngoài nhóm làm. Mọi số liệu về hành vi là dữ liệu seed hoặc dữ liệu mô phỏng.
- Chưa deploy lên cloud production. `deploy/compose.prod.yml` và Caddy đã viết nhưng chỉ chạy trên máy local.
- Corpus 1.729 quán được thu thập và kiểm tra thủ công, chưa có quy trình cập nhật tự động. Quán đóng cửa sẽ nằm lại trong dữ liệu; 165/1.729 quán chưa có ảnh thật (gồm 18 URL Google Street View bị chặn 403) nên hiển thị placeholder theo hạng mục.
- Mô hình gợi ý huấn luyện trên tập tương tác nhỏ do nhóm tự sinh; chất lượng xếp hạng trên người dùng thật chưa được đo.
- CI hiện đỏ: bước test backend bị Bun segfault khi chạy tuần tự trên runner GitHub, và workflow thiếu biến `DATABASE_URL`. Test chạy đúng trên máy local.

## Cấu trúc

| Thư mục | Vai trò |
|---|---|
| `frontend/` | SPA React 19 + Vite + Tailwind 4 + shadcn |
| `backend/` | API Hono + Prisma 7 + Kysely + Better Auth + `croner` cho job định kỳ |
| `packages/schema/` | Zod schema dùng chung hai đầu |
| `ml-service/` | Python: embedding service, huấn luyện HeteroLightGCN |
| `deploy/` | Docker compose production, Caddy, script backup |
| `docs/` | Kiến trúc, API, runbook, báo cáo đồ án |

Tài liệu hay đọc trước: [`docs/backend/API.md`](docs/backend/API.md) · [`docs/backend/RUNBOOK.md`](docs/backend/RUNBOOK.md) · [`docs/bao-cao/BAO-CAO-DO-AN.md`](docs/bao-cao/BAO-CAO-DO-AN.md).

## Giấy phép

[MIT](LICENSE)
