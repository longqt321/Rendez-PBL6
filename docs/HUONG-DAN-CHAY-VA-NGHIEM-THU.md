# Hướng dẫn chạy & nghiệm thu Rendez

> Tài liệu dành cho người muốn **chạy app thật** (máy dev hoặc VPS) rồi **kiểm tra
> từng chức năng** trên UI. Mọi lệnh dưới đây đã đối chiếu với `compose.yaml`,
> `deploy/compose.prod.yml`, `deploy/Caddyfile`, `docs/backend/RUNBOOK.md`,
> `docs/backend/SMTP-SETUP.md`, `docs/backend/R2-SETUP.md` và source code FE/BE.
>
> Yêu cầu: Docker + Docker Compose v2 (`docker compose version`), Bun 1.3.x
> (`bun --version`) khi cần build frontend ở máy chủ.

---

## 1. Chạy ở máy dev (nhanh nhất)

```bash
bun install                # cài dependency workspace (lần đầu)
docker compose up -d       # postgres + redis + migrate + API :8000 + web :5173
```

Thứ tự khởi động tự động: `postgres` + `redis` + `ml-service` (healthy) → `migrate` (chạy
migration, seed và embed-places một lần rồi thoát) → `api` (chờ migrate xong) → `web` (nginx
phục vụ frontend tĩnh và proxy `/api` vào API). Mở:

| URL | Là gì |
| --- | --- |
| https://localhost:5173 (HTTP tự chuyển sang HTTPS; chứng chỉ tự ký) | Web app (frontend) |
| https://hoangngan.tailc69000.ts.net | Demo HTTPS công khai qua Tailscale Funnel → proxy về localhost:5173 |
| http://localhost:8000/healthz | API health check → `{"status":"ok"}` |

