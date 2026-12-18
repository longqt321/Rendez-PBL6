# Sơ đồ kiến trúc

Thư mục này từng chứa 31 sơ đồ HTML tĩnh (vẽ theo cấu trúc trước đợt cắt phạm vi: còn `pg-boss`/worker, direct messages, điểm neo vị trí, observability/RUM, 7 tab quản trị, metrics cũ).

Ngày **2026-12-17**, toàn bộ file HTML stale đã được xoá khỏi tài liệu (vẫn còn trong lịch sử Git để tra cứu) để tránh mâu thuẫn với mã nguồn và báo cáo. Báo cáo đồ án (`docs/bao-cao/BAO-CAO-DO-AN.md`) dùng sơ đồ Mermaid nhúng trực tiếp, không tham chiếu file trong thư mục này.

Nguồn sự thật hiện hành:

- `docs/bao-cao/BAO-CAO-DO-AN.md` — kiến trúc, ERD, luồng xử lý và số liệu đã đồng bộ.
- `docs/STACK.md` — stack thực tế (bge-m3 1024 chiều, 38 model/14 enum/37 migration, 15 router, 5 tab quản trị, R2/kho cục bộ + SMTP thật).
- `docs/DECISIONS.md` — bảng trạng thái tính năng hiện hành và D-070 → D-072.
- `docs/backend/API.md` — hợp đồng API sau khi bỏ DM/daily-picks/anchors/geocode/block/collaborators/telemetry.

Khi cần bổ sung sơ đồ mới, ưu tiên Mermaid trong Markdown hoặc công cụ cập nhật được từ mã nguồn; nếu tạo HTML tĩnh phải ghi ngày và phạm vi để tránh lệch tiếp.
