# RESEARCH PROTOCOL — Giao thức đánh giá hiện hành

Tài liệu ghi lại giao thức đánh giá đang áp dụng cho phiên bản hiện tại của Rendez: đo cái gì, trên dữ liệu nào, bằng chỉ số nào, so với baseline nào và quy tắc chống chọn theo tập test.

## 1. Phạm vi

- Rendez chỉ phục vụ địa bàn Đà Nẵng với corpus **1.729 địa điểm** thuộc 7 hạng mục trên 12 địa bàn (địa giới 2025).
- Dữ liệu POI đa thành phố chỉ dùng làm benchmark huấn luyện/đánh giá; Đà Nẵng giữ vai trò thành phố chưa có tương tác trong giao thức cold-start.

## 2. Benchmark tìm kiếm nội bộ

| Thuộc tính | Giá trị hiện hành |
|---|---|
| Bộ truy vấn | `backend/data/eval/search-eval.json` (344 truy vấn, 41 nhóm ý định) |
| Nhãn | `backend/data/eval/search-eval-labels.json` (`frozenAt = 2026-12-11T19:59:15.140Z`) |
| Checksum | `backend/data/eval/search-eval.sha256` = `a16f1f1232c34de4451819760792afdce2654bf4c14debee6241d8cf80f19b02` (sha256 của queries‖labels) |
| Cách sinh nhãn | Suy từ ràng buộc lược đồ (`category`, `tagsAll`, `tagsAny`, `district`, `alwaysOpen`) trên corpus 1.729 địa điểm |
| Cấu hình so sánh | Khớp từ khoá, Khớp ngữ nghĩa, Hợp nhất 2 nhánh, Tìm kiếm lai ghép đầy đủ |
| Chỉ số | P@5 (chính), P@10, R@10, nDCG@10, MRR, p95 latency |
| Kiểm định | Paired bootstrap 10.000 vòng trên P@5, hiệu chỉnh Holm–Bonferroni |

Quy tắc bộ benchmark:

1. Không hardcode id địa điểm hoặc câu truy vấn của bộ test vào mã nguồn.
2. Cải tiến phải là thay đổi tổng quát (thuật toán, lexicon từ vựng dữ liệu, tham số), không tinh chỉnh theo từng truy vấn.
3. Không sửa `search-eval.json` hoặc `search-eval-labels.json` trong lúc đánh giá; `scripts/eval-search.ts` từ chối chạy nếu checksum lệch.
4. Khi cần cập nhật bộ benchmark, sửa trực tiếp các file gốc hiện hành, chạy `bun run scripts/eval-search.ts --freeze` để ghi lại checksum và `frozenAt`, rồi cập nhật tài liệu này. Không tạo bản sao có hậu tố phiên bản như `-v2`, `-v3`.
5. Quy trình tái lập: `cd backend && bun run scripts/eval-search.ts`; kết quả ghi vào `backend/data/eval/search-eval-baseline.json`.

### 3a. Rò rỉ lexicon trên bộ nội bộ

Nhãn của bộ 344 truy vấn được suy từ chính các ràng buộc mà bộ phân tích ý định bóc tách, nên điểm cao trên bộ này phản ánh **năng lực nhất quán với ràng buộc**, không phải năng lực tổng quát hoá ngoài từ vựng của lexicon. Kết quả nội bộ phải luôn được báo cáo kèm hạn chế này và bổ trợ bằng benchmark ngoài **NanoBEIR-vi** (50 truy vấn, 700 tài liệu sau cắt, artifact `backend/data/eval/search-eval-nanobeir-vi.json`) cùng các bộ BEIR công khai.

## 4. Đánh giá gợi ý cá nhân hoá

- **PR-STEM:** tách train/validation/test theo trục thời gian; siêu tham số chọn chỉ trên validation; test đánh giá một lần. Artifact: `backend/data/eval/pr-stem-verification.json`, `backend/data/eval/pr-stem-baselines.json`. Kiểm định paired bootstrap và hiệu chỉnh Holm trên recall@10, nDCG@10, MRR@10; baseline mạnh nhất là `tfidf_content_cosine`.
- **Taste Profile:** tín hiệu khai báo lưu trong `users.taste_prefs`, dùng cho cold-start và cá nhân hoá.
- **LAGA:** tổng hợp gu nhóm cho phòng cộng tác; đánh giá trên 500 nhóm kiểm thử, artifact `backend/data/eval/pr-stem-group-eval.json`, so với gộp vector trung bình và Nash thích ứng.
- **Đối chứng ngoài miền:** tín hiệu đồ thị Hetero-LightGCN được kiểm chứng trên MovieLens-1M; artifact `backend/data/eval/rec-eval-ml1m-hetero.json`, chỉ dùng để kiểm chứng cài đặt và phân định thành phần phổ quát.

## 5. Quy tắc chung

1. Mọi so sánh phải báo cáo khoảng tin cậy 95% và p-value đã hiệu chỉnh; không kết luận "tốt hơn" hoặc "xấu hơn" khi CI chứa 0.
2. Không chọn cấu hình trên tập test; test chỉ dùng một lần sau khi chốt trên validation.
3. Artifact đánh giá lưu tại `backend/data/eval/`; tóm tắt số liệu hiện hành tại `docs/bao-cao/data/eval-summary.md`.
4. Chỉ giữ một bản hiện hành của mỗi tài liệu, script và artifact: sửa trực tiếp file gốc, không tạo file mới có hậu tố `v1`, `v2`, `v*`, không giữ bản sao lưu.
5. Lệnh tái lập tổng hợp: `bash backend/scripts/reproduce-public-evals.sh` và hướng dẫn tại `docs/bao-cao/data/README.md`.
