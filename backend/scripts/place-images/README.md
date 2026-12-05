# Place image candidate downloader

CLI nhỏ tìm ứng viên ảnh theo tên địa điểm từ Wikimedia Commons, tải ảnh vào vùng staging và ghi manifest gồm nguồn, license/creator/attribution, MIME và SHA-256.

> Ảnh tải về **chưa được gắn** vào catalog. Cần duyệt ảnh có đúng địa điểm không và kiểm tra điều kiện license/attribution trên trang nguồn trước khi đưa vào sử dụng. Tool không sửa `backend/data/places.json`.

## Build và chạy

```sh
cd backend/scripts/place-images
CGO_ENABLED=0 go build -o place-images .
./place-images -limit 10
```

Chỉ chạy một địa điểm:

```sh
./place-images -place-id <place-id>
```

Tham số:

- `-dataset`: catalog nguồn; mặc định `../../data/places.json`.
- `-out`: thư mục staging; mặc định `../../data/place-image-candidates`.
- `-provider`: nguồn tìm ảnh (`serper`, `serply`, `serpapi` hoặc `commons`; tự chọn theo `SERPER_API_KEY`, `SERPLY_API_KEY`, `SERPAPI_API_KEY` và tự động fallback nếu lỗi).
- `-limit`: số place chưa có ảnh mỗi lượt; mặc định `10`, `0` để tìm tất cả.
- `-max-candidates`: ảnh tối đa mỗi place; mặc định `3`, tối đa `10`.

Mỗi place có thư mục riêng, chứa các ảnh `candidate-*` và `manifest.json`. Chỉ chấp nhận HTTPS từ Wikimedia, tối đa 20 MiB/ảnh, JPEG/PNG/WebP; không theo redirect ra ngoài Wikimedia. API được gọi tuần tự có khoảng nghỉ để hạn chế tải dịch vụ. Ứng viên không chắc là ảnh đúng quán nên luôn phải duyệt thủ công.

Tool hiện dùng Wikimedia Commons API làm nguồn công khai đầu tiên; không tự động lấy ảnh từ Google Maps, Foody, Instagram hay các trang yêu cầu đăng nhập/anti-bot. Không chạy CAPTCHA hoặc vượt hạn chế truy cập.
