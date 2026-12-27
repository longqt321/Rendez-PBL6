# Tóm tắt đánh giá hiện hành

## Nguyên tắc
- Chỉ dùng một nguồn hiện hành duy nhất cho mỗi nhóm số liệu; không ghi nhãn phiên bản của mô hình/tập dữ liệu/báo cáo trong báo cáo.
- Rendez chỉ phục vụ Đà Nẵng. Dữ liệu POI đa thành phố chỉ là benchmark huấn luyện/đánh giá; Đà Nẵng giữ vai trò thành phố chưa có tương tác trong giao thức cold-start.

## Tìm kiếm nội bộ — artifact baseline đóng băng hiện hành (344 truy vấn, frozenAt 2026-12-11)
SHA-256: `dca860d939c49b4502711655fca3bac9924e198e96e696b678669198a55ee1fa`

| Phương pháp | P@5 | P@10 | R@10 | nDCG@10 | MRR | p95 (ms) |
|---|---:|---:|---:|---:|---:|---:|
| Khớp từ khoá | 0,557 | 0,503 | 0,625 | 0,615 | 0,612 | 78 |
| Khớp ngữ nghĩa | 0,585 | 0,542 | 0,677 | 0,694 | 0,696 | 59 |
| Hợp nhất 2 nhánh | 0,595 | 0,540 | 0,694 | 0,711 | 0,718 | 134 |
| Tìm kiếm lai ghép đầy đủ | 0,638 | 0,583 | 0,746 | 0,791 | 0,765 | 117 |

Kiểm định paired bootstrap/Holm của artifact:
- Tìm kiếm lai ghép đầy đủ − Hợp nhất 2 nhánh: Δ P@5 = 0,043, CI95 [0,022; 0,063], pHolm = 0.
- Tìm kiếm lai ghép đầy đủ − Khớp ngữ nghĩa: Δ P@5 = 0,053, CI95 [0,029; 0,078], pHolm = 0.
- Tìm kiếm lai ghép đầy đủ − Khớp từ khoá: Δ P@5 = 0,081, CI95 [0,053; 0,109], pHolm = 0.

## Gợi ý cá nhân hóa — PR-STEM
Artifact: `backend/data/eval/pr-stem-verification.json`, `pr-stem-baselines.json`.

| Chỉ số | PR-STEM | Baseline tốt nhất (TF-IDF nội dung) | Chênh lệch [CI95] |
|---|---:|---:|---:|
| Recall@10 | 0,2017 | 0,1891 | +0,0126 [0,0007; 0,0245], pHolm = 0,0342 |
| nDCG@10 | 0,1507 | 0,1258 | +0,0249 [0,0156; 0,0345], pHolm = 0,0015 |
| MRR@10 | 0,2042 | 0,1613 | +0,0429 [0,0267; 0,0595], pHolm = 0,0015 |

Coverage@10 của PR-STEM: 0,1971. Bootstrap CI95: Recall@10 [0,1842; 0,2201], nDCG@10 [0,1370; 0,1649], MRR@10 [0,1843; 0,2247].

## Tổng hợp gu nhóm — LAGA
Artifact: `backend/data/eval/pr-stem-group-eval.json`.

| Phương pháp | Recall@10 | nDCG@10 | MRR@10 |
|---|---:|---:|---:|
| LAGA | 0,1571 | 0,2053 | 0,4580 |
| Trung bình vector | 0,1404 | 0,1820 | 0,4296 |
| Nash thích ứng | 0,1437 | 0,1875 | 0,4445 |

So với Trung bình vector: Δ recall = +0,0167 [0,0084; 0,0251], pHolm = 0,0018; Δ nDCG = +0,0233 [0,0140; 0,0327], pHolm = 0,0018; Δ MRR = +0,0284 [0,0052; 0,0515], pHolm = 0,0318.
So với Nash thích ứng: Δ recall = +0,0134 [0,0055; 0,0215], pHolm = 0,0042; Δ nDCG = +0,0178 [0,0090; 0,0270], pHolm = 0,0018.

## Đối chứng ngoài — NanoBEIR-vi (50 truy vấn)
Artifact: `backend/data/eval/search-eval-nanobeir-vi.json`.

| Phương pháp | nDCG@10 | Recall@10 | MRR@10 |
|---|---:|---:|---:|
| BM25 | 0,8838 | 0,9387 | 0,8950 |
| Dense | 0,9964 | 1,0000 | 1,0000 |
| RRF tĩnh | 0,9480 | 0,9960 | 0,9487 |
| RRF động | 0,9480 | 0,9960 | 0,9487 |
| RRF trọng số | 0,9679 | 1,0000 | 0,9689 |

Ghi chú: đây là tập tài liệu ngắn tiếng Việt; dense-only là ablation thành phần, còn trong họ fusion thì RRF trọng số > RRF tĩnh/BM25.

## Tải đơn lẻ và tải tăng dần
- Nguồn: `single-load.json`, `load-test-stages.json`, `load-test.json`.
- Tải đơn lẻ qua web HTTPS: p50 6,24–14,88 ms; p95 8,92–34,66 ms; 0 lỗi trên 120 lượt đo.
- Tải tăng dần (k6, mỗi mốc 8 giây): 20 VU → 95,87 req/s, p95 6,39 ms; 50 VU → 237,26 req/s, p95 10,43 ms; 100 VU → 476,14 req/s, p95 17,54 ms; 200 VU → 796,74 req/s, p95 120,93 ms; 0% lỗi.