> [!IMPORTANT]
> **Cấu hình demo hiện tại (2026-12-18):**
> - `backend/.env`: Gmail SMTP thật (`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, App Password); 5 biến `R2_*` đang **comment/tắt** nên ảnh upload lưu cục bộ tại `deploy/runtime/api-data/uploads` (volume `api_data` → `/app/backend/data/uploads`) và trả URL qua `APP_ORIGIN/api/v1/media/files/...`.
> - Root `.env` (gitignored) dùng cho compose interpolation: `DEMO_AUTO_VERIFY_EMAIL=true`, `APP_ORIGIN=https://hoangngan.tailc69000.ts.net`, `BETTER_AUTH_URL=https://hoangngan.tailc69000.ts.net`. `compose.yaml` đọc `backend/.env` qua `env_file` nhưng ghi đè 3 biến này bằng giá trị từ root `.env`/shell.
> - `web` đã build với `VITE_APP_ORIGIN` trỏ domain Funnel. Sau demo nên tắt Tailscale Funnel để app không mở công khai.
> - Đổi biến của API (`SMTP_*`, `DEMO_AUTO_VERIFY_EMAIL`, `R2_*`, `APP_ORIGIN`, `BETTER_AUTH_URL`) xong phải recreate `api`: `docker compose up -d --no-deps --force-recreate api`. Đổi `APP_ORIGIN` còn phải build lại `web`: `docker compose build web && docker compose up -d --no-deps web`.

Cấu trúc: container `web` là **frontend build tĩnh** (Vite + nginx), KHÔNG phải
dev server Vite. Vì vậy:

- **Sửa code frontend xong** phải build lại:

  ```bash
  cd frontend && bun run build
  docker compose build web && docker compose up -d web
  ```

- **Sửa code backend xong**:

  ```bash
  docker compose build api && docker compose up -d api
  ```

Xem log:

```bash
docker compose logs -f api     # log API realtime
docker compose logs -f web     # log nginx
docker compose ps              # trạng thái container
```

### Seed dữ liệu (DB trống)

Service `migrate` tự chạy `migrate deploy → seed → embed-places` mỗi lần `docker compose up -d`
(migration và seed đều idempotent, đã chạy xong service thoát với mã 0). Nếu cần chạy lại thủ công:

```bash
docker compose run --rm migrate bun run seed
docker compose run --rm migrate bun run scripts/embed-places.ts
```

Seed nạp **1.729 địa điểm** từ nguồn dữ liệu chuẩn duy nhất
`data/places.json` (kèm ảnh lưu nội bộ tại `data/images/venues/`, được frontend sao chép sang
`frontend/public/data/images/`). Frontend mock cũng đọc cùng file này; `data/cold-start-places.json`
chỉ là archive 487 quán cũ. Ở `SEED_MODE=dev`/`test` và mock, đúng 1 địa điểm
(`ram-cuon-cai-di-hoa-6152681085`) giữ chưa công bố nên API trả **1.728/1.729**; ở `SEED_MODE=prod`
cả 1.729/1.729 đều công bố. Trên `/map`, thanh trạng thái hiển thị tối đa `300/1728` do giới hạn
`MAP_MAX_PLACES = 300` theo khung nhìn hiện tại — zoom sát hơn sẽ nạp thêm trong vùng xem. Về mức
giá, **1.729/1.729 quán** đã có `priceLevel` (1–3); về ảnh thật, **1.564/1.729 quán (90,5%)** có ảnh
nội bộ (kèm biến thể WebP 400w/800w), 165 quán còn lại dùng placeholder theo hạng mục (gồm 18 ảnh
Google Street View bị trả 403).

```bash
docker exec rendez-postgres psql -U rendez -d rendez -c "select count(*) from places;"
```

> [!TIP]
> Muốn dev nhanh (hot-reload) thay vì build lại container: `docker compose up -d
> postgres` rồi `bun run dev:api` (API :8000) và `bun run dev` (Vite :5173) —
> xem `docs/backend/RUNBOOK.md` mục 2. Phần dưới tài liệu này giả định dùng
> đường compose ở trên.
>
> Nếu container `web` vẫn chạy (chiếm :5173), chạy dev server ở cổng khác:
> `bun run dev --port 5199 --strictPort`. Cần dev server (không phải bản build
> tĩnh) để thấy overlay Ctrl+Shift+D — xem mục 4.12.

---

## 2. Chạy production thật (VPS + domain)

### Bước 1 — Cài Docker trên VPS

Cài Docker Engine + Docker Compose v2 theo docs chính thức của Docker cho distro
của bạn (Ubuntu/Debian). Kiểm tra:

```bash
docker --version && docker compose version
```

### Bước 2 — Chuẩn bị biến môi trường

```bash
cd /srv/rendez                       # thư mục repo trên máy chủ
cp deploy/.env.example deploy/.env   # hoặc /srv/rendez/.env — nhất quán khi gọi compose
```

Điền đủ các biến (bảng chi tiết ở mục 5):

| Bắt buộc | Lưu ý |
| --- | --- |
| `POSTGRES_PASSWORD` | **Phải khác** mật khẩu dev `rendez_dev` |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 48` — tối thiểu 32 ký tự |
| `BETTER_AUTH_URL` | URL public https của app |
| `CORS_ORIGINS` | Origin FE, ví dụ `https://rendez.example.com` |
| `APP_ORIGIN` | **BẮT BUỘC, fail-fast nếu thiếu** — dùng cho canonical/OG/robots/sitemap và link xác thực email |

Tuỳ chọn (điền nếu muốn tính năng tương ứng hoạt động thật):

- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`,
  `R2_PUBLIC_BASE_URL` — upload ảnh. Thiếu R2 thì API tự dùng **kho cục bộ**
  `backend/data/uploads` (`MEDIA_LOCAL_FALLBACK` bật mặc định ngoài `NODE_ENV=test`), nên
  upload vẫn hoạt động; chỉ khi đặt `MEDIA_LOCAL_FALLBACK=false` **và** thiếu `R2_*` mới
  nhận `503`. URL upload/ảnh fallback cục bộ dùng `APP_ORIGIN` (đi qua proxy `/api` của
  frontend) nên không bị chặn mixed-content/CSP khi frontend chạy HTTPS.
  Hướng dẫn từng bước: `docs/backend/R2-SETUP.md`.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` — mail
  xác thực email + quên mật khẩu (thiếu → dev vẫn log link nếu
  `DEMO_AUTO_VERIFY_EMAIL=false`, **production thì mail không gửi được và không log link**).
  Production luôn tắt tự động kích hoạt email (`DEMO_AUTO_VERIFY_EMAIL` bị bỏ qua khi
  `NODE_ENV=production`). Chưa có domain: dùng Gmail SMTP + App
  Password (gửi được tới người khác, không cần DNS). Có domain: Resend. Hướng dẫn:
  `docs/backend/SMTP-SETUP.md`.

### Bước 3 — Build frontend với APP_ORIGIN

`deploy/compose.prod.yml` đã truyền `APP_ORIGIN` vào build arg `VITE_APP_ORIGIN`
của `frontend/Dockerfile` — chỉ cần build qua compose:

```bash
bun install --frozen-lockfile
docker compose -f compose.yaml -f deploy/compose.prod.yml build
```

> [!IMPORTANT]
> `APP_ORIGIN` được nạp lúc **build** frontend (canonical/OG/robots/sitemap nằm
> trong bundle tĩnh) và lúc **chạy** API. Sửa `APP_ORIGIN` xong phải build lại
> (`... build` rồi `up -d`) chứ không chỉ restart.

### Bước 4 — Chạy

```bash
docker compose --env-file /srv/rendez/.env \
  -f compose.yaml -f deploy/compose.prod.yml up -d
```

Lưu ý cấu trúc prod (đọc `deploy/compose.prod.yml`):

- Postgres **không mở cổng** ra ngoài; API cũng không — **Caddy là cổng duy nhất**
  (80/443, TLS tự động qua Let's Encrypt).
- Service `web` (nginx dev) **tự tắt** ở prod (`entrypoint: ["true"]`) — Caddy
  phục vụ frontend tĩnh từ mount `./frontend/dist:/srv/web:ro`. Thư mục
  `frontend/dist` được sinh khi build ở bước 3.
- Volumes dữ liệu: `/var/lib/rendez/pgdata` (Postgres), backup ở
  `/var/backups/rendez` (cron `deploy/backup-db.sh`, xem `deploy/README.md`).

### Bước 5 — DNS và TLS

1. Trỏ bản ghi **A** của domain (ví dụ `rendez.example.com`) về IP VPS.
2. Sửa `deploy/Caddyfile`: thay `rendez.example.com` bằng domain thật.
3. Caddy tự xin chứng chỉ Let's Encrypt khi nhận request đầu. Kiểm tra:

```bash
curl https://<domain>/healthz          # {"status":"ok"}
curl -I https://<domain>/api/v1/places # có ETag + Cache-Control
```

> [!WARNING]
> Chạy local không xin được chứng chỉ Let's Encrypt (cần domain công khai).
> Cấu hình prod này **chưa được chạy trên máy chủ thật** — chỉ đã kiểm cú pháp
> và luồng logic (xem `deploy/README.md`).

### Bước 6 — Kiểm tra an toàn sau khi chạy

```bash
docker compose --env-file /srv/rendez/.env -f compose.yaml -f deploy/compose.prod.yml logs api \
  | grep "DEV ONLY"    # phải KHÔNG có kết quả ở production
```

---

## 3. Tài khoản & dữ liệu đầu

### Tạo tài khoản qua UI

1. Mở app → **Đăng ký** (`/register`) → nhập tên, email, mật khẩu.
2. Từ 2026-11-12, **bắt buộc xác thực email**: đăng ký thành công **không tạo
   phiên**, cần bấm link trong email trước khi đăng nhập.
3. **Demo dùng Gmail SMTP thật + fallback tự kích hoạt (non-prod)**:
   - `backend/.env` điền `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`,
     `SMTP_PASSWORD` (App Password 16 ký tự), `MAIL_FROM`.
   - Root `.env` đặt `DEMO_AUTO_VERIFY_EMAIL=true`. Khi SMTP gửi **thành công**, mail thật vẫn
     được gửi và tài khoản **phải bấm link** trong hộp thư mới đăng nhập được (log có
     `Đã gửi email xác thực`). Chỉ khi SMTP gửi thất bại hoặc chưa cấu hình (và
     `NODE_ENV != production`) backend mới tự đánh dấu `emailVerified=true` để không chặn demo.
     Khi đó response `/register` vẫn có thể báo `requiresVerification: true` — chỉ cần đăng nhập
     lại là vào app.
   - Muốn kiểm thử chặt luồng chờ xác thực (không fallback): đặt
     `DEMO_AUTO_VERIFY_EMAIL=false` rồi recreate `api`.
4. **Fallback khi chưa có SMTP**: nếu `DEMO_AUTO_VERIFY_EMAIL=false`, dev in link vào log
   (`docker compose logs api | grep "link xác thực"`); production không log link/token.
5. Đăng nhập tại `/login`. Quên mật khẩu tại `/forgot-password` → nhận mail đặt lại
   mật khẩu thật từ Gmail SMTP → đặt mật khẩu mới → đăng nhập lại.
6. Upload ảnh: demo local không bật R2 → API trả URL upload nội bộ có chữ ký; file lưu tại
   `deploy/runtime/api-data/uploads` (container `/app/backend/data/uploads`) và hiển thị qua
   `${APP_ORIGIN}/api/v1/media/files/...`. Nếu điền đủ 5 biến `R2_*` (và bucket có CORS PUT),
   ảnh đi thẳng lên Cloudflare R2 qua presigned PUT như tài liệu `docs/backend/R2-SETUP.md`.

### Dữ liệu đầu

- Seed nạp **1.729 địa điểm** từ nguồn chuẩn duy nhất (`data/places.json`);
  frontend mock dùng cùng dataset. API công khai trả **1.728** ở `SEED_MODE=dev`/mock (1 quán giữ
  chưa duyệt) và **1.729** ở `SEED_MODE=prod`; **1.729/1.729 quán** có `priceLevel` 1–3 và
  **1.564/1.729 quán (90,5%)** có ảnh nội bộ (165 quán dùng placeholder).
  Đánh giá/bài đăng/bộ sưu tập để rỗng ở `prod` — nội dung mẫu chỉ tạo ở `dev` qua `seed-rich-demo.ts`.
- Job nền dùng `croner` + `pg_try_advisory_lock` (1 tiến trình): `place-detect` mỗi 5 phút,
  `refresh-affinity` 03:30, `event-retention` 04:00, `auth-cleanup` 04:15 — giờ VN;
  `place-detect` tự đề xuất địa điểm cho bài chưa gắn — không cần thao tác gì.

---

## 4. CHECKLIST NGHIỆM THU

> Mở https://localhost:5173 (dev, chấp nhận chứng chỉ tự ký) hoặc `https://<domain>` (prod). Đánh ✔ khi
> kết quả khớp "Kết quả mong đợi".

### 4.1 Tài khoản

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 1 | Đăng ký | `/register` → điền tên/email/mật khẩu → gửi | Thông báo "hãy xác thực email"; **chưa** được đăng nhập (trừ khi SMTP lỗi và `DEMO_AUTO_VERIFY_EMAIL=true`: tài khoản được tự kích hoạt, đăng nhập lại để vào) |
| 2 | Xác thực email | Mở link trong hộp thư thật của email đăng ký → bấm xác thực | Về `/verify-email`, hiện trạng thái xác thực thành công; nếu SMTP lỗi + fallback bật thì bỏ qua bước này và đăng nhập lại |
| 3 | Đăng nhập | `/login` → email + mật khẩu | Vào app; avatar hiện trên topbar |
| 4 | Đăng nhập khi chưa xác thực | Đăng nhập bằng email chưa bấm link (khi SMTP đã gửi thành công) | Báo lỗi "Email chưa được xác thực" |
| 5 | Quên mật khẩu | `/forgot-password` → nhập email → mở link trong mail đặt lại → đặt mật khẩu mới | Đặt được mật khẩu mới; đăng nhập bằng mật khẩu mới thành công |

### 4.2 Khám phá (`/discover`)

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 6 | Tìm kiếm | Gõ vào ô search trên topbar → Enter | Về `/search` có kết quả |
| 7 | Lọc loại hình | Bấm chip loại (cà phê, ăn uống…) trên toolbar | Danh sách lọc đúng loại; badge số lượng thay đổi |
| 8 | Lọc quận | Bấm "Quận" trên toolbar → chọn quận | Chỉ còn quán thuộc quận đó |
| 9 | Lọc mức giá | Bấm "Mức giá" → chọn ₫ / ₫₫ / ₫₫₫ | Lọc theo mức giá **tối đa** (`priceMax` 1–3). Sau seed sạch, **1.729/1.729 quán có `priceLevel`** (1–3) nên chọn bất kỳ mức nào cũng trả đúng nhóm quán phù hợp |
| 10 | Sắp xếp | Menu "Sắp xếp" → lần lượt **Mới nhất / Đánh giá cao / Gần tôi** | Mới nhất: thứ tự mặc định. Đánh giá cao: quán có review lên trước (quán 0 review xuống cuối). Gần tôi: xin quyền vị trí rồi sắp theo khoảng cách |
| 11 | Dải "Gợi ý cho bạn" | Mở `/discover` khi chưa tìm kiếm/lọc | Tối đa 6 card từ `GET /places/recommended`; dải tự ẩn khi có search hoặc bộ lọc |
| 12 | Bộ lọc chia sẻ giữa Lưới/Bản đồ | Đặt filter rồi bấm nút **Bản đồ** | `/map` giữ nguyên filter trên URL |

### 4.3 Bản đồ (`/map`)

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 13 | Pin theo khung nhìn | Kéo/zoom bản đồ Đà Nẵng | Pin chỉ hiện theo vùng đang xem (cluster khi zoom xa) |
| 14 | Popup | Bấm một pin | Popup hiện tên, ảnh, tỷ lệ hài lòng và số đánh giá của quán |
| 15 | Vào trang quán | Bấm nút trong popup | Điều hướng tới `/discover/:id` |

### 4.4 Trang quán (`/discover/:id`)

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 16 | Thông tin quán | Mở một quán từ `/discover` | Ảnh, tên, địa chỉ, tỷ lệ hài lòng + số đánh giá, mức giá, giờ mở cửa |
| 17 | Viết đánh giá | Tab "Đánh giá" → "Viết đánh giá" → chọn 1 trong **4 mức** (Phải thử / Rất ngon / Ổn / Cần cải thiện) + món nên thử + nội dung → gửi | Đánh giá hiện; phân bổ 4 mức và tỷ lệ tích cực của quán cập nhật; sửa lại được đánh giá của mình |
| 18 | Lưu bộ sưu tập | Bấm "Lưu vào bộ sưu tập" → chọn/tạo bộ sưu tập | Toast thành công; quán xuất hiện trong `/saved` tab "Bộ sưu tập" |
| 19 | Báo cáo | Bấm "Báo cáo" → chọn 1 trong 6 lý do (đóng cửa, sai địa chỉ, trùng lặp, thực đơn cũ, sai ảnh, khác) → gửi | Toast thành công |
| 20 | Check-in | Bấm "Đăng bài check-in tại đây" | Mở form đăng bài với địa điểm đã gắn sẵn |

### 4.5 Cộng đồng (`/social`)

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 21 | Đăng bài không ảnh | `/social` → ô soạn `"Viết bài..."` → gõ nội dung → Đăng | Bài xuất hiện trong feed; tab "Của tôi" thấy bài |
| 22 | Đăng bài kèm ảnh | Bấm nút ảnh trong ô soạn → chọn file → Đăng | Ảnh hiện trên bài. Demo local không cấu hình R2: API tự dùng kho cục bộ `DATA_DIR/uploads` (`MEDIA_LOCAL_FALLBACK`, container lưu tại `deploy/runtime/api-data/uploads`) và trả URL qua `/api/v1/media/files/...`. Chỉ báo "Tính năng ảnh chưa được cấu hình" khi tắt fallback và thiếu R2 |
| 23 | Gắn địa điểm | Trong ô soạn → gõ tên quán → chọn gợi ý → Đăng | Bài hiện chip địa điểm; bấm vào mở `/discover/:id`. Sau vài phút job nền có thể gửi thông báo đề xuất địa điểm nếu bài chưa gắn |
| 24 | Like / bình luận / lưu | Trên một bài: bấm tim, viết bình luận, bấm "Lưu bài" | Số tim +1 (bấm lại để bỏ), bình luận hiện trong thread, bài vào `/saved` tab "Đã lưu" |
| 25 | Chia sẻ + OG preview | Bấm "Chia sẻ" trên bài → copy link `/post/:id` → dán vào [Sharing Debugger của Facebook](https://developers.facebook.com/tools/debug/) | Debugger hiện tiêu đề/mô tả/ảnh OG của bài. Cần domain public https; **chưa chạy thử** với domain công khai thật |
| 26 | Feed theo tab | Chuyển tab Tất cả / Chưa gắn địa điểm / Đang theo dõi / Của tôi | Mỗi tab lọc đúng; tab "Đang theo dõi" chỉ hiện khi đã đăng nhập |

### 4.6 Theo dõi người dùng

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 27 | Tìm người | `/search?q=<tên>` → tab **Người** | Danh sách user khớp (tìm không dấu được) + khối "Gợi ý theo dõi" |
| 28 | Theo dõi | Bấm "Theo dõi" trên kết quả hoặc khối gợi ý | Nút đổi thành "Đang theo dõi"; bấm lại để bỏ |
| 29 | Hồ sơ người khác | Mở `/u/:handle` | Ảnh bìa, avatar, tên/bio, stats (người theo dõi / đang theo dõi), tabs Bài đăng / Đã ghim / Đã lưu / Bộ sưu tập, nút "Theo dõi" |

### 4.7 Bộ sưu tập

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 30 | Tạo bộ sưu tập | `/saved` → tab "Bộ sưu tập" → tạo mới (hoặc qua "Lưu vào bộ sưu tập" ở trang quán) | Bộ sưu tập hiện trong lưới |
| 31 | Thêm/xoá địa điểm | Mở `/collections/:id` → thêm quán từ trang quán, xoá khỏi bộ sưu tập | Danh sách cập nhật đúng |
| 32 | Sửa bộ sưu tập | Bấm sửa trên bộ sưu tập của mình → đổi tên/mô tả | Lưu thành công |
| 33 | Xem công khai | Mở link bộ sưu tập ở tab ẩn danh (chưa đăng nhập) | Bộ sưu tập công khai xem được khi chưa đăng nhập |

### 4.8 Phòng lọc nhóm

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 34 | Tạo phòng | `/discover` → "Đi cùng nhóm" → tab "Tạo phòng mới" → nhập tên → Tạo | Vào `/rooms/:code`; banner phòng hiện trên toolbar. Bộ lọc cá nhân trên `/discover` vẫn hoạt động độc lập, không bị ẩn |
| 35 | Mời qua mã | Copy mã phòng → máy/tab khác (có thể để guest, không cần đăng nhập) → "Đi cùng nhóm" → tab tham gia → nhập mã | Cả hai cùng thấy phòng; danh sách thành viên cập nhật |
| 36 | Ghim vị trí | Trong phòng → chọn GPS, địa danh thành phố hoặc chấm trên bản đồ nhóm | Avatar của bạn hiện đúng toạ độ trên bản đồ; mọi thành viên thấy ngay qua SSE |
| 37 | Đề xuất ứng viên | Trong phòng → thêm quán ứng viên | Quán vào danh sách ứng viên, kèm khoảng cách tới từng thành viên và mức đáp ứng tiêu chí |
| 38 | Đề xuất include/exclude | Form "Đề xuất của bạn" → chọn include hoặc exclude → chọn loại/quận/mức giá/từ khoá → gửi | Đề xuất hiện trong "Đề xuất của cả nhóm" kèm tên người đề xuất và cảnh báo mâu thuẫn nếu có |
| 39 | Áp dụng đề xuất | Bấm "Áp dụng" trên một đề xuất (ai cũng bấm được) | Bảng xếp hạng ứng viên của cả nhóm thay đổi theo đề xuất (CAS theo phiên bản phòng) |
| 40 | Ba chế độ bỏ phiếu | Chủ phòng mở bỏ phiếu → chọn **quẹt ghép cặp**, **xếp hạng loại trừ dần (IRV)** hoặc **quay ngẫu nhiên** | Trạng thái phòng chuyển sang `voting`; phiếu được ghi trong transaction khoá hàng; chốt xong chuyển `locked` và hiện quán thắng |
| 41 | Realtime SSE | Mở phòng ở 2 tab; tab A gửi đề xuất | Tab B thấy đề xuất mới **ngay** không cần refresh (SSE `/api/v1/rooms/:code/events`, phát qua Postgres `LISTEN/NOTIFY`) |
| 42 | Rời phòng | Bấm rời phòng trên banner | Quay về `/discover` với bộ lọc cá nhân bình thường |

### 4.9 Thông báo

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 43 | Chuông + badge | Đang đăng nhập ở tab A; tab B (user khác) like/bình luận bài hoặc follow | Badge số chưa đọc trên mục "Thông báo" tăng **ngay** (SSE realtime) |
| 44 | Danh sách thông báo | Mở `/notification` | Đủ 6 loại thông báo (`place-suggestion`, `like`, `comment`, `follow`, `system`, `room-event`) hiện đúng, bấm vào điều hướng tới đối tượng |
| 45 | Đánh dấu đã đọc | Bấm thông báo / đánh dấu tất cả đã đọc | Badge giảm về 0 |

### 4.10 Hồ sơ & cài đặt

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 46 | Sửa hồ sơ | `/settings` → đổi "Tên hiển thị", "Giới thiệu", "Địa điểm" → "Lưu thay đổi" | Lưu thành công; tên mới hiện trên topbar và `/profile` |
| 47 | Ảnh đại diện / ảnh bìa | `/settings` → chọn ảnh mới | Ảnh **upload ngay khi chọn** (không cần bấm Lưu). Demo local lưu kho cục bộ (`MEDIA_LOCAL_FALLBACK`) và hiển thị qua `${APP_ORIGIN}/api/v1/media/files/...` |
| 48 | Riêng tư | Bật "Hồ sơ riêng tư" | Lưu thành công. Lưu ý: hiện **chỉ chủ tài khoản** xem được nội dung riêng tư (kể cả người theo dõi cũng bị chặn) — khác với câu mô tả trong trang Cài đặt |
| 49 | Xoá tài khoản | `/settings` → "Xoá tài khoản" → xác nhận | Xoá và đăng xuất (cẩn thận — không hoàn tác) |

### 4.11 Phiên & đa tab

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 50 | Đăng xuất | Menu avatar → "Đăng xuất" | Về trang chủ trạng thái khách; cache xoá sạch |
| 51 | Đồng bộ đa tab khi đăng xuất | Mở app ở 2 tab → đăng xuất ở tab A | Tab B hiện toast "Bạn đã đăng xuất ở tab khác" rồi **tự** điều hướng về `/login` (BroadcastChannel `rendez-session`) — không cần refresh tay |

> [!NOTE]
> Chỉ sự kiện **đăng xuất** được phát đa tab. Đăng nhập ở tab A không tự đăng
> nhập tab B — tab B phải thao tác rồi mới thấy phiên mới (phép dò `GET /me`).

### 4.12 Demo bảo vệ — search thông minh, overlay dev, card mới

> Mục này bổ sung cho đợt demo bảo vệ (commit `25558ee`, `b81a62e`, `e6153fd`).
> Các bước đã đối chiếu với source: `backend/src/routes/places.ts`,
> `backend/src/lib/search-synonyms.ts`,
> `frontend/src/components/dev/api-debug-overlay.tsx`,
> `frontend/src/features/places/components/place-card.tsx`,
> `frontend/src/features/places/lib/danang-districts.ts`.

#### A. Tìm kiếm thông minh

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 52 | Tìm không dấu | `/search?q=caphe trung` (hoặc gõ vào ô search) | Ra quán **"Cà phê Trung"** — chuẩn hoá bỏ dấu/dấu câu chạy cả FE lẫn SQL (`immutable_search_normalize`) |
| 53 | Sai chính tả → "Ý bạn là" | Gõ `caphe trungg` (thừa chữ g) | Trên `/search` hiện dòng **"Ý bạn là Trình cà phê?"** — tên gợi ý là nút bấm được, bấm → tìm lại bằng đúng tên |
| 54 | Từ đồng nghĩa | Gõ `quan ngon` | Kết quả gồm cả nhóm `quan-an` / `nha hang` / `quan-nhau` (map đồng nghĩa server-side, xem `search-synonyms.ts`) |

#### B. Overlay dev (Ctrl+Shift+D) — "ẩn với user thường"

Overlay chỉ tồn tại ở bản dev: `import.meta.env.PROD` → component trả `null`
ngay từ ngoài, nhánh dev bị tree-shake khỏi bundle production.

1. Chạy dev server (tránh đụng cổng 5173 của container `web`):

   ```bash
   bun run dev --port 5199 --strictPort   # Vite :5199, API vẫn :8000 qua proxy
   ```

   (Đây là cùng lệnh Playwright dùng cho e2e — xem `frontend/playwright.config.ts`.)

2. Mở http://localhost:5199 → bấm **Ctrl+Shift+D** → góc phải dưới hiện overlay
   mono kiểu:

   ```
   GET /api/v1/places · 17ms · cache: MISS · 1.728 kết quả
   ```

   Số liệu đọc thẳng từ `meta` server trả (`tookMs`, `cacheHit`, `totalResults`,
   `didYouMean` khi có) — không tự đo lại ở client.

3. **Điểm demo then chốt**: mở bản build PROD (docker `web` :5173) → Ctrl+Shift+D
   **không hiện gì** — overlay không nằm trong bundle production.

> [!NOTE]
> Danh sách `/places` hiện chưa có cache ứng dụng nên `cacheHit` luôn `false`
> (overlay luôn ghi `MISS` cho endpoint này — đúng, không phải lỗi). Cache ứng
> dụng thật nằm ở `GET /places/suggestions` — xem demo cold/warm ở mục D.

#### C. Cold vs warm cache (60 giây)

Cache ứng viên gợi ý có TTL **60 giây** (`suggestions.ts`), nên demo phải làm
trong vòng một phút:

```bash
# Lần 1 — cold: cacheHit false
curl -s "http://localhost:8000/api/v1/places/suggestions?q=hôm nay ăn gì" | jq .meta
# → { "tookMs": …, "cacheHit": false, "totalResults": … }

# Lần 2 ngay sau đó — warm: cacheHit true, tookMs thấp hơn hẳn
curl -s "http://localhost:8000/api/v1/places/suggestions?q=hôm nay ăn gì" | jq .meta
# → { "tookMs": …, "cacheHit": true, … }
```

#### E. Card địa điểm mới

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 55 | Dải gợi ý ẩn khi tìm/lọc | Gõ vào ô search hoặc chọn bộ lọc trên `/discover` | Dải "Gợi ý cho bạn" ẩn để nhường chỗ danh sách kết quả |
| 56 | Badge "Mới" | Tìm quán được duyệt trong 14 ngày gần nhất | Badge "Mới" trên card — tính theo `publishedAt`, không phải `createdAt` |
| 57 | Vibe tags | Nhìn phần thẻ trên card | Tối đa 3 tag hiện, thẻ dư gộp thành "+N" |
| 58 | Trạng thái mở cửa | So sánh card quán đang mở và quán đã đóng | Badge xanh "Đang mở cửa" / xám "Đã đóng cửa" theo giờ mở cửa |
| 59 | Nhãn khi 0 đánh giá | Nhìn card quán chưa có đánh giá | Card hiện nhãn **"Chưa có đánh giá"** (`place-card.tsx:307`) thay vì tỷ lệ hài lòng |
| 60 | Đếm kết quả từ server | Chạy tìm kiếm trống trên `/discover` (khi overlay dev bật) | Overlay ghi **1.728 kết quả** ở `SEED_MODE=dev`/mock (`1.729` ở `SEED_MODE=prod`) — số đọc từ `meta.totalResults`, không phải đếm client |

#### F. Bộ lọc địa bàn chuẩn 12 nhãn (Đà Nẵng 2025)

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 61 | 12 nhãn địa bàn | `/discover` → "Quận" | Đúng 12 nhãn theo `DANANG_DISTRICTS_CANONICAL`: **Hải Châu, Hòa Cường, Thanh Khê, An Khê, An Hải, Sơn Trà, Ngũ Hành Sơn, Hòa Khánh, Liên Chiểu, Hải Vân, Cẩm Lệ, Hòa Xuân** |

> [!NOTE]
> Tên địa bàn theo bộ đơn vị hành chính Đà Nẵng 2025 (phường thay cho quận cũ); cột DB vẫn tên `district`. Dữ liệu được kiểm định bằng `@turf/boolean-point-in-polygon` với đa giác địa bàn trong `clean-and-validate-corpus.ts`.

#### G. Ảnh quán và thư viện ảnh

- Corpus có **1.564/1.729 địa điểm (90,5%)** đã có ảnh thật, kèm biến thể WebP `400w`/`800w` sinh sẵn (`srcset` responsive); 165 quán dùng placeholder.
- Quán chưa có ảnh dùng `place-placeholder` theo hạng mục — hiển thị bình thường, không phải lỗi.
- Tab thư viện ảnh trên trang chi tiết đọc `GET /places/:id/media` với 3 loại: `venue` (không gian/mặt tiền), `dish_real` (ảnh món thực tế), `menu_price` (bảng giá/thực đơn). Thành viên đóng góp thêm ảnh qua `POST /places/:id/images` (có `Idempotency-Key`).

### 4.13 Cổng quản trị (`/admin`)

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 62 | Cô lập vai trò | Đăng nhập tài khoản thường → mở `/admin` | Bị từ chối truy cập; tài khoản `admin`/`moderator` vào được |
| 63 | Tổng quan | `/admin` tab Tổng quan | Thẻ đếm địa điểm/bài/người dùng, hàng chờ duyệt, biểu đồ xu hướng 14 ngày và cờ môi trường |
| 64 | Duyệt đề xuất quán | Tab Đề xuất quán → Phê duyệt một đề xuất | Sinh bản ghi `places` công khai, hiện trên `/discover` |
| 65 | Xử lý báo cáo | Tab Báo cáo → chọn Đã xử lý hoặc Bỏ qua | Trạng thái báo cáo đổi theo quyết định kiểm duyệt |
| 66 | Quản lý địa điểm / người dùng | Tab Địa điểm, tab Người dùng | Sửa được thông tin địa điểm; đổi vai trò hoặc khoá tài khoản |

### 4.14 Đề xuất địa điểm cộng đồng

| # | Chức năng | Bước thao tác | Kết quả mong đợi |
|---|---|---|---|
| 67 | Gửi đề xuất | Cuối trang `/discover` → "Đề xuất địa điểm mới" → điền tên/địa chỉ/địa bàn/loại hình/toạ độ/giờ mở | Toast thành công; đề xuất vào hàng chờ duyệt (`POST /places/submissions`) |
| 68 | Lịch sử đề xuất (API) | Gọi `GET /api/v1/me/submissions` khi đã đăng nhập | Trả danh sách đề xuất của mình với trạng thái `pending` / `reviewed` / `dismissed`. Giao diện hiện chưa có tab lịch sử riêng trong `/saved`; admin vẫn thấy đề xuất ở tab "Đề xuất quán" |

---

## 5. Bảng biến môi trường tổng hợp

Nguồn: `backend/.env.example`, `deploy/.env.example`, `deploy/compose.prod.yml`,
`docs/backend/RUNBOOK.md` mục 3.

| Biến | Bắt buộc? | Ý nghĩa | Ví dụ |
|---|---|---|---|
| `DATABASE_URL` | ✔ | Postgres; compose tự dựng từ `POSTGRES_*` | `postgresql://rendez:pass@postgres:5432/rendez` |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | ✔ (prod) | Thông số Postgres; compose ghép thành `DATABASE_URL` | `rendez` / mật khẩu mạnh / `rendez` |
| `NODE_ENV` | ✔ (prod) | `production` → env.ts **từ chối** secret dev | `production` |
| `PORT` | — | Cổng API (compose cố định 8000) | `8000` |
| `BETTER_AUTH_SECRET` | ✔ (prod) | Secret ký session, ≥ 32 ký tự | `openssl rand -base64 48` |
| `BETTER_AUTH_URL` | ✔ (prod) | URL public của API — better-auth dựng link reset | `https://rendez.example.com` |
| `CORS_ORIGINS` | ✔ (prod) | CSV origin FE được gọi API | `https://rendez.example.com` |
| `APP_ORIGIN` | ✔ (prod) | Origin FE công khai — link xác thực email, `og:url`/canonical, tuyệt đối hoá ảnh OG, robots/sitemap lúc build FE | `https://rendez.example.com` |
| `TRUSTED_PROXIES` | ✔ (prod) | IP proxy tin tưởng để lấy IP client (rate limit); prod cố định IP Caddy | `172.30.0.2` |
| `LOG_LEVEL` | — | `fatal\|error\|warn\|info\|debug\|trace` | `info` |
| `R2_ACCOUNT_ID` | tuỳ chọn | Cloudflare account ID (upload ảnh) | 32 ký tự hex |
| `R2_ACCESS_KEY_ID` | tuỳ chọn | Access key token R2 (Object Read & Write) | — |
| `R2_SECRET_ACCESS_KEY` | tuỳ chọn | Secret key R2 (chỉ hiện một lần) | — |
| `R2_BUCKET` | tuỳ chọn | Tên bucket | `rendez` |
| `R2_PUBLIC_BASE_URL` | tuỳ chọn | Domain đọc ảnh công khai | `https://pub-xxxx.r2.dev` |
| `SMTP_HOST` | tuỳ chọn | Host SMTP gửi mail | `smtp.gmail.com` (không cần domain) hoặc `smtp.resend.com` |
| `SMTP_PORT` | tuỳ chọn | Cổng SMTP (mặc định 465 SMTPS) | `465` |
| `SMTP_USER` | tuỳ chọn | User SMTP | địa chỉ Gmail, hoặc `resend` |
| `SMTP_PASSWORD` | tuỳ chọn | Password SMTP | Gmail App Password 16 ký tự, hoặc API key Resend `re_...` |
| `MAIL_FROM` | tuỳ chọn | Địa chỉ From | `Rendez <your.account@gmail.com>` (Gmail) hoặc thuộc domain đã xác minh (Resend) |
| `DEMO_AUTO_VERIFY_EMAIL` | — | Chỉ fallback khi SMTP lỗi (chỉ có tác dụng ngoài production): `true` → tự đánh dấu email đã xác thực khi gửi mail thất bại; SMTP gửi thành công vẫn bắt buộc bấm link. Demo local đặt `true` trong root `.env`; production luôn bỏ qua | `true` (demo) / `false` (mặc định) |
| `DATA_DIR` | — | Thư mục dữ liệu runtime cho model LightGCN (`models/`) và upload local (`uploads/`); Docker đặt `/app/backend/data`. Tile cache hiện tính theo cwd (`backend/data/tile-cache` hoặc `/app/backend/data/tile-cache`), không đọc biến này | `/app/backend/data` |
| `MEDIA_LOCAL_FALLBACK` | — | Mặc định bật (trừ `NODE_ENV=test`); `false` → tắt kho ảnh cục bộ `DATA_DIR/uploads`, khi đó thiếu R2 mới trả `503` | bật |
| `EMBEDDING_SERVICE_URL` | — | URL `ml-service` cho `/embed` | `http://ml-service:8001` |

> [!NOTE]
> Dev (`docker compose up -d`): chỉ cần `POSTGRES_*` (mặc định `rendez_dev`) —
> mọi biến khác có mặc định an toàn. Prod: 5 biến đầu bảng là bắt buộc
> (fail-fast khi thiếu), `APP_ORIGIN` ngoài API còn được truyền vào **build**
> frontend.
>
> `compose.yaml` nạp `backend/.env` qua `env_file` nhưng ghi đè `DEMO_AUTO_VERIFY_EMAIL`,
> `APP_ORIGIN`, `BETTER_AUTH_URL` bằng giá trị interpolate từ root `.env` (hoặc biến môi
> trường shell). Sửa 3 biến này phải recreate `api`; riêng `APP_ORIGIN` còn phải build lại `web`.

---

## 6. Sự cố thường gặp

| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| Container `api` unhealthy / restart loop | Lỗi boot (env sai, DB chưa sẵn) | `docker compose logs -f api` xem thông báo; env được validate một lần lúc boot, sai thì thoát ngay với thông báo rõ |
| `POSTGRES_PASSWORD phải được đặt` / `BETTER_AUTH_SECRET phải được đặt` | Thiếu biến khi chạy prod | Điền đủ vào `.env` rồi `up -d` lại |
| `BETTER_AUTH_SECRET phải được đặt riêng ở production` | Chạy prod với secret dev | Đặt secret ≥ 32 ký tự (`openssl rand -base64 48`) |
| Upload ảnh lỗi "Tính năng ảnh chưa được cấu hình" (503) | Thiếu biến `R2_*` **và** `MEDIA_LOCAL_FALLBACK=false` | Điền đủ 5 biến R2 (`docs/backend/R2-SETUP.md`), hoặc bỏ cờ tắt kho cục bộ, rồi restart API. Lỗi CORS khi PUT → thêm CORS Policy cho bucket |
| Không nhận mail xác thực / quên mật khẩu | Thiếu `SMTP_*` + `MAIL_FROM`; Gmail dùng mật khẩu thường thay vì App Password; hoặc Resend chưa xác minh domain | Điền đủ biến (`docs/backend/SMTP-SETUP.md`). Chưa có domain → Gmail SMTP + App Password. Kiểm tra log `Đã gửi email xác thực` / `Đã gửi email đặt lại mật khẩu`; lỗi gửi xem `Gửi email ... thất bại` |
| Đăng ký báo cần xác thực nhưng không có mail, đăng nhập lại được ngay | SMTP gửi thất bại và `DEMO_AUTO_VERIFY_EMAIL=true` (non-prod) đã tự kích hoạt email | Xem log `DEMO_AUTO_VERIFY_EMAIL=true — tự động kích hoạt...`; sửa SMTP để nhận mail thật. Muốn chặn cứng luồng chờ xác thực thì đặt `DEMO_AUTO_VERIFY_EMAIL=false` rồi recreate `api` |
| Trang trắng ở prod | Build FE khi chưa có `APP_ORIGIN` (canonical/OG trỏ localhost) hoặc thiếu mount `frontend/dist` | Đặt `APP_ORIGIN` rồi build lại qua compose; kiểm tra volume `./frontend/dist:/srv/web:ro` của Caddy |
| Port conflict (5173 / 8000 / 5432 đã bị chiếm) | Dev server Vite đang chạy cùng container `web`; hoặc service khác chiếm cổng | Tắt tiến trình chiếm cổng, hoặc đổi `API_PORT` / `WEB_PORT` / `POSTGRES_PORT` khi `docker compose up` |
| FE gọi API lỗi 403 CORS | Origin FE không nằm trong `CORS_ORIGINS` | Thêm origin vào `CORS_ORIGINS`, restart API |
| Đăng nhập báo "Email chưa được xác thực" | User tạo trước khi bật verification | Chạy `bun run db:deploy` (migration backfill) hoặc gửi lại mail xác thực từ trang đăng nhập |
| 429 liên tục khi test tay | Rate limit theo IP | Chờ hết cửa sổ hoặc xoá khoá `rl:*` trong Redis (hoặc đặt `BYPASS_RATE_LIMIT=1` khi test cục bộ) |
| SSE phòng/thông báo không nhận cập nhật | Kết nối PostgreSQL `LISTEN/NOTIFY` chưa khởi tạo hoặc bị gián đoạn | Sự kiện đi qua **PostgreSQL `LISTEN/NOTIFY`** (`src/lib/pubsub.ts`); kiểm tra log `pubsub.init()` khi khởi động |
| `prisma migrate deploy` báo `CLI.COMMAND_MOVED` | `bunx` tải Prisma mới | Dùng Prisma trong `node_modules` (image migrator) hoặc `bun run db:deploy` |

---

## 7. Những gì CHƯA xác minh / hạn chế đã biết

Nghiêm túc ghi nhận để không nhầm "đã chạy" với "đã kiểm chứng".

### 7.0 Kết quả kiểm thử tự động đã chạy (2026-12-17)

Bốn tầng kiểm thử đều đã chạy đầy đủ trên mã nguồn hiện hành:

| Tầng | Lệnh | Số tệp | Số ca đạt | Tỷ lệ |
|---|---|---|---|---|
| 1. Lược đồ / bất biến thuộc tính | `cd packages/schema && bun test` | 4 | 23/23 (731 assertions) | 100% |
| 2. Backend API, bảo mật, tương tranh | `cd backend && bash scripts/test-all.sh` | 52 | 402/402 (52/52 tệp, 11.933 assertions) | 100% |
| 3. Frontend unit/component | `cd frontend && bun run test` | 51 | 233/233 (51/51 tệp) | 100% |
| 4. Playwright E2E (project `mock`) | `cd frontend && bun run e2e` | 22 | 51/51 (22/22 tệp) | 100% |

Tổng: **129 tệp, 709 ca, đạt 709/709 (100%)**. Ba khiếm khuyết trước đây đã được xử lý tận gốc
thay vì nới ngưỡng chờ hay bỏ qua ca kiểm thử (ngoài ra project Playwright nối backend thật qua
`E2E_BACKEND_URL` cũng đã chạy: 47 ca đạt, 4 ca bỏ qua có chủ đích):

- `backend/src/lib/prisma.ts` tạo `PrismaPg` mà không bật `disposeExternalPool`, nên
  `prisma.$disconnect()` để nhóm kết nối sống tới `idleTimeoutMillis` (30s). Đó là nguyên nhân
  ca `SEED_MODE=prod` trong `resilience.test.ts` vượt `30_000 ms`; bật cờ đưa ca đó về **2,7 giây**.
  Song song đó, `seed.ts` được viết lại theo lối ghi theo lô (`createMany` cho tags/sources/
  placeTags/placeSources/placeImages, preload place/ảnh hiện có) thay vì ~9 round-trip tuần tự
  cho mỗi địa điểm.
- `data/places.json` hiện phủ `priceLevel` cho toàn bộ **1.729/1.729 địa điểm** (1–3) và ảnh thật nội bộ cho **1.564/1.729 địa điểm (90,5%)**; 165 địa điểm còn lại dùng placeholder theo hạng mục.
- `frontend/e2e/discover-sort.spec.ts` giờ giới hạn bộ chọn thẻ trong vùng kết quả (thay vì đếm
  mọi `h3` của trang, vốn gồm cả tiêu đề các dải/khu vực khác ngoài danh sách kết quả) và kiểm thêm
  tính duy nhất của tiêu đề thẻ.

### 7.1 Môi trường & dịch vụ ngoài

- **Cấu hình production trên VPS thật** (Docker + domain + TLS Let's Encrypt):
  cấu hình đã được kiểm cú pháp và luồng logic, **chưa chạy trên máy chủ thật**
  (xem `deploy/README.md`).
- **Facebook Sharing Debugger**: cần domain public https; chưa chạy thử với
  domain thật.
- **SMTP thật**: đã kiểm chứng live Gmail SMTP (2026-12-18): đăng ký nhận mail xác thực thật
  (log `Đã gửi email xác thực`, DB `email_verified=false`, bấm link qua domain HTTPS công khai
  redirect về `/verify-email?verified=1`); khi cố tình làm SMTP lỗi và
  `DEMO_AUTO_VERIFY_EMAIL=true`, tài khoản được tự đánh dấu `email_verified=true` và đăng nhập
  lại thành công. Resend chưa gửi mail thật vì chưa có domain xác minh DNS; production không log
  link/token khi gửi thất bại.
- **Upload ảnh local / R2**: demo local tắt R2 (5 biến `R2_*` comment trong `backend/.env`); đã
  kiểm chứng live `POST /api/v1/media` 201 → `PUT` 200 → `GET /api/v1/media/files/...` 200 qua cả
  localhost và Funnel, không có request nào tới Cloudflare R2. **R2 production**: code path R2 đã
  có test hợp đồng nhưng chưa kiểm thử live với bucket thật; production nên dùng Custom Domain
  thay `r2.dev` (giới hạn băng thông).

### 7.2 Khiếm khuyết đã xác minh trong mã nguồn (cần biết khi nghiệm thu)

1. **Google SSO sai tiền tố trên FE:** nút Google ở `login-page.tsx` / `register-page.tsx`
   gọi `/api/auth/sign-in/social` thay vì `/api/v1/auth/sign-in/social`; sau Caddy/Nginx
   (chỉ proxy `/api/v1/*`) sẽ rơi vào SPA fallback.
2. **Liên kết nội bộ lệch route:** nút tạo phòng từ chi tiết bộ sưu tập trỏ
   `/rooms/new?places=...` (app chưa có route `/rooms/new`) — đã bỏ link 404.
3. **Lệch khoá tuỳ chọn thông báo:** FE gửi `{ roomActivity, marketingUpdates }`,
   backend `isNotificationEnabled` lại kiểm tra theo `NotificationType`; thêm nữa
   `createActorNotification` chưa gọi hàm lọc → tắt thông báo chưa có hiệu lực đầy đủ.
4. **Duyệt/tạo địa điểm chưa đồng bộ đầy đủ dữ liệu dẫn xuất:** cả `/admin/places` và
   `PATCH /admin/submissions/:id` chưa ghi `tags` vào `place_tags`. `/admin/places` có xoá cache
   đọc (`invalidateSuggestionCache` + `invalidatePlacesReadCaches`) nhưng không tự enqueue embed
   (phải chạy tay `backend/scripts/embed-places.ts`); duyệt `/admin/submissions` có gọi
   `enqueueEmbedPlace` nền nhưng không xoá cache đọc ngay.
5. **Quyền phụ trợ:** câu mô tả "hồ sơ riêng tư" trong `/settings`
   nói người theo dõi xem được nhưng backend chỉ cho chính chủ.
6. **Chi tiết nhỏ:** `POST /rooms/:code/voting/finalize` phát `eventType: "voting_started"`
   thay vì `"room_finalized"`; còn N+1 cục bộ ở bình luận nối tiếp và ảnh xem trước bộ sưu tập.
7. **Mốc thực nghiệm:** bảng số liệu tìm kiếm trong `docs/bao-cao/BAO-CAO-DO-AN.md` dùng bộ
   **search-eval-v10** trên corpus 1.729 địa điểm; bài đo tải k6 vẫn là ảnh chụp cấu hình cũ
   5 nhân / 3,5 GB và corpus nhỏ — chưa đo lại trên `compose.yaml` hiện hành (xem `BACKLOG.md`).
8. **Môi trường đo tải chưa đại diện cấu hình hiện hành:** k6 ở mục 4.5.2 chạy trên ảnh chụp
   cấu hình cũ 5 nhân / 3,5 GB, trong khi `compose.yaml` hiện giới hạn 3,55 nhân / ~2,94 GB
   (3.008 MB), nên các mốc tuyệt đối cần đo lại trước khi trích dẫn.
9. **165/1.729 địa điểm chưa có ảnh thật:** 1.564/1.729 quán (90,5%) đã có ảnh nội bộ (kèm biến thể WebP 400w/800w); 165 quán còn lại (gồm 18 URL Google Street View bị chặn HTTP 403) hiển thị placeholder theo hạng mục.


---

## 8. Checklist nghiệm thu demo (5 tuyến)

Chạy sau khi `docker compose up -d --build` hoàn tất. Cấu hình demo hiện tại: Gmail SMTP thật trong
`backend/.env`; root `.env` đặt `DEMO_AUTO_VERIFY_EMAIL=true`, `APP_ORIGIN`/`BETTER_AUTH_URL` trỏ
domain HTTPS công khai (Funnel); 5 biến `R2_*` đang tắt nên ảnh lưu kho cục bộ
`deploy/runtime/api-data/uploads`.

| Tuyến | Thao tác | Bằng chứng cần thấy |
|---|---|---|
| 1. Khám phá / Tìm kiếm | Gõ `quan com ga`, `chỗ nào yên tĩnh để làm việc`; mở `/map` | Kết quả không dấu/ngữ nghĩa đúng; bộ lọc giữ trên URL; bản đồ gom cụm |
| 2. Chi tiết / Đánh giá | Mở một quán, lọc ảnh, gửi đánh giá 4 mức + ảnh vừa upload | Điểm/tier cập nhật ngay; ảnh vừa upload tải được qua `/api/v1/media/files/...` (local) hoặc URL R2 nếu bật R2 |
| 3. Bản đồ | Zoom/kéo, mở popup, đổi bộ lọc `Đang mở` | Marker và danh sách đồng bộ, không lỗi tile |
| 4. Phòng nhóm | Tạo phòng, mời 2 tab tham gia, chọn vị trí, đề xuất tiêu chí, bỏ phiếu và chốt quán | SSE cập nhật tức thời cả 2 tab; có điểm trung tâm + quán chốt |
| 5. Cộng đồng + Quản trị | Đăng bài có ảnh, tương tác; admin duyệt đề xuất/xử lý báo cáo | Feed đồng bộ; admin 5 tab hoạt động; AuditLog ghi nhận thao tác |
| Auth + Mail | Đăng ký tài khoản mới → nhận mail xác thực thật; quên mật khẩu → nhận mail reset → đặt mật khẩu mới | Log `Đã gửi email xác thực`; mail tới hộp thư thật và link redirect về `APP_ORIGIN`; nếu SMTP lỗi + `DEMO_AUTO_VERIFY_EMAIL=true` thì tài khoản tự kích hoạt, đăng nhập lại được; không có link `DEV ONLY` khi fallback bật |
| Upload ảnh (local hoặc R2) | Đổi avatar/cover và đăng ảnh bài viết | Demo local: file nằm trong `deploy/runtime/api-data/uploads`, URL `/api/v1/media/files/...` GET 200. Nếu bật R2: presigned PUT 200, CORS không lỗi, URL công khai trả ảnh |
