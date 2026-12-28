# Dữ liệu kiểm thử và đo lường cho báo cáo

Thư mục này chứa artifact đo lường và tóm tắt số liệu được dẫn trong báo cáo. Không sửa các file đóng băng trong `backend/data/eval/`.

## Tái lập

```bash
# Chạy từ thư mục gốc kho mã nguồn (rendez/)
# 1) Kiểm thử schema và frontend
(cd packages/schema && bun test)
(cd frontend && bun run test)

# 2) Kiểm thử backend (cần Docker/Testcontainers, mỗi file tự dựng PostgreSQL test)
(cd backend && bash scripts/test-all.sh)

# 3) Đo tải đơn lẻ: 20 lần tuần tự mỗi endpoint qua web HTTPS
python3 scripts/load-test/measure-single.py

# 4) Đo tải tăng dần bằng k6 qua web HTTPS
k6 run --summary-export docs/bao-cao/data/load-test.json scripts/load-test/k6-search.js
for v in 20 50 100 200; do
  k6 run --vus "$v" --duration 8s --summary-export "/tmp/load-$v.json" scripts/load-test/k6-search.js
done

```

- `single-load.json`: p50/p95/mean/max cho 6 endpoint, 20 lần tuần tự, qua `https://localhost:5173`; mỗi request dùng `X-Forwarded-For` riêng để tránh bị giới hạn theo IP của kịch bản đo.
- `load-test.json`: tổng hợp một lượt k6 tăng dần 20 → 50 → 100 → 200 VU trong 48 giây.
- `load-test-stages.json`: từng mốc 20/50/100/200 VU, mỗi mốc 8 giây, mix 45% tìm kiếm, 25% danh sách, 20% chi tiết, 10% healthz.
- `test-summary.md`: tóm tắt lần chạy kiểm thử.
- `eval-summary.md`: tóm tắt các artifact đánh giá hiện hành (không sửa file gốc).

## Ghi chú nguồn dữ liệu địa điểm

- `data/places.json` ở thư mục gốc là nguồn chuẩn duy nhất (1.729 địa điểm), được `backend/scripts/seed.ts`, các script làm sạch corpus và `frontend/Dockerfile` đọc.
- `backend/data/places.json` hiện là bản sao cũ trùng nội dung nhưng đường dẫn `image` thiếu tiền tố `data/` (ví dụ `images/venues/...` thay vì `data/images/venues/...`); không có script nào trong `backend/scripts` đọc tệp này. Cần xoá hoặc đồng bộ lại tệp này khi rảnh để tránh gây nhầm lẫn.
- Số vector nhúng hiện hành theo `backend/data/eval/vector-recall-audit.json`: `publishedPlaces = 1728`, `embeddedPublishedPlaces = 1728`; bản ghi chưa công bố thứ 1.729 nằm ngoài phạm vi kiểm toán.
- Số đánh giá mẫu tối đa theo seed: 12 từ `backend/scripts/seed.ts` cộng 180 từ `backend/scripts/seed-rich-demo.ts` khi bật `SEED_RICH_DEMO=true` (tối đa 192); số bản ghi thực tế trong PostgreSQL phụ thuộc cờ seed và dữ liệu người dùng.
