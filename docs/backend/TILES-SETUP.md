# Cấu hình Tile Bản đồ Production (MapTiler / Carto / Self-Host)

> Hiện tại `backend/src/routes/tiles.ts` proxy tile công khai từ OpenStreetMap (`tile.openstreetmap.org`) có fallback sang CartoDB Voyager (`a.basemaps.cartocdn.com`) và cache 2 tầng (LRU RAM + disk `backend/data/tile-cache`).
>
> Thiết lập này đủ cho dev và demo đồ án. Trước khi mở công khai với lưu lượng lớn, nên chuyển sang nhà cung cấp có SLA/API key như **MapTiler** (gói Free 100.000 tile/tháng) để tuân thủ Tile Usage Policy của OSM.

## 1. Tạo tài khoản và lấy key MapTiler

1. Vào [cloud.maptiler.com](https://cloud.maptiler.com) → **Sign up** (gói Free không cần thẻ tín dụng).
2. Vào menu **Account → Keys** → tạo key mới (ví dụ `rendez-prod`) hoặc copy **Default key**.
3. Chọn style raster (ví dụ `streets-v2` hoặc `basic-v2`). URL mẫu:

```text
https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=<MAPTILER_API_KEY>
```

## 2. Khai báo biến môi trường

Thêm vào `backend/.env` (dev) hoặc `.env` trên máy chủ (production — không commit):

```env
# Tuỳ chọn: URL template của nhà cung cấp tile có SLA (đặt trên backend để không lộ key ra trình duyệt)
MAP_TILE_UPSTREAM_URL=https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=<MAPTILER_API_KEY>
```

- Đặt URL kèm key ở **backend** (không đưa vào `frontend/.env` với tiền tố `VITE_`) để API key không bị lộ trong bundle trình duyệt.
- Khi có `MAP_TILE_UPSTREAM_URL`, endpoint `GET /api/v1/tiles/:z/:x/:file` có thể đọc template này thay vì gọi thẳng `tile.openstreetmap.org` (giữ nguyên cơ chế LRU + disk cache và circuit breaker).

## 3. Kiểm tra nhanh

```bash
# Thử lấy 1 tile trung tâm Đà Nẵng (zoom 13)
xh -h GET "http://localhost:8000/api/v1/tiles/13/6550/3735.png"
```

Kết quả mong đợi: `HTTP/1.1 200 OK`, `Content-Type: image/png` và `Cache-Control` dài hạn.

## 4. Ghi chú vận hành

- Giới hạn giới thiệu trong MapTiler Dashboard (**Allowed HTTP origins** / IP server) để tránh lạm dụng key.
- Giữ `backend/data/tile-cache` trên volume bền vững khi chạy Docker để giảm tối đa số request ra upstream.
- Nếu chạy hoàn toàn offline/self-host về sau, có thể thay upstream bằng container `martin` hoặc `tileserver-gl` phục vụ file `.pmtiles` / `.mbtiles` khu vực Đà Nẵng.
