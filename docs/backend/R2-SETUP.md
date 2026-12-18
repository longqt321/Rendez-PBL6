# Cấu hình Cloudflare R2 cho upload ảnh

> Cập nhật **12/2026** theo giao diện Cloudflare Dashboard hiện hành. Các trang chính thức:
> [CORS](https://developers.cloudflare.com/r2/buckets/cors/),
> [Public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/),
> [API tokens](https://developers.cloudflare.com/r2/api/tokens/).
> Nếu tên mục khác đi, tìm theo từ khoá trong ngoặc.
>
> **Demo local hiện tại không bật R2:** 5 biến `R2_*` đang được comment/tắt trong
> `backend/.env`, ảnh upload lưu kho cục bộ `deploy/runtime/api-data/uploads` (container
> `/app/backend/data/uploads`) và phục vụ qua `${APP_ORIGIN}/api/v1/media/files/...`.
> Tài liệu này dùng khi muốn bật Cloudflare R2 thật.
>
> **Không bắt buộc để chạy thử:** API có sẵn kho cục bộ `DATA_DIR/uploads` (mặc định
> `backend/data/uploads`) khi `MEDIA_LOCAL_FALLBACK` bật (mặc định bật, trừ `NODE_ENV=test`).
> Thiếu R2 thì `POST /api/v1/media` trả URL upload nội bộ thay vì lỗi; chỉ khi đặt
> `MEDIA_LOCAL_FALLBACK=false` **và** thiếu `R2_*` endpoint mới trả `503`.

## Tóm tắt nhanh

1. Tạo bucket -> bật public (Custom Domain cho production, `r2.dev` cho dev).
2. Thêm CORS Policy cho origin frontend.
3. Tạo API token quyền **Object Read & Write**, giới hạn đúng bucket.
4. Điền 5 biến `R2_*` vào `backend/.env` (local) hoặc `/srv/rendez/.env` (production).
5. Khởi động lại `api` và kiểm tra `POST /api/v1/media`.

## 1. Tạo bucket

1. Vào [dash.cloudflare.com](https://dash.cloudflare.com) -> **R2 object storage**
   (lần đầu sẽ hỏi kích hoạt R2 — chọn gói **Free**).
2. **Create bucket** -> tên `rendez` -> Location: chọn **Automatic** hoặc khu vực gần Việt Nam
   (APAC/Asia-Pacific) nếu có -> Create.

> Lưu ý: code hiện tại ký presigned URL theo endpoint mặc định
> `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`. Nếu chọn bucket có jurisdiction đặc biệt
> (EU/US/FedRAMP) thì endpoint khác mặc định và cần sửa code trước khi dùng.

## 2. Bật truy cập công khai (đọc ảnh)

Vào bucket -> **Settings** -> một trong hai cách:

### Production: Custom Domain (khuyến nghị)

1. Mục **Custom Domains** -> **Add**.
2. Nhập subdomain, ví dụ `cdn.tenmien.vn` (domain phải nằm trong cùng tài khoản Cloudflare;
   có thể dùng CNAME/partial setup nếu domain ở nơi khác) -> **Continue**.
3. Kiểm tra bản ghi DNS -> **Connect Domain**.
4. Đợi trạng thái chuyển từ **Initializing** sang **Active** (vài phút).
5. `R2_PUBLIC_BASE_URL=https://cdn.tenmien.vn`.

Custom Domain hỗ trợ cache, WAF, Bot Management — phù hợp production.

### Dev/test: Public Development URL (`r2.dev`)

1. Mục **Public Development URL** -> **Enable**.
2. Hộp thoại **Allow Public Access?** yêu cầu nhập `allow` -> **Allow**.
3. Copy URL dạng `https://pub-<chuỗi>.r2.dev` -> `R2_PUBLIC_BASE_URL`.

`r2.dev` bị giới hạn băng thông và **chỉ dùng cho dev/thử nghiệm**; không tạo CNAME trỏ về
`r2.dev`.

> Phải đặt `R2_PUBLIC_BASE_URL`: nếu để trống, API trả `publicUrl` dạng URL endpoint storage
> `*.r2.cloudflarestorage.com` (không đọc công khai được), nên ảnh sẽ không hiển thị trong app.

## 3. Thêm CORS Policy (bắt buộc cho PUT từ trình duyệt)

Trình duyệt PUT thẳng file lên presigned URL, nên bucket phải cho phép CORS.

Bucket -> **Settings** -> **CORS Policy** -> **Add CORS policy** -> tab **JSON** -> dán rồi
**Save**:

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:5173",
      "https://localhost:5173",
      "http://localhost:5199",
      "https://rendez.example.com"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

- `5173` là frontend/container `web` (dev HTTP và bản Docker HTTPS `https://localhost:5173`), `5199` là cổng Playwright E2E; production thêm domain thật (`https://<domain>`) và xoá origin không dùng.
- `AllowedOrigins` chỉ gồm `scheme://host[:port]` (không có path); mỗi wildcard tối đa một `*`,
  không wildcard cho port — liệt kê từng port nếu cần.
- Bắt buộc có `Content-Type` trong `AllowedHeaders` vì chữ ký SigV4 ký kèm header này.
- CORS có thể mất tới ~30 giây mới có hiệu lực; nếu bucket đang dùng custom domain có cache thì
  purge cache hostname sau khi đổi CORS.

## 4. Tạo API token (quyền ghi)

1. Dashboard -> **R2 object storage** -> **Overview** (hoặc trang tổng R2).
2. Mục **Account Details** -> bấm **Manage** cạnh **API Tokens**.
3. Chọn **Create Account API token** hoặc **Create User API token**.
4. Cấu hình:
   - Permissions: **Object Read & Write**.
   - Scope: **Specify bucket** -> chỉ `rendez`.
   - TTL: tuỳ chọn (dev: no expiry; production: 1 năm và ghi lịch xoay token).
5. Tạo token -> copy ngay:
   - **Access Key ID** -> `R2_ACCESS_KEY_ID`
   - **Secret Access Key** -> `R2_SECRET_ACCESS_KEY` (chỉ hiện **một lần**)
   - **Account ID** (32 ký tự hex, ở trang Overview/Account Details) -> `R2_ACCOUNT_ID`

## 5. Điền vào môi trường

### Local (`backend/.env`)

```env
R2_ACCOUNT_ID=<account id>
R2_ACCESS_KEY_ID=<access key id>
R2_SECRET_ACCESS_KEY=<secret access key>
R2_BUCKET=rendez
R2_PUBLIC_BASE_URL=https://pub-<chuỗi>.r2.dev   # production: https://cdn.tenmien.vn
```

`compose.yaml` đọc file này qua `env_file: backend/.env`; `bun run dev:api` cũng đọc
`backend/.env`. Không commit credentials — `.env` đã nằm trong `.gitignore`.

### Production (`/srv/rendez/.env`)

Thêm cùng 5 biến trên vào file env cạnh compose và truyền bằng `--env-file` (xem
`docs/HUONG-DAN-CHAY-VA-NGHIEM-THU.md` mục 2). `deploy/compose.prod.yml` đã map sẵn các biến
`R2_*` vào container `api`.

Tuỳ chọn thêm `MEDIA_LOCAL_FALLBACK=false` để tắt kho cục bộ dự phòng ở production — lưu ý
`deploy/compose.prod.yml` hiện **chưa** map biến này vào `api.environment`, nên phải bổ sung vào
file compose (giống các biến `R2_*`) rồi triển khai lại thì mới có tác dụng.

## 6. Khởi động lại và kiểm tra

```bash
# Local Docker
docker compose up -d --build api
# hoặc dev trực tiếp
cd backend && bun run dev
```

Kiểm tra API (đăng nhập trước để lấy cookie phiên):

```bash
API="${API:-http://localhost:8000}"

curl -sS -c /tmp/rendez-cookie \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"..."}' \
  "$API/api/v1/session" > /dev/null

curl -sS -b /tmp/rendez-cookie \
  -H 'Content-Type: application/json' \
  -d '{"folder":"avatars","contentType":"image/png"}' \
  "$API/api/v1/media" | jq
```

Kỳ vọng `201 {uploadUrl, publicUrl, key, expiresAt, headers}`. Nếu R2 đã cấu hình nhưng fallback
cục bộ vẫn bật, response có thêm `fallbackUploadUrl`/`fallbackPublicUrl`. Sau đó upload thử
ảnh trong **Cài đặt -> Ảnh hồ sơ** hoặc **đăng bài kèm ảnh**.

Ràng buộc endpoint:

- `folder`: chỉ `posts`, `places`, `avatars`, `covers`.
- `contentType`: JPEG, PNG, WebP hoặc AVIF; tối đa **5 MB**.
- Rate limit: 60 URL/giờ/người dùng; presigned PUT hết hạn sau **600 giây**.
- Ba endpoint: `POST /api/v1/media` (cấp URL), `PUT /api/v1/media/upload/:folder/:userId/:filename`
  và `GET /api/v1/media/files/:folder/:userId/:filename` (kho cục bộ). URL upload/ảnh
  của kho cục bộ dùng `APP_ORIGIN` (đi qua proxy `/api` của frontend) để tránh mixed-content
  hoặc CSP khi frontend chạy HTTPS.

Mở DevTools -> Network khi upload lỗi:

| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| `503 Tính năng upload ảnh chưa được cấu hình` | thiếu 1 trong 4 biến `R2_ACCOUNT_ID/ACCESS_KEY_ID/SECRET_ACCESS_KEY/BUCKET` **và** `MEDIA_LOCAL_FALLBACK=false` | điền đủ `R2_*`, hoặc bỏ `MEDIA_LOCAL_FALLBACK=false`, rồi khởi động lại API |
| `PUT` lỗi CORS trong console | chưa có CORS Policy, thiếu origin hoặc thiếu `Content-Type` | làm mục 3 (gồm cả origin HTTPS nếu FE chạy HTTPS); chờ ~30 giây rồi thử lại. Khi bật fallback cục bộ, client vẫn upload được qua `APP_ORIGIN` nhưng ảnh không nằm trên R2 |
| `403 SignatureDoesNotMatch` | sai secret, token hết hạn/không có quyền ghi bucket | tạo lại token quyền Object Read & Write, kiểm `R2_BUCKET` |
| Upload xong nhưng ảnh không hiện | chưa bật public, `R2_PUBLIC_BASE_URL` trống/sai | làm mục 2; mở thử `publicUrl` bằng trình duyệt |
| Ảnh hiện rồi mất/chậm sau vài phút | dùng `r2.dev` bị rate-limit | chuyển sang Custom Domain |
| `403 ExpiredRequest` | presigned URL quá 600 giây | xin URL mới từ client |

## 7. Ghi chú vận hành

- Object key do server sinh: `<folder>/<userId>/<uuid>.<ext>` — không dùng tên client gửi.
- Presigned PUT sống 600 giây; hết hạn thì client phải gọi `POST /api/v1/media` lại.
- Ảnh đã PUT nhưng bài đăng bị từ chối sẽ thành object mồ côi — dọn định kỳ bằng Object Lifecycle
  Rules hoặc script riêng (xem `docs/BACKLOG.md`).
- Không đổi tên/size ảnh phía R2; ảnh local đi qua `PUT /media/upload/...` có sanitize bằng `sharp`.
