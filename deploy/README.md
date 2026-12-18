# Triển khai Production — Rendez

Tài liệu hướng dẫn cấu hình và vận hành hệ thống Rendez trên máy chủ Linux bằng Docker Compose và Caddy.

## 1. Yêu cầu máy chủ

- Linux + Docker + Docker Compose v2.
- Tên miền trỏ về IP máy chủ (Caddy tự động cấp và gia hạn chứng chỉ TLS Let's Encrypt).
- Thư mục lưu trữ bền vững trên máy chủ: `/var/lib/rendez/pgdata` (PostgreSQL) và `/var/backups/rendez` (sao lưu).

## 2. Biến môi trường bắt buộc

`deploy/compose.prod.yml` kiểm tra fail-fast khi thiếu các biến sau:

| Biến | Ý nghĩa |
| --- | --- |
| `POSTGRES_PASSWORD` | Mật khẩu Postgres |
| `BETTER_AUTH_SECRET` | Khóa ký phiên `better-auth` (tối thiểu 32 ký tự, không dùng khóa dev) |
| `BETTER_AUTH_URL` | URL công khai của API/auth |
| `CORS_ORIGINS` | Danh sách origin frontend được phép |
| `APP_ORIGIN` | URL HTTPS công khai của frontend (dùng tạo canonical/OG và biến build `VITE_APP_ORIGIN`) |

Biến tùy chọn được `deploy/compose.prod.yml` truyền vào container API: `SMTP_*` + `MAIL_FROM`
(gửi email xác thực và đặt lại mật khẩu — xem [`docs/backend/SMTP-SETUP.md`](../docs/backend/SMTP-SETUP.md))
và 5 biến Cloudflare R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
`R2_BUCKET`, `R2_PUBLIC_BASE_URL` — xem [`docs/backend/R2-SETUP.md`](../docs/backend/R2-SETUP.md)).
API cũng hỗ trợ `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (bật đăng nhập Google) và
`MEDIA_LOCAL_FALLBACK` (`"false"` để tắt kho ảnh cục bộ), nhưng **`deploy/compose.prod.yml`
hiện chưa map hai nhóm biến này vào `api.environment`**; muốn dùng ở production phải bổ sung
vào file compose (hoặc cấu hình tương ứng) rồi triển khai lại.

Về lưu trữ ảnh: khi thiếu cấu hình R2, API **tự động chuyển sang kho cục bộ** `DATA_DIR/uploads`
(local: `backend/data/uploads`; trong container: `/app/backend/data/uploads` thuộc volume `api_data`).
`MEDIA_LOCAL_FALLBACK` mặc định bật ngoài môi trường `test` nên `POST /api/v1/media` vẫn hoạt động;
chỉ khi đặt `MEDIA_LOCAL_FALLBACK=false` **và** thiếu R2 thì endpoint mới trả `503`.

```bash
cp deploy/.env.example /srv/rendez/.env   # điền giá trị thật, không commit vào git
```

## 3. Build và khởi chạy

```bash
bun install --frozen-lockfile

# Build frontend tĩnh kèm VITE_APP_ORIGIN để sinh robots.txt, sitemap.xml và thẻ OG đúng domain
docker compose --env-file /srv/rendez/.env \
  -f compose.yaml -f deploy/compose.prod.yml build web

# Trích xuất dist ra thư mục phục vụ bởi Caddy (service web bị tắt ở prod)
docker create --name rendez-web-tmp rendez-web
docker cp rendez-web-tmp:/usr/share/nginx/html/. ./frontend/dist/
docker rm rendez-web-tmp

docker compose --env-file /srv/rendez/.env \
  -f compose.yaml -f deploy/compose.prod.yml up -d
```

## 4. Kiến trúc triển khai

- Caddy là điểm vào duy nhất (cổng 80/443), phục vụ file tĩnh từ `./frontend/dist` và reverse proxy các tiền tố `/api/v1/*`, `/healthz`, `/readyz` về `api:8000` (API không mở cổng ra ngoài). Hai route `/discover/:id` và `/post/:id` được rewrite sang `/api/v1/og/*` khi User-Agent là bot mạng xã hội để trả thẻ preview Open Graph.
- `deploy/Caddyfile` tắt nén gzip cho `/api/v1/rooms/*/events` và `/api/v1/notifications/events` để SSE không bị đệm. Hai luồng SSE hiện hành đều không còn nhắn tin trực tiếp.
- Service `web` (nginx dev) tắt ở production (`entrypoint: ["true"]`, `restart: "no"`).
- Tệp `robots.txt` và `sitemap.xml` được sinh tự động khi build từ `VITE_APP_ORIGIN` (`frontend/vite.config.ts`).

## 5. Sao lưu dữ liệu định kỳ

```bash
chmod +x deploy/backup-db.sh
# Cron chạy lúc 02:30 hằng ngày:
30 2 * * * /srv/rendez/deploy/backup-db.sh >> /var/log/rendez-backup.log 2>&1
```

## 6. Danh sách kiểm tra sau triển khai

- `curl https://<domain>/healthz` trả về `{"status":"ok"}`.
- `curl -I https://<domain>/api/v1/places` có header `ETag` và `Cache-Control`.
- `curl https://<domain>/robots.txt` và `/sitemap.xml` trỏ đúng domain công khai.
- Kiểm tra luồng đăng ký tài khoản thật qua `/register` và nhận email xác thực.
- Xác nhận log `api` không chứa chuỗi `DEV ONLY`.
