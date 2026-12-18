# BACKLOG

Cập nhật 2026-12-17 sau đợt **đóng băng phạm vi** phục vụ báo cáo đồ án.

Phạm vi bảo vệ: **Rendez = tìm quán Đà Nẵng + chốt quán nhóm**, 2 trục AI: (1) tìm kiếm lai ghép tiếng Việt (FTS + `pg_trgm` + vector `bge-m3` 1024d + RRF), (2) gợi ý Hetero-Geo-LightGCN. Kịch bản demo chỉ gồm 5 tuyến: Khám phá/Tìm kiếm, Chi tiết/Đánh giá, Bản đồ, Phòng nhóm, Cộng đồng + Quản trị.

## 1. Trước báo cáo

- [x] **Đóng băng phạm vi & cắt dead code (2026-12-17)**:
  - Xoá: direct messages, daily picks, location anchors cá nhân, user block, collection collaborators, geocode endpoint, reranker cross-encoder, duplicate `haversineKm` (chuyển sang `@turf/distance`), `message-events`, k6 scripts gọi endpoint đã bỏ.
  - Migration `20261217090000_remove_dead_features` drop 5 bảng + enum `anchor_kind`, bỏ giá trị `direct-message` khỏi `notification_type`; `db:generate` chạy lại. Schema còn **38 model, 14 enum, 37 migration**.
  - Giữ nguyên: `AuditLog`, check-in dialog, collection likes, landmarks + `/me/location`, toàn bộ UI components, R2 + SMTP.
- [x] **Sửa đường chạy Docker/data/embedding**:
  - Thêm `backend/src/lib/data-dir.ts` (`DATA_DIR`, fallback source/project data); `self-trained.ts` đọc `models/hetero-lightgcn.json` và `media-storage.ts` ghi `uploads/` qua `DATA_DIR`.
  - `backend/Dockerfile`: đặt `DATA_DIR=/app/backend/data`, copy `hetero-lightgcn.json`, migrate chạy `seed.ts` rồi `embed-places.ts`; compose mount read-only `backend/data/models` vào api.
  - `compose.yaml`: migrate chờ `ml-service` healthy và truyền `EMBEDDING_SERVICE_URL=http://ml-service:8001`; `DEMO_AUTO_VERIFY_EMAIL` mặc định `false`; `ml-service` healthcheck start-period 120s.
  - `frontend/Dockerfile`: copy thêm `data/images` để `copy-cold-start-images.mjs` có ảnh thật khi build sạch.
- [ ] **Xác minh live R2 + SMTP thật cho demo**:
  - Biến môi trường R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL`) và SMTP (`SMTP_HOST/PORT/USER/PASSWORD`, `MAIL_FROM`) đã điền trong `backend/.env`; cần xác nhận bucket có CORS PUT cho origin frontend và `DEMO_AUTO_VERIFY_EMAIL=false`.
  - Chưa chạy kiểm thử live: đăng ký nhận mail xác thực, quên mật khẩu nhận mail đặt lại, upload ảnh bài viết/avatar lên R2 công khai.
- [x] **Đồng bộ tài liệu**: `README.md`, `docs/STACK.md`, `docs/BACKLOG.md`, `docs/DECISIONS.md`, `docs/CONVENTIONS.md`, `docs/backend/API.md`, `docs/backend/RUNBOOK.md`, `docs/HUONG-DAN-CHAY-VA-NGHIEM-THU.md`, `docs/RESEARCH-PROTOCOL.md`, `docs/EVAL-PROTOCOL.md`, `docs/bao-cao/BAO-CAO-DO-AN.md`; archive/xoá `docs/diagrams/*.html` cũ và ghi trạng thái tại `docs/diagrams/README.md`.
- [ ] **Chạy kiểm tra cuối & ghi số liệu thật vào báo cáo**: đã đạt `typecheck`, `lint`, `format:check`, `check:banned`, `lint:py`, `lint:sh`, `lint:yaml`, `lint:ci`, `test` frontend (51 tệp/233 ca), `test:api` (52 tệp/402 ca), schema (4 tệp/23 ca) và e2e mock (22 spec/51 ca). Còn lại: xác minh `docker compose up -d --build` trên volume sạch (seed + embed 1.729 quán) và thời gian embed.
- [ ] **Tổng duyệt demo 5 tuyến**: Khám phá/Tìm kiếm không dấu, Chi tiết/Đánh giá, Bản đồ, Phòng nhóm (SSE + chốt quán), Cộng đồng + Quản trị; chuẩn bị DB seed sạch trước giờ báo cáo.

## 2. Sau đồ án

- [ ] **F-034**: Thiệp mời chốt kèo & RSVP cho phòng nhóm.
- [ ] **Mật độ cụm trên `/map`**: giảm mật độ cụm ở zoom thành phố nếu pin dày (`useMapPlaces` đã tách khỏi hook `/discover`).
- [ ] **Vòng đời tài khoản nâng cao**: đổi email kèm xác thực lại, cho phép đăng ký lại email đã xoá tài khoản, xuất dữ liệu cá nhân, xác nhận xoá tài khoản bằng nhập handle.
- [ ] **Tách cookie khách theo phiên trình duyệt** và cảnh báo quản lý thành viên phòng phía server nếu mở rộng multi-tenant.
- [ ] **Tách `DATABASE_URL` test riêng & bỏ Prisma singleton** khỏi `scripts/test-all.sh`/Testcontainers.
- [ ] **TypedSQL**: chuyển ~29 câu SQL đặc thù Postgres còn lại nếu cần (pgvector, pg_trgm, `FOR UPDATE`, `generate_series`, dynamic spatial/cursor).
- [ ] **UI**: rà các thẻ HTML thuần còn lại, kiểm tra focus trap dialog Bình luận khi test thực tế.
- [ ] **Dependency & chất lượng**: 3 lỗ hổng dev (`picomatch`, `minimatch`, `glob`), 4 finding SonarCloud Won't Fix (migration lịch sử, mật khẩu dev trong compose, MD5 tiebreak `user-suggestions.ts`), dọn dependency dev.
- [ ] **Đo lại hiệu năng bằng k6** trên corpus 1.729 địa điểm và `compose.yaml` hiện hành; cập nhật p95/p99 vào báo cáo.
- [ ] **CI**: thêm job e2e backend thật khi dựng được Postgres service; sửa CI backend hiện đỏ do Bun segfault/thiếu `DATABASE_URL` trên GitHub runner.
- [ ] **Hạ tầng production**: staging/monitoring, lịch diễn tập restore backup DB, `caddy validate` trên máy có Caddy, tile bản đồ nhà cung cấp có SLA/key, Custom Domain cho R2 thay `r2.dev`.
- [ ] **Dữ liệu & nghiên cứu**: cập nhật tự động corpus/ảnh thật cho 165 quán còn thiếu (gồm 18 URL Google Street View 403), đánh giá xếp hạng trên người dùng thật.
