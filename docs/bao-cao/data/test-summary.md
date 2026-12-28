# Tóm tắt kiểm thử

- Schema (`packages/schema`): 4 tệp, 23/23 ca đạt (bun test, 380 ms).
- Frontend (`frontend`): 56 tệp, 246/246 ca đạt (vitest run, 27,38 s); 1.597 ảnh gốc có đủ 2 biến thể WebP 400w/800w.
- Backend (`backend/test`): 54 tệp, chạy tuần tự bằng `bash backend/scripts/test-all.sh`: 54/54 tệp đạt ngày 2026-12-28. Bộ test dùng PostgreSQL thật qua Testcontainers cho từng tệp.
- E2E: 23 spec, 53 test (Playwright, project `mock`; `mobile.spec.ts` thêm 2 ca; config tự bật `VITE_ENABLE_MOCKS=true`).
- Thời điểm đo: 2026-12-28 (giờ máy); ảnh chụp báo cáo tái tạo cùng ngày từ UI hiện hành.
