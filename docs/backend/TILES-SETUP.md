# Proxy tile bản đồ (OSM + Carto + offline fallback)

> Hiện trạng theo `backend/src/routes/tiles.ts` (cập nhật 2026-12-18):
> - Route `GET /api/v1/tiles/:z/:x/:file` (`:file` dạng `<y>.png`, zoom 10–19) proxy tile từ
>   OpenStreetMap (`tile.openstreetmap.org`); lỗi OSM → fallback CartoDB Voyager
>   (`a.basemaps.cartocdn.com`); lỗi cả hai → trả tile lưới PNG sinh tại chỗ (offline grid,
>   không gọi mạng).
> - Cache 2 tầng: LRU RAM (500 tile, TTL 24 giờ) → đĩa tại `backend/data/tile-cache`
>   (trong container là `/app/backend/data/tile-cache`, thuộc volume `/app/backend/data`).
>   Tile lấy từ upstream được lưu cache; tile offline chỉ trả với `Cache-Control: public, max-age=60`.
> - Bảo vệ upstream bằng `cockatiel`: `osmBreaker` (retry `maxAttempts: 2` + circuit breaker 3 lỗi
>   liên tiếp + timeout 3,5 giây) và `cartoBreaker` (circuit breaker + timeout 3,5 giây).
> - Tile hợp lệ trả `Cache-Control: public, max-age=604800, stale-while-revalidate=2592000`;
>   zoom/khung toạ độ sai → `400`.

## 1. Kiểm tra nhanh

```bash
# Tile trung tâm Đà Nẵng (zoom 13)
xh -h GET "http://localhost:8000/api/v1/tiles/13/6550/3735.png"
```

Kết quả mong đợi: `HTTP/1.1 200 OK`, `Content-Type: image/png` và `Cache-Control` dài hạn.

## 2. Ghi chú vận hành

- Thiết lập OSM/Carto hiện tại đủ cho dev và demo đồ án. Trước khi mở công khai với lưu lượng
  lớn, nên chuyển sang nhà cung cấp có SLA/API key (ví dụ MapTiler) để tuân thủ Tile Usage
  Policy của OSM — xem mục 3.
- Giữ volume `/app/backend/data` (hoặc thư mục `backend/data/tile-cache` khi chạy trực tiếp)
  bền vững để giảm request ra upstream.
- Lưu ý: `tiles.ts` đang tính `TILE_CACHE_DIR` theo `process.cwd()` (`backend/data/tile-cache`
  hoặc `/app/backend/data/tile-cache`), **không** đọc `DATA_DIR`.

## 3. Chuyển sang nhà cung cấp tile khác (chưa hỗ trợ trong code)

Code hiện tại **không có biến môi trường cấu hình upstream** (`MAP_TILE_UPSTREAM_URL` không được
đọc ở `backend/src/env.ts` hay `tiles.ts`) và không có bước cấu hình MapTiler áp dụng ngay được.
Muốn dùng MapTiler/nhà cung cấp khác hoặc self-host (`martin`, `tileserver-gl`) cần sửa trực tiếp
`backend/src/routes/tiles.ts`, thêm biến vào `backend/src/env.ts`/compose (nếu cần), rồi chạy lại
kiểm thử. Đây là việc mở rộng production, chưa nằm trong phạm vi code hiện hành.

- Nếu triển khai, giữ URL kèm API key ở **backend** (không đưa vào `frontend/.env` với tiền tố
  `VITE_`) để không lộ key trong bundle trình duyệt.
