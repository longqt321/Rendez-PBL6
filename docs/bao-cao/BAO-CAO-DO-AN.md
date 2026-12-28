# BÁO CÁO ĐỒ ÁN

**TRƯỜNG ĐẠI HỌC BÁCH KHOA – ĐẠI HỌC ĐÀ NẴNG**
**KHOA CÔNG NGHỆ THÔNG TIN**

**ĐỀ TÀI:** XÂY DỰNG MẠNG XÃ HỘI KHÁM PHÁ ĐỊA ĐIỂM TẠI ĐÀ NẴNG TÍCH HỢP TÌM KIẾM KHÔNG DẤU VÀ GỢI Ý CÁ NHÂN HOÁ

| Thuộc tính | Thông tin |
|---|---|
| Sinh viên thực hiện | Trần Đức Long |
| | Phan Thị Thảo Tiên |
| Mã số sinh viên | 【cần thông tin: MSSV Trần Đức Long】 |
| | 【cần thông tin: MSSV Phan Thị Thảo Tiên】 |
| Lớp | 23T_Nhat1 |
| | 23T_Nhat2 |
| Chuyên ngành | Công nghệ Thông tin |
| Giảng viên hướng dẫn | TS. Võ Đức Hoàng |
| Năm học | 2026 – 2027 |

**Đà Nẵng, tháng 12 năm 2026**



## PHIẾU GIAO NHIỆM VỤ ĐỒ ÁN

*(Trang dành cho Phiếu giao nhiệm vụ đồ án có xác nhận của Khoa và Giảng viên hướng dẫn khi đóng quyển theo mẫu quy chuẩn của Trường Đại học Bách khoa – Đại học Đà Nẵng.)*



## LỜI CAM ĐOAN

Nhóm sinh viên xin cam đoan toàn bộ nội dung, mã nguồn hệ thống, sơ đồ thiết kế và số liệu thực nghiệm trình bày trong báo cáo đồ án này là kết quả nghiên cứu và triển khai thực tế của nhóm dưới sự hướng dẫn của TS. Võ Đức Hoàng. Các tài liệu tham khảo, thư viện mã nguồn mở và bộ dữ liệu đối chứng được sử dụng đều được trích dẫn đầy đủ, trung thực theo chuẩn IEEE trong danh mục tài liệu tham khảo.

**Nhóm sinh viên thực hiện**

Trần Đức Long — Phan Thị Thảo Tiên



## LỜI CẢM ƠN

Đồ án này là kết quả của một học kỳ làm việc nghiêm túc của nhóm. Để hoàn thành báo cáo, nhóm đã nhận được sự hướng dẫn, góp ý và động viên từ nhiều người.

Trước hết, nhóm xin bày tỏ lòng biết ơn sâu sắc đến TS. Võ Đức Hoàng, người trực tiếp hướng dẫn, định hướng phương pháp nghiên cứu và chỉ ra những điểm còn thiếu trong quá trình thực hiện. Những nhận xét của thầy giúp nhóm nhìn rõ giới hạn của sản phẩm và điều chỉnh cách đánh giá kết quả một cách khách quan hơn.

Nhóm cũng xin cảm ơn quý thầy cô Khoa Công nghệ Thông tin, Trường Đại học Bách khoa – Đại học Đà Nẵng đã truyền đạt kiến thức nền tảng trong suốt những năm học, và cảm ơn các giảng viên chấm đồ án đã dành thời gian đọc và góp ý cho báo cáo này.

Cuối cùng, nhóm xin cảm ơn bạn bè đã chia sẻ tài liệu, góp ý về giao diện và hỗ trợ kiểm thử. Nhóm cũng muốn ghi nhận nỗ lực của chính mình: những buổi làm việc kéo dài, những lần sửa đi sửa lại, và quyết định chẩn đoán tới nguyên nhân gốc thay vì chấp nhận kết quả đầu tiên.

Dù đã cố gắng, báo cáo khó tránh khỏi thiếu sót. Nhóm mong nhận được góp ý để hoàn thiện hơn.



## TÓM TẮT

Đồ án xây dựng mạng xã hội khám phá địa điểm tại Đà Nẵng (Rendez), phục vụ riêng địa bàn Đà Nẵng với tập dữ liệu **1.729 địa điểm** thuộc 7 hạng mục trên 12 địa bàn (phường/xã) theo địa giới hành chính 2025. Trên cơ sở dữ liệu hiện hành có 1.728 địa điểm đã công bố, 1.564 địa điểm có ảnh thật nội bộ (90,5%; lưu cục bộ kèm biến thể WebP), 1.535 địa điểm có giờ mở cửa (88,8%), 449 địa điểm có mô tả dài hơn 50 ký tự (26,0%), 1.728/1.728 địa điểm đã công bố có vector nhúng 1024 chiều (1 bản ghi chưa công bố nằm ngoài phạm vi kiểm toán vector) và tối đa 192 đánh giá mẫu theo seed (12 đánh giá nền và 180 đánh giá demo khi bật `SEED_RICH_DEMO=true`). Phân bố hạng mục gồm quán ăn 798, cà phê 486, quán bar 119, ăn vặt 104, tiệm bánh 102, tráng miệng 71 và giải trí 49. Hệ thống thiết kế theo mô hình monorepo tách lớp rõ ràng: ứng dụng người dùng cuối cô lập hoàn toàn với Cổng quản trị; tầng dịch vụ API tổ chức theo 15 router module cùng điểm kiểm tra sức khỏe `/healthz`; tầng lưu trữ PostgreSQL chuẩn hóa 3NF gồm 38 model và 14 enum kết hợp tìm kiếm vector `halfvec(1024)` với chỉ mục HNSW; lập lịch 4 tác vụ nền bằng `croner` kèm khóa tư vấn PostgreSQL trong một tiến trình Bun đơn; và luồng đồng bộ thời gian thực qua Server-Sent Events (SSE). Ảnh được lưu cục bộ với URL tải lên ký HMAC-SHA256 có thời hạn 600 giây và làm sạch bằng `sharp`; hạ tầng đóng gói bằng Docker Compose, trong đó `compose.yaml` dùng cho phát triển và `deploy/compose.prod.yml` dùng Caddy cho production.

Trọng tâm trí tuệ nhân tạo của đồ án gồm mô hình xếp hạng nhẹ **PR-STEM** cho cold-start và cá nhân hóa, **Taste Profile** lưu trong trường JSON `users.taste_prefs`, và thuật toán tổng hợp gu nhóm **LAGA** cho phòng nhóm cộng tác. PR-STEM là một mô hình tuyến tính băm đặc trưng duy nhất với số chiều $D = 8192$, hạng 0, 24.578 tham số, tệp trọng số 179.735 byte, dùng trọng số IDF (`idf = true`) và tắt chuẩn hóa độ dài (`lengthNorm = false`). Trên tập đánh giá giữ lại, PR-STEM đạt recall@10 = 0,2017, nDCG@10 = 0,1507, MRR@10 = 0,2042 và coverage@10 = 0,1971, vượt baseline tốt nhất `tfidf_content_cosine` trên ba chỉ số xếp hạng chính: chênh lệch nDCG@10 = $+0{,}0249$ với khoảng tin cậy 95% $[0{,}0156;\, 0{,}0345]$, $p_{\text{Holm}} = 0{,}0015$; MRR@10 = $+0{,}0429$, $[0{,}0267;\, 0{,}0595]$, $p_{\text{Holm}} = 0{,}0015$; recall@10 = $+0{,}0126$, $[0{,}0007;\, 0{,}0245]$, $p_{\text{Holm}} = 0{,}0342$. Quy trình gợi ý kết hợp hồ sơ gu khai báo, độ thuộc hạt giống từ `interaction_events` trong cửa sổ 90 ngày (bán rã 30 ngày, tối đa 50 hạt giống, Rocchio $\beta = 0{,}5$), nội dung vector và cụm HNSW, tín hiệu ngữ cảnh (khoảng cách $0{,}12\,e^{-d/4}$, đang mở cửa $+0{,}08$, khung giờ trong ngày), phạt số lần hiển thị $0{,}88^{\min(\text{imp},5)}$, tín hiệu đồ thị **Hetero-LightGCN** cộng $0{,}22\,gScore$ và đa dạng hóa MMR với $\lambda = 0{,}75$, trần 3 địa điểm/hạng mục. Khi không có tín hiệu cá nhân, hệ thống dùng bộ xếp hạng dự phòng xác suất trên SQL: Bayesian 0,50 (tiên nghiệm 3,8, $m = 10$), siêu dữ liệu 0,30, độ mới 0,15 và nhiễu tất định 0,05. Với nhóm đi chung, LAGA chấm điểm mỗi ứng viên bằng percentile hạng thành viên tốt nhất, $\text{score}_{\text{LAGA}}(p) = \max_i \text{rank}_i(p)$; trọng số học trên validation chọn `rank_max = 1,0`. Trên 500 nhóm kiểm thử, LAGA đạt recall@10 = 0,1571, nDCG@10 = 0,2053, MRR@10 = 0,4580, vượt gộp vector trung bình (0,1404/0,1820/0,4296) và Nash thích ứng (0,1437/0,1875/0,4445).

Trục truy xuất thông tin được hiện thực bằng **tìm kiếm lai ghép** chạy song song các nhánh lexical/FTS, ngữ nghĩa dense `Xenova/bge-m3` 1024 chiều lưu `halfvec` (ngưỡng cosine 0,62; dự phòng dense ≤ 0,45), khớp tên chính xác/tiền tố/token/mờ, suy luận cấu trúc và hợp nhất RRF có trọng số theo trạng thái định danh với $k = \max(10, \lfloor 2\sqrt{N} \rfloor) = 83$ trên 1.729 địa điểm. Trên artifact baseline tìm kiếm đóng băng gồm 344 truy vấn (ghi nhận 2026-12-11), bốn cấu hình đạt lần lượt: Khớp từ khoá P@5 = 0,557, nDCG@10 = 0,615; Khớp ngữ nghĩa 0,585/0,694; Hợp nhất 2 nhánh 0,595/0,711; **Tìm kiếm lai ghép đầy đủ 0,638/0,791** (R@10 = 0,746, MRR = 0,765, p95 = 117 ms). Phân hệ quản trị gồm đúng 5 tab (Tổng quan, Báo cáo, Đề xuất quán, Địa điểm, Người dùng) cùng 5 nhóm API tương ứng; bản ghi kiểm toán lưu nội bộ trong bảng `audit_logs` và chỉ số vận hành là ảnh chụp trong tab Tổng quan (HDR histogram, độ trễ vòng lặp sự kiện, cầu dao ngắt mạch, bộ đếm bảo mật). Bộ kiểm thử bốn tầng gồm 4 tệp lược đồ (23/23 ca), 54/54 tệp backend đạt, 56 tệp frontend (246/246 ca) và 23 tệp Playwright đầu cuối (53/53 ca). Rendez chỉ triển khai tại Đà Nẵng; dữ liệu địa điểm đa thành phố chỉ dùng làm benchmark huấn luyện/đánh giá và Đà Nẵng giữ vai trò thành phố chưa có tương tác trong giao thức cold-start.

**Từ khoá:** tìm kiếm lai ghép, tìm kiếm ngữ nghĩa, xử lý ngôn ngữ tự nhiên tiếng Việt, cold-start, PR-STEM, Taste Profile, LAGA, PostgreSQL, phòng nhóm đa tiêu chí, kiểm thử theo tính chất.



## ABSTRACT

This project builds Rendez, a place-discovery social network serving Da Nang exclusively over a curated corpus of **1,729 venues** across 7 categories and 12 administrative wards under the 2025 boundary scheme. The live database contains 1,728 published venues, 1,564 with locally hosted photos (90.5%), 1,535 with opening hours (88.8%), 449 with descriptions longer than 50 characters (26.0%), 1,728/1,728 published venues with 1024-dimensional embeddings (the single unpublished record is outside the vector audit), and up to 192 seeded sample reviews (12 base plus 180 rich-demo reviews when `SEED_RICH_DEMO=true`; the runtime count depends on that flag). The architecture is a layered monorepo separating the consumer application from a dedicated admin portal, exposes 15 router modules plus `/healthz`, stores data in a 3NF PostgreSQL schema of 38 models and 14 enums with `halfvec(1024)` HNSW vectors, schedules four background jobs through `croner` and PostgreSQL advisory locks inside one Bun process, and streams real-time updates over Server-Sent Events. Media is stored locally through HMAC-SHA256 signed upload URLs valid for 600 seconds with `sharp` sanitisation; `compose.yaml` runs the development stack while `deploy/compose.prod.yml` fronts production with Caddy.

The AI core consists of **PR-STEM**, a single lightweight ranking model for cold-start and personalisation, a JSON **Taste Profile** stored in `users.taste_prefs`, and **LAGA** (Learned Adaptive Group Aggregation) for collaborative rooms. PR-STEM has `D = 8192`, rank 0, 24,578 parameters, a 179,735-byte weight file, `idf = true` and `lengthNorm = false`. On the held-out evaluation it reaches recall@10 = 0.2017, nDCG@10 = 0.1507, MRR@10 = 0.2042 and coverage@10 = 0.1971, outperforming the strongest baseline `tfidf_content_cosine` on the three main ranking metrics: nDCG@10 delta +0.0249, 95% CI [0.0156, 0.0345], $p_{\text{Holm}} = 0.0015$; MRR@10 +0.0429, [0.0267, 0.0595], $p_{\text{Holm}} = 0.0015$; recall@10 +0.0126, [0.0007, 0.0245], $p_{\text{Holm}} = 0.0342$. The production recommender blends declared taste, 90-day affinity with a 30-day half-life and up to 50 seeds (Rocchio $\beta = 0.5$), embedding clusters over HNSW, contextual signals ($0.12\,e^{-d/4}$ distance, $+0.08$ open-now, daypart boost), impression decay $0.88^{\min(\text{imp},5)}$, a Hetero-LightGCN score weighted by $0.22$, and MMR diversity with $\lambda = 0.75$ and a cap of 3 venues per category. Without personal signals, a SQL probabilistic fallback scores Bayesian rating 0.50 (prior 3.8, $m = 10$), metadata completeness 0.30, recency 0.15 and deterministic jitter 0.05. LAGA aggregates member satisfaction by the best member percentile rank, $\text{score}_{\text{LAGA}}(p) = \max_i \text{rank}_i(p)$, with validation-selected `rank_max = 1.0`. On 500 test groups LAGA reaches recall@10 = 0.1571, nDCG@10 = 0.2053 and MRR@10 = 0.4580, outperforming average-vector aggregation (0.1404/0.1820/0.4296) and adaptive Nash (0.1437/0.1875/0.4445).

Retrieval uses **hybrid search** over parallel lexical/FTS streams, dense `Xenova/bge-m3` 1024-dimensional `halfvec` retrieval (cosine distance threshold 0.62, dense fallback ≤ 0.45), exact/prefix/token/fuzzy name matching and structured intent, fused by weighted RRF with $k = \max(10, \lfloor 2\sqrt{N} \rfloor) = 83$ for 1,729 venues. On the frozen 344-query benchmark baseline (recorded 2026-12-11), Lexical reaches P@5 0.557 and nDCG@10 0.615, Semantic 0.585/0.694, two-branch fusion 0.595/0.711, and **full hybrid search 0.638/0.791** (R@10 0.746, MRR 0.765, p95 117 ms). The admin portal exposes exactly five tabs (Overview, Reports, Submissions, Places, Users) backed by five API groups; audit entries are persisted internally in `audit_logs` and operational metrics are rendered as a snapshot in the Overview tab (HDR histogram, event-loop delay, circuit breakers, security counters). The four-tier test suite covers 4 schema files (23/23 cases), 54/54 backend test files passing, 56 frontend files (246/246 cases) and 23 Playwright end-to-end files (53/53 cases). Rendez is deployed for Da Nang only; multi-city POI data serve strictly as a training/evaluation benchmark and Da Nang plays the role of an unseen city without interactions in the cold-start protocol.

**Keywords:** hybrid search, semantic search, Vietnamese NLP, cold-start, PR-STEM, Taste Profile, LAGA, PostgreSQL, collaborative rooms, property-based testing.

## MỤC LỤC

| Mục | Nội dung |
|---|---|
| | Phiếu giao nhiệm vụ đồ án |
| | Lời cam đoan |
| | Lời cảm ơn |
| | Tóm tắt |
| | Abstract |
| | Danh mục các từ viết tắt |
| | Thuật ngữ |
| | Danh mục bảng biểu |
| | Danh mục hình vẽ, sơ đồ |
| **CHƯƠNG 1** | **Giới thiệu đề tài** |
| 1.1 | Đặt vấn đề |
| 1.2 | Mục tiêu |
| 1.3 | Đối tượng sử dụng |
| 1.4 | Phạm vi |
| 1.5 | Phương pháp thực hiện |
| 1.6 | Đóng góp của đồ án |
| 1.7 | Bố cục báo cáo |
| **CHƯƠNG 2** | **Cơ sở lý thuyết và công nghệ** |
| 2.1 | Công nghệ nền tảng |
| 2.2 | Lựa chọn công nghệ |
| 2.3 | Cơ sở lý thuyết |
| **CHƯƠNG 3** | **Phân tích và thiết kế hệ thống** |
| 3.1 | Yêu cầu chức năng |
| 3.2 | Yêu cầu phi chức năng |
| 3.3 | Use case |
| 3.4 | Kiến trúc hệ thống |
| 3.5 | Luồng tương tác |
| 3.6 | Thiết kế thuật toán và phân hệ trí tuệ nhân tạo |
| 3.7 | Thiết kế dữ liệu và quy trình chuẩn hóa corpus |
| 3.8 | Thiết kế giao diện |
| 3.9 | Thiết kế bảo mật |
| 3.10 | Thiết kế các phân hệ mở rộng và vận hành |
| **CHƯƠNG 4** | **Cài đặt và thử nghiệm** |
| 4.1 | Môi trường cài đặt và đo lường |
| 4.2 | Các module đã cài đặt |
| 4.3 | Xử lý kỹ thuật quan trọng |
| 4.4 | Kiểm thử chức năng, biên và tương tranh |
| 4.5 | Đánh giá hiệu năng và độ chính xác |
| 4.6 | Ảnh giao diện hệ thống tiêu biểu |
| **CHƯƠNG 5** | **Kết luận và hướng phát triển** |
| 5.1 | Kết luận |
| 5.2 | Hạn chế |
| 5.3 | Hướng phát triển |
| | **Tài liệu tham khảo** |
| | **Phụ lục A:** Danh mục API endpoint và đặc tả giao diện lập trình |
| | **Phụ lục B:** Đặc tả chi tiết các use case mở rộng |
| | **Phụ lục C:** Chi tiết lược đồ cơ sở dữ liệu và các sơ đồ ERD phân rã theo miền |
| | **Phụ lục D:** Toàn bộ ảnh chụp các màn hình phụ trợ của hệ thống |



## DANH MỤC CÁC TỪ VIẾT TẮT

| Từ viết tắt | Tiếng Anh | Ý nghĩa |
|---|---|---|
| AAD | Additional Authenticated Data | Dữ liệu xác thực bổ sung trong mã hóa AEAD |
| API | Application Programming Interface | Giao diện lập trình ứng dụng |
| bge-m3 | BGE M3-Embedding | Mô hình nhúng đa ngữ đa chi tiết |
| BVA | Boundary Value Analysis | Phân tích giá trị biên trong kiểm thử |
| CAS | Compare-And-Swap | Cập nhật có kiểm tra giá trị kỳ vọng |
| CF | Collaborative Filtering | Lọc cộng tác |
| EP | Equivalence Partitioning | Phân vùng tương đương trong kiểm thử |
| ERD | Entity-Relationship Diagram | Sơ đồ thực thể liên kết |
| FTS | Full-Text Search | Tìm kiếm toàn văn |
| HDR | High Dynamic Range | Histogram động cao dùng đo phân vị độ trễ |
| HKDF | HMAC-based Key Derivation Function | Hàm dẫn xuất khóa dựa trên HMAC |
| HNSW | Hierarchical Navigable Small World | Cấu trúc chỉ mục tìm kiếm lân cận gần đúng |
| FR | Functional Requirement | Yêu cầu chức năng |
| IDOR | Insecure Direct Object Reference | Lỗi truy cập trực tiếp đối tượng không kiểm tra quyền |
| IDF | Inverse Document Frequency | Nghịch tần suất tài liệu |
| IRV | Instant-Runoff Voting | Phương thức bỏ phiếu xếp hạng loại trừ dần |
| LAGA | Learned Adaptive Group Aggregation | Thuật toán tổng hợp gu nhóm thích ứng |
| MMR | Maximal Marginal Relevance | Đa dạng hóa ứng viên theo mức liên quan biên |
| NFR | Non-Functional Requirement | Yêu cầu phi chức năng |
| ONNX | Open Neural Network Exchange | Định dạng trao đổi mô hình máy học |
| p50, p95 | 50th, 95th percentile | Phân vị 50, phân vị 95 |
| PBT | Property-Based Testing | Kiểm thử theo tính chất bằng sinh dữ liệu ngẫu nhiên |
| PR-STEM | Personalised Ranking with Sparse Token Embedding Model | Mô hình xếp hạng nhẹ cho cold-start và cá nhân hóa |
| RBAC | Role-Based Access Control | Kiểm soát truy cập dựa trên vai trò |
| RRF | Reciprocal Rank Fusion | Hợp nhất xếp hạng nghịch đảo |
| SSE | Server-Sent Events | Sự kiện do máy chủ đẩy xuống |
| SSRF | Server-Side Request Forgery | Tấn công giả mạo yêu cầu từ phía máy chủ |
| TLS | Transport Layer Security | Bảo mật tầng truyền tải |
| TOCTOU | Time-of-Check to Time-of-Use | Điều kiện tranh chấp giữa bước kiểm tra và bước sử dụng |

## THUẬT NGỮ

| Tiếng Anh | Cách dùng trong báo cáo | Ý nghĩa |
|---|---|---|
| cold-start | cold-start | Gợi ý khi chưa có dữ liệu tương tác |
| container | container | Đơn vị đóng gói cô lập tài nguyên |
| endpoint | điểm cuối API (endpoint) | Điểm truy cập API, định danh bởi phương thức HTTP và đường dẫn |
| framework | bộ khung (framework) | Bộ khung định tuyến và thư viện cho ứng dụng web |
| idempotency | khóa lũy đẳng | Thao tác lặp nhiều lần không đổi kết quả |
| reverse proxy | proxy ngược | Máy chủ trung gian nhận yêu cầu từ mạng ngoài, chuyển vào nội bộ |
| runtime | môi trường chạy (runtime) | Nền tảng chạy mã phía máy chủ |
| smoothing constant | hằng số làm mịn | Hằng số $k$ trong công thức RRF, tránh chia cho 0 |



## DANH MỤC BẢNG BIỂU

| Số hiệu | Tên bảng |
|---|---|
| Bảng 1.1 | So sánh Rendez với các ứng dụng người dùng đang dùng |
| Bảng 1.2 | Phạm vi thực hiện của đồ án |
| Bảng 2.1 | So sánh phương án lập lịch tác vụ nền |
| Bảng 2.2 | So sánh phương án tìm kiếm văn bản |
| Bảng 2.3 | Thư viện chuẩn cộng đồng thay thế mã tự viết theo nguyên tắc Package-First |
| Bảng 3.1 | Yêu cầu chức năng (25 yêu cầu trong phạm vi bảo vệ) |
| Bảng 3.2 | Yêu cầu phi chức năng |
| Bảng 3.3 | Đặc tả use case tổng hợp (20 use case) |
| Bảng 3.4 | Đặc tả use case Tìm kiếm địa điểm (UC-05) |
| Bảng 3.5 | Đặc tả use case Đăng bài và phát hiện địa điểm (UC-08) |
| Bảng 3.6 | Đặc tả use case Đánh giá 4 mức và bình chọn hữu ích (UC-10) |
| Bảng 3.7 | Đặc tả use case Phòng nhóm cộng tác và xếp hạng tiêu chí (UC-14) |
| Bảng 3.8 | Trọng số các chế độ bằng chứng định danh của hệ thống tìm kiếm |
| Bảng 3.9 | Thành phần Taste Profile và giới hạn hợp lệ |
| Bảng 3.10 | Siêu tham số và cấu trúc mô hình PR-STEM |
| Bảng 3.11 | Tổng hợp các nhóm bảng dữ liệu theo miền nghiệp vụ (38 bảng, 9 miền) |
| Bảng 3.12 | Thống kê phân bố và độ phủ siêu dữ liệu trên cơ sở dữ liệu hiện hành (1.729 địa điểm) |
| Bảng 3.13 | Thiết kế bảo mật theo lớp tấn công |
| Bảng 4.1 | Môi trường cài đặt và đo lường |
| Bảng 4.2 | Danh mục phân hệ đã cài đặt |
| Bảng 4.3 | Xử lý kỹ thuật quan trọng và kết quả kiểm chứng |
| Bảng 4.4 | Tổng hợp kết quả bộ kiểm thử tự động theo 4 tầng |
| Bảng 4.5 | Ca kiểm thử tiêu biểu (7 cột chuẩn) và các lỗi thực tế phát hiện được |
| Bảng 4.6 | Thời gian phản hồi ở mức tải đơn lẻ |
| Bảng 4.7 | Kết quả kiểm thử tải tăng dần bằng k6 (mỗi mức 8 giây) |
| Bảng 4.8 | Độ chính xác tìm kiếm trên tập nội bộ đóng băng (344 truy vấn) |
| Bảng 4.9 | Kiểm định ý nghĩa thống kê Bootstrap hiệu chỉnh Holm trên tập nội bộ |
| Bảng 4.10 | Độ chính xác tìm kiếm trên benchmark ngoài NanoBEIR-vi |
| Bảng 4.11 | Kết quả gợi ý của mô hình PR-STEM so với các baseline |
| Bảng 4.12 | Kết quả tổng hợp gu nhóm của LAGA so với các baseline |
| Bảng 4.13 | Kết quả ngoài miền của tín hiệu đồ thị Hetero-LightGCN trên MovieLens-1M |
| Bảng 5.1 | Đối chiếu mục tiêu và kết quả |
| Bảng A.1 | Danh mục các nhóm API endpoint của hệ thống (15 router module) |
| Bảng A.2 | Đặc tả chi tiết API Tìm kiếm và lọc địa điểm |
| Bảng A.3 | Đặc tả chi tiết API Đăng bài và kích hoạt phát hiện địa điểm |
| Bảng A.4 | Đặc tả chi tiết API Áp dụng đề xuất phòng nhóm thời gian thực |
| Bảng B.2 | Đặc tả use case Đề xuất địa điểm mới từ cộng đồng (UC-18) |
| Bảng B.3 | Đặc tả use case Kiểm duyệt và xử lý đề xuất quản trị (UC-19) |
| Bảng C.1 | Mô tả cấu trúc chi tiết bảng Địa điểm (`places`) |
| Bảng C.2 | Tổng hợp 14 kiểu liệt kê (Enum) trong cơ sở dữ liệu |



## DANH MỤC HÌNH VẼ, SƠ ĐỒ

| Số hiệu | Tên hình |
|---|---|
| Hình 2.1 | Kim tự tháp kiểm thử tự động 4 tầng của hệ thống Rendez |
| Hình 3.1 | Sơ đồ use case tổng thể |
| Hình 3.2 | Sơ đồ kiến trúc triển khai hệ thống |
| Hình 3.3 | Biểu đồ tuần tự luồng tìm kiếm địa điểm lai ghép |
| Hình 3.4 | Biểu đồ tuần tự luồng đăng bài và tác vụ phát hiện địa điểm nền |
| Hình 3.5 | Biểu đồ tuần tự luồng bình chọn nhóm thời gian thực (SSE) |
| Hình 3.6 | Biểu đồ tuần tự luồng lưu ảnh cục bộ qua URL có chữ ký HMAC |
| Hình 3.7 | Biểu đồ tuần tự luồng khai báo Taste Profile |
| Hình 3.8 | Biểu đồ tuần tự luồng đề xuất địa điểm mới và kiểm duyệt quản trị |
| Hình 3.9 | Biểu đồ trạng thái vòng đời một đề xuất trong phòng bình chọn |
| Hình 3.10 | Biểu đồ hoạt động luồng tìm kiếm địa điểm lai ghép |
| Hình 3.11 | Biểu đồ hoạt động luồng đăng bài và phát hiện địa điểm |
| Hình 3.12 | Sơ đồ lớp các lớp miền nghiệp vụ chính |
| Hình 3.13 | Sơ đồ thực thể liên kết cốt lõi theo miền nghiệp vụ |
| Hình 3.14 | Sơ đồ điều hướng tách biệt giữa Ứng dụng người dùng và Cổng quản trị |
| Hình 3.15 | Biểu đồ trạng thái vòng đời phòng nhóm cộng tác |
| Hình 3.16 | Luồng ưu tiên định vị và đồng bộ GPS mã hóa AES-256-GCM |
| Hình 3.17 | Luồng chỉ số vận hành nội bộ tới tab Tổng quan của Cổng quản trị |
| Hình 3.18 | Quy trình gợi ý cá nhân hóa PR-STEM và phòng nhóm LAGA |
| Hình 3.19 | Kiến trúc proxy bản đồ có bộ nhớ đệm và chịu lỗi |
| Hình 3.20 | Biểu đồ tuần tự sinh thẻ xem trước Open Graph |
| Hình 3.21 | Kiến trúc lược đồ dùng chung và chống trùng lặp ghi |
| Hình 3.22 | Tác vụ nền định kỳ với croner và khóa tư vấn PostgreSQL |
| Hình 4.1 | Biểu đồ độ chính xác tại 5 trên tập truy vấn nội bộ đóng băng |
| Hình 4.2 | Kết quả PR-STEM so với baseline trên tập đánh giá giữ lại |
| Hình 4.3 | Màn hình Đăng nhập với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà |
| Hình 4.4 | Màn hình Đăng ký tài khoản mới và chấp thuận Điều khoản sử dụng |
| Hình 4.5 | Màn hình Khám phá địa điểm với dải gợi ý, chip danh mục và nút Bộ lọc (địa bàn, mức giá, sắp xếp) ghi lên URL |
| Hình 4.6 | Màn hình Bản đồ cụm địa điểm đồng bộ điều kiện lọc |
| Hình 4.7 | Màn hình Chi tiết địa điểm kèm giờ mở cửa, đánh giá 4 mức và bản đồ thu nhỏ |
| Hình 4.8 | Bảng tin cộng đồng kèm khung soạn bài và bài đăng gắn thẻ địa điểm |
| Hình 4.9 | Phòng nhóm cộng tác 1 màn hình với xếp hạng ứng viên, bình chọn nhanh và điểm trung tâm |
| Hình 4.10 | Cổng quản trị độc lập (`/admin`) — Tab Tổng quan vận hành |
| Hình C.1 | Sơ đồ ERD phân rã miền Tài khoản và Kiểm toán |
| Hình C.2 | Sơ đồ ERD phân rã miền Phòng nhóm cộng tác và Bỏ phiếu |
| Hình C.3 | Sơ đồ ERD phân rã miền Cộng đồng, Đánh giá 4 mức, Bộ sưu tập, Báo cáo, Thông báo và Đề xuất quán |
| Hình D.1 – Hình D.24 | Toàn bộ ảnh chụp 24 màn hình phụ trợ (Phụ lục D) |

*(Số trang cập nhật tự động theo trường danh mục khi kết xuất trên Word/Google Docs.)*



# CHƯƠNG 1: GIỚI THIỆU ĐỀ TÀI

## 1.1. Đặt vấn đề

Rendez hướng đến giới trẻ và các cặp đôi ở Đà Nẵng, những người thường xuyên đi chơi và chọn địa điểm theo từng cuộc hẹn. Tên ứng dụng lấy từ chữ *rendezvous* trong tiếng Pháp, nghĩa là cuộc hẹn đã hứa. Với nhóm người dùng này, mỗi lần ra ngoài là một lần chọn bối cảnh cho cuộc hẹn: quán yên tĩnh để trò chuyện, chỗ ngoài trời hướng biển, hay một địa điểm mới để đổi không khí.

Để chọn địa điểm, người dùng hiện dùng ba loại ứng dụng: bản đồ, nền tảng đánh giá ẩm thực và mạng xã hội video. Mỗi loại mạnh ở một lĩnh vực riêng, nhưng không loại nào chuyên biệt cho việc gợi ý địa điểm đi chơi, đi ăn. Bảng 1.1 so sánh bốn ứng dụng theo năm tiêu chí quan trọng nhất với người đi hẹn.

**Bảng 1.1: So sánh Rendez với các ứng dụng người dùng đang dùng**

| Tiêu chí | Google Maps | Foody | TikTok | Rendez |
|---|---|---|---|---|
| Định hướng chính | Bản đồ, chỉ đường | Đồ ăn, đánh giá quán | Video ngắn giải trí | Gợi ý địa điểm đi chơi, đi ăn |
| Tìm kiếm theo ý định (ngữ nghĩa) | Yếu, chủ yếu khớp từ khoá | Yếu, chủ yếu khớp từ khoá | Không có | Có, nhánh ngữ nghĩa và nhánh suy luận thuộc tính |
| Gợi ý cá nhân hoá | Gần như không | Yếu | Có, nhưng không gắn với địa điểm cụ thể | Có, xử lý được cold-start |
| Xem khoảng cách, vị trí tức thì | Có, là thế mạnh của bản đồ | Phải tra thêm bản đồ | Phải tra thêm bản đồ | Có bản đồ tích hợp |
| Thông tin cộng đồng gắn địa điểm | Yếu | Có đánh giá, ít cập nhật | Phong phú nhưng rời rạc, khó tra cứu | Có, bài đăng gắn với địa điểm |

Ba ứng dụng trên mỗi cái mạnh ở một lĩnh vực nhưng không chuyên biệt cho gợi ý địa điểm. Google Maps chuyên về bản đồ và chỉ đường, không phải gợi ý địa điểm. Foody chuyên về đồ ăn. TikTok chuyên về video ngắn giải trí, có nhắc đến địa điểm đi ăn, đi chơi nhưng đó không phải chức năng chính. Không ứng dụng nào đáp ứng cùng lúc ba nhu cầu: hiểu ý định tìm kiếm, gợi ý được địa điểm mới chưa có đánh giá, và gắn thông tin cộng đồng với từng địa điểm. Rendez được xây dựng chuyên biệt cho ba nhu cầu này, trên tập dữ liệu thực tế tại Đà Nẵng gồm **1.729 địa điểm** thuộc 7 hạng mục trên 12 địa bàn (phường/xã) Đà Nẵng theo địa giới 2025, được tổng hợp từ tập biên tuyển web, Serper Maps và OpenStreetMap [17]. Rendez chỉ phục vụ địa bàn Đà Nẵng; dữ liệu địa điểm đa thành phố dùng để huấn luyện và đánh giá mô hình gợi ý chỉ đóng vai trò benchmark, trong đó Đà Nẵng là thành phố chưa có tương tác trong giao thức cold-start.

## 1.2. Mục tiêu

Từ ba nhu cầu trên, đồ án đặt năm mục tiêu. Mỗi mục tiêu gắn với một phép đo cụ thể để kết quả kiểm chứng được:

1. Xây dựng mạng xã hội địa điểm có đủ nghiệp vụ: tài khoản, bài đăng, đánh giá 4 mức, bộ sưu tập, thông báo và phòng nhóm cộng tác theo vị trí cùng Taste Profile.
2. Xây dựng thuật toán tìm kiếm hiểu ý định theo ngữ nghĩa, đồng thời chịu được tiếng Việt không dấu và lỗi gõ; đo bằng độ chính xác tại 5 trên tập truy vấn nội bộ đóng băng.
3. Xây dựng thuật toán gợi ý hoạt động khi chưa có lịch sử tương tác bằng mô hình PR-STEM kết hợp Taste Profile; đo bằng recall@10, nDCG@10, MRR@10 trên tập đánh giá giữ lại.
4. Xây dựng thuật toán tổng hợp gu nhóm LAGA cho phòng nhóm cộng tác; đo bằng recall@10, nDCG@10, MRR@10 trên 500 nhóm kiểm thử.
5. Xây dựng bộ kiểm thử tự động bốn tầng phủ toàn bộ yêu cầu chức năng, biên dữ liệu và tương tranh, kèm phép đo tải đơn lẻ trên cấu hình giới hạn tài nguyên.

Mục tiêu số hai là trọng tâm kỹ thuật. Năng lực hiểu ý định được hiện thực bằng hai cơ chế: một nhánh tìm kiếm ngữ nghĩa dựa trên biểu diễn vector của truy vấn, và một nhánh suy luận thuộc tính trích xuất ý định từ truy vấn tự do thành các nhãn có cấu trúc. Phần xử lý không dấu và lỗi gõ giúp truy vấn của người dùng trẻ vốn thường gõ vắn tắt và bỏ dấu vẫn được hiểu đúng trước khi bước vào giai đoạn suy luận ngữ nghĩa.

## 1.3. Đối tượng sử dụng

Hệ thống phục vụ năm nhóm tác nhân, phân biệt theo mức độ tham gia và đặc quyền thao tác:

- **Khách vãng lai:** Người chưa có tài khoản, vào để tìm địa điểm, xem bản đồ và xem chi tiết địa điểm. Nhóm này chiếm phần lớn lưu lượng và cần có kết quả ngay mà không phải đăng ký.
- **Thành viên:** Người đã có tài khoản, ngoài các thao tác của khách còn đăng bài, viết đánh giá, tạo bộ sưu tập, khai báo Taste Profile, gửi đề xuất địa điểm mới và nhận thông báo. Đây là nhóm tạo ra dữ liệu tương tác nuôi thuật toán gợi ý.
- **Khách trong phòng:** Người được mời vào một phòng nhóm bằng mã mời 6 ký tự để cùng đề xuất quán và tiêu chí cho một cuộc hẹn, không bắt buộc có tài khoản.
- **Quản trị viên:** Người vận hành hệ thống qua Cổng quản trị độc lập gồm 5 tab để xử lý báo cáo vi phạm, thẩm định đề xuất địa điểm mới, quản lý địa điểm, quản lý người dùng và theo dõi ảnh chụp chỉ số vận hành trong tab Tổng quan.
- **Hệ thống:** Thành phần tự động chạy 4 tác vụ nền bằng `croner` kèm khóa tư vấn PostgreSQL: phát hiện địa điểm trong bài đăng (`*/5 * * * *`), lưu trữ và phân vùng sự kiện (`0 4 * * *`), làm mới bộ đệm sở thích (`30 3 * * *`) và dọn dữ liệu xác thực hết hạn (`15 4 * * *`); hai hàm `enqueuePlaceDetect` và `enqueueEmbedPlace` chạy bất đồng bộ ngay trong tiến trình API.

Trong đó, giới trẻ và các cặp đôi là đối tượng chính mà Rendez hướng đến; các vai trò còn lại hỗ trợ hoàn thiện hệ sinh thái nội dung và bảo đảm chất lượng vận hành.

## 1.4. Phạm vi

Bảng 1.2 phân định rõ nội dung thực hiện và ngoài phạm vi thực hiện của đồ án.

**Bảng 1.2: Phạm vi thực hiện của đồ án**

| Trong phạm vi | Ngoài phạm vi |
|---|---|
| Dữ liệu 1.729 địa điểm thuộc 7 hạng mục tại 12 địa bàn Đà Nẵng (tổng hợp biên tuyển web, Serper Maps và OpenStreetMap [17]); dữ liệu POI đa thành phố chỉ dùng làm benchmark huấn luyện/đánh giá, Đà Nẵng giữ vai trò thành phố chưa có tương tác trong giao thức cold-start | Dữ liệu ngoài địa bàn Đà Nẵng |
| Giao diện web đáp ứng đa thiết bị (responsive) | Ứng dụng di động biên dịch gốc (native mobile) |
| Tài khoản email, mật khẩu và liên kết Google OAuth tùy chọn | Đăng nhập qua các mạng xã hội khác |
| Bài đăng, đánh giá 4 mức, bình luận, bộ sưu tập, thông báo SSE, Taste Profile và gợi ý cá nhân hóa bằng PR-STEM | Gọi thoại, gọi video trực tuyến |
| Phòng nhóm cộng tác bản đồ, tiêu chí, bỏ phiếu thời gian thực và tổng hợp gu nhóm LAGA | Đặt bàn và thanh toán trực tuyến |
| Tìm kiếm lai ghép đa nhánh và hợp nhất RRF động; Cổng quản trị 5 tab; lưu ảnh cục bộ ký HMAC; lập lịch 4 cron bằng croner | Hệ thống quảng cáo và khuyến mãi thương mại |
| Đóng gói vận hành trên một máy chủ giới hạn tài nguyên | Điều phối cụm nhiều máy chủ |

## 1.5. Phương pháp thực hiện

Đồ án thực hiện theo bốn bước:

1. Khảo sát chức năng, điểm mạnh và khoảng trống của các nền tảng khám phá địa điểm hiện có.
2. Thiết kế kiến trúc monorepo tách lớp, lược đồ dữ liệu chuẩn 3NF, tìm kiếm lai ghép và mô hình gợi ý PR-STEM cùng thuật toán tổng hợp gu nhóm LAGA.
3. Cài đặt hệ thống hai phía (frontend/backend/schema) và xây dựng bộ kiểm thử tự động bốn tầng.
4. Đo hiệu năng ở mức tải đơn lẻ và so sánh độ chính xác thuật toán trên tập nội bộ cùng các benchmark đối chứng công khai.

Công cụ chính gồm bốn nhóm: runtime Bun kết hợp framework Hono, cơ sở dữ liệu PostgreSQL 17 kèm các phần mở rộng tìm kiếm, nền tảng đóng gói Docker Compose, và công cụ kiểm thử tải k6 [11].

## 1.6. Đóng góp của đồ án

Đồ án có bốn loại đóng góp, mỗi loại gắn với một bằng chứng kiểm chứng được trong kho mã nguồn.

**1. Mô hình (model).** Đồ án đề xuất **PR-STEM**, một mô hình xếp hạng tuyến tính băm đặc trưng duy nhất cho cold-start và cá nhân hóa tại Đà Nẵng, cùng **Taste Profile** và thuật toán **LAGA** cho tổng hợp gu nhóm:

- **PR-STEM** dùng số chiều $D = 8192$, hạng 0, 24.578 tham số, tệp trọng số 179.735 byte, bật IDF và tắt chuẩn hóa độ dài; điểm logit phân rã thành ba số hạng prior (tiên nghiệm theo token), additive (trọng số riêng theo token có nhân IDF) và low-rank (hạng 0 nên bằng 0). Trên tập đánh giá giữ lại, mô hình đạt recall@10 = 0,2017, nDCG@10 = 0,1507, MRR@10 = 0,2042, coverage@10 = 0,1971 và vượt baseline tốt nhất `tfidf_content_cosine` có ý nghĩa thống kê trên cả ba chỉ số xếp hạng (nDCG@10 +0,0249, MRR@10 +0,0429, recall@10 +0,0126; $p_{\text{Holm}} \le 0{,}0342$).
- **Taste Profile** cho phép thành viên khai báo gu gồm 7 nhóm sở thích (`cafe`, `restaurant`, `street-food`, `bakery`, `bar`, `dessert`, `entertainment`), mức giá 1–3 và tối đa 6 địa bàn, lưu trong trường JSON `users.taste_prefs`, truy cập qua `GET/PUT /me/taste` và hiển thị tại banner onboarding và thẻ trong Cài đặt.
- **LAGA (Learned Adaptive Group Aggregation)** tổng hợp độ hài lòng của các thành viên bằng percentile hạng tốt nhất, $\text{score}_{\text{LAGA}}(p) = \max_i \text{rank}_i(p)$, trọng số học trên validation chọn `rank_max = 1,0`. Trên 500 nhóm kiểm thử, LAGA đạt recall@10 = 0,1571, nDCG@10 = 0,2053, MRR@10 = 0,4580, vượt gộp trung bình (0,1404/0,1820/0,4296) và Nash thích ứng (0,1437/0,1875/0,4445).

**2. Bộ dữ liệu (dataset).** Đồ án công bố một corpus **1.729 địa điểm F&B/nightlife Đà Nẵng** đã kiểm định hình học, phủ đủ 7 hạng mục và 12 địa bàn theo địa giới 2025, độ phủ toạ độ/giá 100%, ảnh thật nội bộ 90,5% (1.564/1.729) và 1.728/1.728 vector nhúng cho tập địa điểm đã công bố (bản ghi chưa công bố nằm ngoài phạm vi kiểm toán); kèm theo các bộ kiểm chuẩn đóng băng có mã băm SHA-256 cho tìm kiếm và gợi ý cùng một giao thức đánh giá đăng ký trước (`docs/RESEARCH-PROTOCOL.md`). Đây là bộ dữ liệu miền hẹp (một thành phố, tiếng Việt) mà các bộ chuẩn quốc tế như Yelp/MovieLens không bao phủ.

**3. Thực nghiệm (experiment).** Đồ án thực hiện các thực nghiệm tách train/validation/test theo trục thời gian, chọn siêu tham số trên validation và chấm test một lần: đánh giá tìm kiếm trên 344 truy vấn nội bộ đóng băng và benchmark ngoài NanoBEIR-vi; đánh giá PR-STEM trên tập giữ lại cùng thí nghiệm ngoài miền MovieLens-1M; đánh giá LAGA trên 500 nhóm kiểm thử. Kết quả được kiểm định bằng paired bootstrap 10.000 vòng kèm hiệu chỉnh Holm; số liệu được lấy trực tiếp từ các artifact đánh giá đang lưu trong `backend/data/eval/`.

**4. Hệ thống (system).** Đồ án hiện thực một hệ thống hoàn chỉnh chạy được trên một máy chủ giới hạn tài nguyên: monorepo ba không gian làm việc, cơ sở dữ liệu chuẩn hoá 3NF với `pgvector`/`halfvec(1024)` và chỉ mục HNSW, hệ thống tìm kiếm lai ghép nhiều nhánh có trọng số theo trạng thái định danh cùng RRF động, bộ phân tích truy vấn tiếng Việt dùng chung hai đầu, phòng nhóm cộng tác thời gian thực qua SSE, Cổng quản trị tách biệt 5 tab, lưu ảnh cục bộ ký HMAC, lập lịch 4 tác vụ nền bằng `croner`, và bộ kiểm thử tự động bốn tầng.

## 1.7. Bố cục báo cáo

Báo cáo gồm năm chương và bốn phụ lục:

- **Chương 1:** Trình bày bài toán, mục tiêu, đối tượng sử dụng, phạm vi, phương pháp thực hiện và **các đóng góp nghiên cứu** xếp theo bốn loại.
- **Chương 2:** Trình bày cơ sở lý thuyết về truy vấn thông tin, gợi ý cold-start, mô hình xếp hạng nhẹ PR-STEM và tổng hợp gu nhóm LAGA, thiết kế web/backend, kiểm thử và căn cứ lựa chọn công nghệ.
- **Chương 3:** Trình bày phân tích yêu cầu, đặc tả use case, kiến trúc triển khai, biểu đồ tương tác, thuật toán, lược đồ dữ liệu, giao diện và bảo mật.
- **Chương 4:** Trình bày môi trường cài đặt, danh mục module, các xử lý kỹ thuật trọng tâm, kết quả kiểm thử tự động bốn tầng, đánh giá hiệu năng và độ chính xác thuật toán, cùng ảnh giao diện tiêu biểu.
- **Chương 5:** Tổng kết kết quả đạt được, chỉ ra các hạn chế và định hướng phát triển tiếp theo.
- **Phụ lục A – D:** Lần lượt cung cấp danh mục API endpoint kèm đặc tả chi tiết, các đặc tả use case mở rộng, chi tiết cấu trúc bảng/enum và sơ đồ ERD phân rã, cùng trọn bộ ảnh chụp các màn hình phụ trợ.
# CHƯƠNG 2: CƠ SỞ LÝ THUYẾT VÀ CÔNG NGHỆ

## 2.1. Công nghệ nền tảng

- **Bun:** Runtime JavaScript và TypeScript phía máy chủ chạy máy chủ HTTP, bộ kiểm thử và trình quản lý gói trong một công cụ duy nhất [7]; API của Rendez chạy trên một tiến trình Bun đơn (`server.ts`) để giữ mô hình vận hành gọn.
- **Hono và Zod:** Hono là framework định tuyến HTTP chạy trên chuẩn Web [1], kết hợp cùng gói lược đồ `@rendez/schema` xây dựng trên Zod [6] để kiểm chứng đầu vào thống nhất cho cả frontend và backend theo từng miền nghiệp vụ.
- **PostgreSQL 17:** Hệ quản trị cơ sở dữ liệu quan hệ hỗ trợ giao dịch ACID, phân vùng bảng, chỉ mục GIN và hệ sinh thái phần mở rộng [4]. Đồ án dùng PostgreSQL làm kho lưu trữ chính cho toàn bộ dữ liệu nghiệp vụ chuẩn hóa 3NF, thực hiện lập lịch tác vụ nền bằng khóa tư vấn và làm kênh phát sự kiện nội bộ qua `LISTEN/NOTIFY`.
- **`unaccent`, `pg_trgm`, `pgvector` và `pg_stat_statements`:** `unaccent` đưa chuỗi tiếng Việt có dấu về dạng không dấu; `pg_trgm` lập chỉ mục GIN theo cụm ba ký tự chịu lỗi gõ; `pgvector` lưu vector 1024 chiều dạng `halfvec(1024)` sinh từ mô hình nhúng đa ngữ `Xenova/bge-m3` (tiết kiệm khoảng 50% RAM chỉ mục HNSW) và truy vấn lân cận cosine kèm `hnsw.iterative_scan`; `pg_stat_statements` thu thập số liệu truy vấn chậm phục vụ giám sát [4].
- **Prisma 7 và Kysely:** Prisma quản lý lược đồ cơ sở dữ liệu có kiểm soát phiên bản (migration) và các thao tác CRUD chuẩn [2]. Với các truy vấn đọc phức tạp nối nhiều bảng phân nhánh, hệ thống kết hợp Kysely cùng trình sinh kiểu tự động [28] để bảo đảm an toàn kiểu tĩnh và loại bỏ hoàn toàn SQL nối chuỗi thuần.
- **Redis 7:** Lưu bộ đếm giới hạn tốc độ phân tán, bộ đệm tạm (bao gồm `/places/recommended` cho cả khách và người dùng đăng nhập) và vị trí đồng bộ ngắn hạn.
- **Croner + khóa tư vấn PostgreSQL và ML Service (`bge-m3` int8):** Áp dụng triết lý **"Just Use Postgres"** để giữ hệ thống tinh gọn: API chạy trên một tiến trình Bun đơn (`server.ts`), tích hợp `croner` + `pg_try_advisory_lock` cho 4 tác vụ nền định kỳ (`place-detect`, `event-retention`, `refresh-affinity`, `auth-cleanup`), `POST /events` ghi batch trực tiếp vào `interaction_events`, và tách riêng dịch vụ suy luận **ML Service** (`ml-service/app.py` Python FastAPI + ONNX Runtime `int8`) để chạy offline 100%.
- **Better Auth:** Quản lý tài khoản, mật khẩu băm an toàn và phiên đăng nhập lưu phía máy chủ cho các luồng đăng ký, đăng nhập, xác thực email và khôi phục mật khẩu [3].
- **Kho ảnh cục bộ có URL ký HMAC:** Ảnh tải lên được lưu trên đĩa tại `DATA_DIR/uploads` (volume `api_data` khi chạy Docker); backend ký URL tải lên/đọc bằng `createHmac` SHA-256 và so khớp hằng thời gian (`timingSafeEqual`) của `node:crypto` [10], làm sạch ảnh bằng `sharp`.
- **Caddy:** Reverse proxy biên ở production (`deploy/compose.prod.yml`), tự cấp và gia hạn chứng chỉ TLS, nén phản hồi và phục vụ tệp tĩnh của giao diện web [8].
- **React 19, Vite 8 và Tailwind CSS 4:** Giao diện web xây dựng trên React 19 [9] và TypeScript, dùng `shadcn/ui` (`@base-ui/react`), TanStack Query, TanStack Table, Recharts, `nuqs` đồng bộ tham số URL và Leaflet kèm `supercluster` cho bản đồ tương tác.
- **ONNX Runtime và `@huggingface/transformers`:** Chạy mô hình nhúng `Xenova/bge-m3` ở chế độ CPU; API dùng `@huggingface/transformers` hoặc gọi sang `ml-service` qua biến `EMBEDDING_SERVICE_URL`, với bộ nhớ đệm LRU/Redis và cầu dao `cockatiel`.

## 2.2. Lựa chọn công nghệ

Hai quyết định kiến trúc cốt lõi dưới đây có nhiều phương án thay thế. Bảng 2.1 và Bảng 2.2 so sánh các phương án theo ràng buộc triển khai trên một máy chủ đơn.

**Bảng 2.1: So sánh phương án lập lịch tác vụ nền**

| Tiêu chí | `croner` + khóa tư vấn PostgreSQL (trong tiến trình API) | Hệ thống hàng đợi tác vụ chuyên dụng |
|---|---|---|
| Số thành phần vận hành thêm | 0 (dùng chung PostgreSQL, không thêm container) | 1 worker hoặc 1–2 cụm dịch vụ riêng |
| Chống chạy trùng khi nhiều instance | `pg_try_advisory_lock` theo từng job | Hàng đợi có khóa/lease sẵn |
| Mô hình vận hành | 4 cron khai báo trong `queue.ts`, log Pino | Bảng job + DLQ + retry/backoff cấu hình |
| Thông lượng tác vụ | Đủ cho 4 job định kỳ nhẹ | Cao, phù hợp hàng nghìn job/phút |
| **Kết luận** | **Chọn cho quy mô hiện tại** | Không chọn |

**Bảng 2.2: So sánh phương án tìm kiếm văn bản**

| Tiêu chí | PostgreSQL (`unaccent`, `pg_trgm`, `pgvector`) | Elasticsearch |
|---|---|---|
| Số thành phần vận hành thêm | 0 | 1 cụm tốn tối thiểu 1 đến 2 GB RAM |
| Xử lý tiếng Việt không dấu | Có | Có |
| Xếp hạng theo ngữ nghĩa | Có, qua `pgvector` | Có |
| Chất lượng xếp hạng văn bản dài | Trung bình | Cao |
| Chi phí với tập 1.729 bản ghi | Phù hợp | Không tương xứng |
| **Kết luận** | **Chọn cho tập dữ liệu hiện tại** | Không chọn |

Bên cạnh kiến trúc hạ tầng, đồ án áp dụng nguyên tắc ưu tiên thư viện chuẩn cộng đồng (Package-First) nhằm tránh tự viết lại các thuật toán mật mã, thống kê hay kiểm phiếu vốn dễ phát sinh lỗi biên. Bảng 2.3 tổng hợp các thư viện chuẩn đã dùng.

**Bảng 2.3: Thư viện chuẩn cộng đồng thay thế mã tự viết theo nguyên tắc Package-First**

| Bài toán kỹ thuật | Thư viện sử dụng | Lý do lựa chọn |
|---|---|---|
| Ký URL ảnh (HMAC-SHA256) | `node:crypto` (`createHmac`, `timingSafeEqual`) | Có sẵn trong runtime, không thêm dependency và so khớp chữ ký hằng thời gian |
| Chặn dải IP nội bộ chống SSRF | `node:net` (`BlockList`) | Hỗ trợ đầy đủ IPv4, IPv6 và dải ánh xạ IPv4-mapped IPv6 ở cấp runtime |
| Bộ đệm LRU giới hạn dung lượng | `lru-cache` | Kiểm soát chính xác số phần tử và thời gian sống cho bộ đệm vector truy vấn |
| Kiểm phiếu xếp hạng loại trừ (IRV) | `votes` (`InstantRunoff`) | Bảo đảm đúng luật loại trừ nhiều vòng và xử lý hòa phiếu |
| Cầu dao ngắt mạch dịch vụ ngoài | `cockatiel` | Tách biệt trạng thái lỗi của các dịch vụ ngoài (embeddings, mailer, hai nguồn bản đồ) |
| Phân vị độ trễ và thống kê | `hdr-histogram-js`, `simple-statistics` | Tính chính xác phân vị p50/p95/p99 với bộ nhớ cố định |
| Che dữ liệu nhạy cảm và chống XSS | `maskdata`, `escape-html` | Che thông tin cá nhân trong log kiểm toán và thoát ký tự thẻ Open Graph |
| Đồng bộ trạng thái bộ lọc qua URL | `nuqs` | Bảo đảm bộ lọc trang khám phá và quản trị chia sẻ được liên kết URL |
| Lập lịch tác vụ nền | `croner` [5] | Chạy cron trong tiến trình Bun với múi giờ `Asia/Ho_Chi_Minh` |
| Nén và làm sạch ảnh tải lên | `sharp` | Xác thực chữ ký ảnh và chuyển mã định dạng an toàn |
| Lưu trữ tệp cục bộ | `unstorage` (`fs-lite`) | Trừu tượng kho tệp cục bộ gọn nhẹ |
| Chạy suy luận ONNX | `onnxruntime-node`, `@huggingface/transformers` | Thực thi `bge-m3` lượng tử hóa trên CPU |
| Kiểm thử theo tính chất (PBT) | `fast-check` [29] | Tự động sinh hàng trăm mẫu biên ngẫu nhiên và rút gọn phản ví dụ nhỏ nhất |

## 2.3. Cơ sở lý thuyết

Mục này trình bày nền tảng lý thuyết mà thiết kế và hiện thực Rendez dựa vào, chia thành sáu nhóm: tìm kiếm thông tin, gợi ý và cold-start, mô hình xếp hạng nhẹ và tổng hợp gu nhóm, thiết kế giao diện web, thiết kế hệ thống backend, kiểm thử và vận hành.

### 2.3.1. Cơ sở lý thuyết về hệ thống tìm kiếm thông tin

Người dùng tìm địa điểm theo hai cách khác nhau: gõ đúng tên quán hoặc mô tả nhu cầu khi chưa biết tên quán. Hệ tìm kiếm cần kết hợp cả khớp từ khoá chính xác và hiểu ngữ nghĩa.

**1. Xếp hạng theo từ khoá với BM25**

BM25 chấm điểm mức độ liên quan giữa truy vấn $Q$ và tài liệu địa điểm $D$ dựa trên tần suất xuất hiện từ khoá, độ hiếm của từ trên toàn kho dữ liệu và độ dài tài liệu [13]:

$$\text{Score}(D, Q) = \sum_{i=1}^{n} \text{IDF}(q_i) \cdot \frac{f(q_i, D) \cdot (k_1 + 1)}{f(q_i, D) + k_1 \cdot \left(1 - b + b \cdot \frac{|D|}{\text{avgdl}}\right)} \tag{2.1}$$

Trong đó:
- $q_i$: từ thứ $i$ trong truy vấn $Q$ gồm $n$ từ.
- $\text{IDF}(q_i)$: trọng số nghịch đảo tần suất văn bản phản ánh độ hiếm của từ $q_i$.
- $f(q_i, D)$: số lần từ $q_i$ xuất hiện trong mô tả của địa điểm $D$.
- $|D|$ và $\text{avgdl}$: độ dài của địa điểm $D$ và độ dài trung bình toàn tập dữ liệu.
- $k_1, b$: hai tham số điều chỉnh bão hòa tần suất và chuẩn hóa độ dài (thường lấy $k_1 \in [1{,}2;\, 2{,}0]$ và $b = 0{,}75$).

**2. Tìm kiếm theo ngữ nghĩa bằng vector và độ tương đồng cosine**

Để hiểu câu mô tả ý định (như *"quán yên tĩnh để học bài"*), mỗi địa điểm và truy vấn được mô hình nhúng đa ngữ `bge-m3` chuyển thành vector đặc trưng $d = 1024$ chiều [26], [27], [32]. Mức độ gần nhau về hướng giữa vector truy vấn $\mathbf{u}$ và vector địa điểm $\mathbf{v}$ được đo bằng độ tương đồng cosine:

$$\text{Sim}_{\cos}(\mathbf{u}, \mathbf{v}) = \frac{\mathbf{u} \cdot \mathbf{v}}{\|\mathbf{u}\|_2 \|\mathbf{v}\|_2} = \frac{\sum_{i=1}^{d} u_i v_i}{\sqrt{\sum_{i=1}^{d} u_i^2} \sqrt{\sum_{i=1}^{d} v_i^2}} \tag{2.2}$$

Trong đó:
- $\mathbf{u}, \mathbf{v} \in \mathbb{R}^d$: vector biểu diễn ngữ nghĩa của truy vấn và của địa điểm.
- $u_i, v_i$: thành phần tọa độ thứ $i$ của hai vector với số chiều $d = 1024$.
- $\|\mathbf{u}\|_2, \|\mathbf{v}\|_2$: chuẩn Euclid của từng vector dùng để chuẩn hóa độ dài.

**3. Hợp nhất xếp hạng nhiều nhánh bằng RRF**

Do nhiều nhánh tìm kiếm chấm điểm trên các thang đo khác nhau, phương pháp hợp nhất xếp hạng nghịch đảo (RRF) bỏ qua điểm thô và chỉ dùng thứ hạng để gộp danh sách kết quả [12]:

$$S_{\text{RRF}}(d) = \sum_{r \in R} \frac{w_r}{k + \mathrm{rank}_r(d)} \tag{2.3}$$

Trong đó:
- $R$: tập các nhánh tìm kiếm tham gia hợp nhất.
- $\mathrm{rank}_r(d)$: thứ hạng của địa điểm $d$ trong danh sách trả về của nhánh $r$ (bắt đầu từ $1$).
- $w_r$: trọng số ưu tiên của nhánh $r$.
- $k$: hằng số làm mịn giúp hạn chế việc một kết quả đứng đầu ở một nhánh lấn át toàn bộ kết quả; hệ thống chọn động $k = \max(10, \lfloor 2\sqrt{N} \rfloor)$ theo quy mô corpus $N$.

### 2.3.2. Cơ sở lý thuyết về hệ thống gợi ý và bài toán cold-start

**1. Lọc cộng tác dựa trên vật phẩm**

Nếu người dùng từng tương tác tích cực với quán $A$, các quán $B$ có tập người thích tương đồng cao với $A$ sẽ được ưu tiên gợi ý [14]. Độ tương đồng giữa hai địa điểm $i$ và $j$ trên tập người dùng chung $U$ được tính bằng hệ số tương quan:

$$\text{sim}(i, j) = \frac{\sum_{u \in U} (r_{u,i} - \bar{r}_u)(r_{u,j} - \bar{r}_u)}{\sqrt{\sum_{u \in U} (r_{u,i} - \bar{r}_u)^2} \sqrt{\sum_{u \in U} (r_{u,j} - \bar{r}_u)^2}} \tag{2.4}$$

Trong đó:
- $U$: tập các người dùng đã có tương tác với cả địa điểm $i$ và địa điểm $j$.
- $r_{u,i}, r_{u,j}$: điểm tương tác quy đổi của người dùng $u$ đối với địa điểm $i$ và $j$.
- $\bar{r}_u$: điểm tương tác trung bình của người dùng $u$.

**2. Điểm trung bình Bayes có điều chỉnh cho địa điểm mới**

Địa điểm vừa khởi tạo thường chưa có hoặc có rất ít đánh giá (item cold-start [16]). Nếu lấy trung bình cộng đơn thuần, một quán mới có 1–2 lượt đánh giá cao sẽ vượt mặt quán lâu năm có hàng trăm lượt ổn định. Phương pháp Bayes kéo điểm của quán ít lượt đánh giá về trung bình chung $\mu_0$:

$$\hat{R}(i) = \frac{v_i \cdot \bar{r}_i + m_i \cdot \mu_0}{v_i + m_i} \tag{2.5}$$

Trong đó:
- $v_i$: số lượt đánh giá thật hiện có của địa điểm $i$.
- $\bar{r}_i$: điểm đánh giá trung bình thực tế của địa điểm $i$.
- $\mu_0$: điểm trung bình tiên nghiệm trên toàn hệ thống.
- $m_i$: trọng số tiên nghiệm (độ tin cậy tối thiểu).

**3. Độ tương đồng cosin theo hồ sơ nội dung**

Khi chưa có lịch sử tương tác, hồ sơ gu và đặc trưng nội dung của địa điểm là tín hiệu chính. Mỗi địa điểm được biểu diễn bởi tập token rời rạc (hạng mục, địa bàn, mức giá, thẻ phân loại, token văn bản) trong không gian băm $D$ chiều. Với hồ sơ người dùng $\mathbf{x}_u$ và hồ sơ địa điểm $\mathbf{x}_i$, điểm nội dung chuẩn hóa cosin là:

$$\text{sim}_{\text{content}}(u, i) = \frac{\mathbf{x}_u^\top \mathbf{x}_i}{\|\mathbf{x}_u\|_2 \|\mathbf{x}_i\|_2} \tag{2.6}$$

**4. Đa dạng hóa bằng MMR**

Để tránh danh sách gợi ý dồn vào một hạng mục, Maximal Marginal Relevance [35] chọn lần lượt ứng viên cân bằng giữa độ liên quan và độ mới so với các địa điểm đã chọn:

$$\text{MMR}(i) = \lambda\, s(u, i) - (1 - \lambda) \max_{j \in S} \text{sim}(\mathbf{e}_i, \mathbf{e}_j) \tag{2.7}$$

với $\lambda = 0{,}75$ và trần 3 địa điểm cho mỗi hạng mục.

### 2.3.3. Cơ sở lý thuyết về mô hình xếp hạng nhẹ PR-STEM và tổng hợp gu nhóm LAGA

**1. Mô hình tuyến tính băm đặc trưng và phân rã hạng thấp**

PR-STEM là mô hình xếp hạng nhẹ chạy trên CPU, biểu diễn mỗi địa điểm bằng tập token rời rạc băm vào $D = 8192$ chiều. Điểm logit của địa điểm $i$ với hồ sơ người dùng $\mathbf{x}_u$ gồm ba số hạng:

$$z(u, i) = b_{\text{prior}} + \sum_{t \in T_i} w^{\text{prior}}_t + b_{\text{personal}} + \sum_{t \in T_i} w^{\text{personal}}_t \cdot x_{u,t} \cdot \mathrm{idf}_t + \text{low-rank}(\mathbf{x}_u, \mathbf{e}_i) \tag{2.8}$$

trong đó thành phần low-rank có hạng 0 nên bằng 0, IDF được bật và chuẩn hóa độ dài bị tắt. Điểm xếp hạng được đưa qua hàm sigmoid:

$$s(u, i) = \sigma\left(\frac{z(u, i)}{\tau}\right), \qquad \sigma(z) = \frac{1}{1 + e^{-z}} \tag{2.9}$$

với $\tau$ là nhiệt độ của mô hình. Cách biểu diễn băm giữ số tham số nhỏ (24.578 tham số), kích thước tệp 179.735 byte, cho phép nạp và chấm điểm toàn bộ catalog trong thời gian thực mà không cần GPU.

**2. Trọng số IDF trên token**

Gọi $n$ là số địa điểm và $\mathrm{df}(t)$ là số địa điểm chứa token $t$, trọng số nghịch tần suất tài liệu theo Salton và Buckley [31] là:

$$\mathrm{idf}(t) = \log\frac{n + 1}{\mathrm{df}(t) + 1} + 1 \tag{2.10}$$

Token phổ biến như mã hạng mục bị hạ trọng số, còn token đặc trưng như địa bàn cụ thể hay thẻ món ăn giữ trọng số cao, nhờ đó tín hiệu cá nhân hóa không bị pha loãng.

**3. Tổng hợp gu nhóm bằng percentile hạng thành viên**

Với nhóm gồm $m$ thành viên và $C$ ứng viên, mỗi thành viên $i$ có điểm hài lòng $s_i(p) \in [0, 1]$ cho ứng viên $p$. Đổi điểm thành percentile hạng trong nhóm ứng viên:

$$\mathrm{rank}_i(p) = \frac{\text{số ứng viên có } s_i(q) \le s_i(p) - 1}{C - 1} \in [0, 1] \tag{2.11}$$

LAGA tổng hợp bằng tổ hợp tuyến tính các đặc trưng hạng (mean, max, min, rank_max, rank_mean, Nash…), và trọng số được học trên tập validation. Cấu hình được chọn trên validation chỉ giữ đặc trưng \texttt{rank\_max} với trọng số 1,0:

$$\text{score}_{\text{LAGA}}(p) = \max_{i=1..m} \mathrm{rank}_i(p) \tag{2.12}$$

Cách tổng hợp này ưu tiên ứng viên được ít nhất một thành viên xếp hạng cao, tránh kéo mọi người về trung bình và tránh hiện tượng thiểu số bị thiệt.

### 2.3.4. Cơ sở lý thuyết về thiết kế ứng dụng web

Giao diện web của Rendez bám theo mô hình thành phần khai báo $\text{UI} = f(\text{State})$ [9], mười nguyên tắc khả dụng của Nielsen [25] và chuẩn tiếp cận WCAG 2.1 [24]:

- **Phản hồi tức thời trạng thái hệ thống:** Tìm kiếm, lọc, thích, đánh giá hay bỏ phiếu phản hồi ngay trên giao diện và đồng bộ tham số URL.
- **Nhất quán giữa các khung nhìn:** Danh sách dạng lưới và cụm ghim bản đồ dùng chung bộ lọc và tập nguồn dữ liệu.
- **Ngưỡng cảm nhận độ trễ người dùng [20]:** Phản hồi dưới $100\text{ ms}$ tạo cảm giác tức thì, dưới $1\text{ s}$ giữ nguyên mạch thao tác, và không vượt quá $10\text{ s}$; các mốc này là cơ sở cho chỉ tiêu phi chức năng ở Chương 3.

### 2.3.5. Cơ sở lý thuyết về thiết kế hệ thống backend

Backend được thiết kế theo phong cách kiến trúc REST phi trạng thái của Fielding [21], [22] kết hợp kiểm soát tính nhất quán dữ liệu theo nguyên tắc hệ thống phân tán [23]:

- **Tính lũy đẳng (Idempotency):** Đảm bảo thao tác tạo bài viết, gửi đánh giá hay bình chọn hữu ích khi bị gửi lặp do mạng chập chờn vẫn cho một kết quả duy nhất $f(f(x)) = f(x)$, thông qua khoá lũy đẳng gắn ràng buộc duy nhất trong cơ sở dữ liệu.
- **Kiểm soát tương tranh lạc quan (CAS) và bi quan mức hàng:** Với thao tác áp dụng đề xuất trong phòng nhóm, hệ thống cập nhật có điều kiện theo trạng thái hiện hành (`status = 'open'`). Với thao tác khóa nhiều bản ghi cùng lúc như chốt kết quả phòng trong lúc có người bỏ phiếu, hệ thống sử dụng khóa mức hàng (`SELECT ... FOR UPDATE`) trong giao dịch PostgreSQL nhằm ngăn chặn hoàn toàn điều kiện tranh chấp TOCTOU.
- **Lập lịch tác vụ nền trong tiến trình:** `croner` chạy 4 cron trong tiến trình API; mỗi lượt giành khóa tư vấn `pg_try_advisory_lock` trước khi thực thi để tránh chạy trùng nếu có nhiều instance, và công việc nặng như embedding được đẩy bất đồng bộ qua `enqueueEmbedPlace`.

### 2.3.6. Cơ sở lý thuyết về kiểm thử phần mềm và vận hành

**1. Chiến lược kiểm thử tự động bốn tầng**

Hệ thống áp dụng kết hợp phân vùng tương đương (EP), phân tích giá trị biên (BVA) cho ngưỡng thời gian và tọa độ, kiểm thử theo tính chất (Property-Based Testing qua `fast-check` [29]) để kiểm chứng bất biến mật mã và chống ReDoS, cùng kiểm thử tích hợp trên cơ sở dữ liệu thật. Hình 2.1 minh họa cấu trúc kim tự tháp kiểm thử bốn tầng của Rendez.

```mermaid
flowchart TB
    T4["Tầng 4: Kiểm thử đầu cuối trên trình duyệt (E2E)"]
    T3["Tầng 3: Kiểm thử thành phần và trạng thái giao diện"]
    T2["Tầng 2: Kiểm thử tích hợp API, tương tranh và bảo mật"]
    T1["Tầng 1: Kiểm thử lược đồ và bất biến dữ liệu"]

    T4 --> T3
    T3 --> T2
    T2 --> T1
```

*Hình 2.1: Kim tự tháp kiểm thử tự động 4 tầng của hệ thống Rendez*

**2. Chỉ số vận hành nội bộ và lưu vết kiểm toán**

Thiết kế vận hành dùng các nguyên lý đo lường thực hành [30], nhưng trong phạm vi đồ án chỉ giữ lớp đo lường gọn phục vụ vận hành:

- **Chỉ số nội bộ:** `lib/metrics.ts` thu thập HDR histogram cho p50/p95/p99, độ trễ vòng lặp sự kiện (`monitorEventLoopDelay`), tỷ lệ cache hit, cầu dao ngắt mạch `cockatiel`, số lỗi 4xx/5xx và bộ đếm bảo mật (401, 403, 429, đăng nhập thất bại); ảnh chụp các chỉ số này trả về qua `GET /admin/overview` và hiển thị trong tab Tổng quan.
- **Lưu vết kiểm toán:** Hàm `recordAuditLog` ghi các thao tác quản trị và xác thực vào bảng `audit_logs` trong PostgreSQL; dữ liệu này không có trang quản trị riêng mà được đếm trong ảnh chụp tab Tổng quan (`auditLogs24h`).
- **Cầu dao dịch vụ ngoài:** Các cầu dao `cockatiel` cho embeddings, mailer và hai nguồn tile bản đồ; không có telemetry hay bộ đếm phía trình duyệt.

# CHƯƠNG 3: PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG

## 3.1. Yêu cầu chức năng

Bảng 3.1 liệt kê 25 yêu cầu chức năng trong phạm vi bảo vệ (FR-01 đến FR-23, FR-26 và FR-27), bao phủ nghiệp vụ khám phá địa điểm, mạng xã hội, phòng nhóm cộng tác theo vị trí, Taste Profile và vận hành quản trị.

**Bảng 3.1: Yêu cầu chức năng (25 yêu cầu trong phạm vi bảo vệ)**

| Mã | Yêu cầu | Tác nhân | Ưu tiên |
|---|---|---|---|
| FR-01 | Đăng ký tài khoản bằng email và mật khẩu, bắt buộc đồng ý Điều khoản sử dụng và xác thực email | Khách | Cao |
| FR-02 | Đăng nhập (Email hoặc Google nếu kích hoạt), hiển thị Điều khoản sử dụng ở lần đầu, đăng xuất và duy trì phiên | Khách, Thành viên | Cao |
| FR-03 | Khôi phục mật khẩu qua liên kết gửi tới email đã đăng ký | Khách | Cao |
| FR-04 | Xem và cập nhật hồ sơ cá nhân, ảnh đại diện và ảnh bìa | Thành viên | Trung bình |
| FR-05 | Tìm kiếm địa điểm theo từ khoá, chấp nhận tiếng Việt không dấu và lỗi gõ | Khách, Thành viên | Cao |
| FR-06 | Lọc địa điểm theo quận, hạng mục, khoảng giá (3 bậc giá hoặc chưa xếp mức) và trạng thái mở cửa | Khách, Thành viên | Cao |
| FR-07 | Xem địa điểm trên bản đồ cụm và danh sách đồng bộ | Khách, Thành viên | Trung bình |
| FR-08 | Xem chi tiết địa điểm: ảnh món ăn, thực đơn, giờ mở cửa, liên hệ, đánh giá và các quán tương tự | Khách, Thành viên | Cao |
| FR-09 | Đăng bài trải nghiệm kèm nhiều ảnh và gắn thẻ địa điểm | Thành viên | Cao |
| FR-10 | Tự động phát hiện địa điểm được nhắc tới trong bài đăng và gắn thẻ | Hệ thống | Trung bình |
| FR-11 | Thích, lưu bài đăng, bình luận/trả lời 1 cấp và thích bình luận | Thành viên | Cao |
| FR-12 | Viết đánh giá theo bốn mức hài lòng kèm món nên thử, ảnh thực tế và bình chọn hữu ích | Thành viên | Cao |
| FR-13 | Báo cáo địa điểm hoặc nội dung vi phạm | Thành viên | Trung bình |
| FR-14 | Tạo bộ sưu tập, sắp xếp thứ tự, ghi chú từng địa điểm và thả tim bộ sưu tập | Thành viên | Trung bình |
| FR-15 | Nhận thông báo khi có tương tác cộng đồng hoặc sự kiện phòng; tùy chỉnh bật/tắt nhận thông báo | Thành viên | Trung bình |
| FR-16 | Tạo phòng nhóm cộng tác bằng mã mời, ghim vị trí các thành viên lên bản đồ và đề xuất quán ứng viên | Khách trong phòng, Thành viên | Cao |
| FR-17 | Đề xuất tiêu chí cá nhân, tính khoảng cách công bằng, cảnh báo mâu thuẫn và xếp hạng ứng viên bằng LAGA theo thời gian thực | Khách trong phòng, Thành viên | Cao |
| FR-18 | Gợi ý địa điểm cá nhân hoá theo Taste Profile, lịch sử tương tác và mô hình PR-STEM | Thành viên | Cao |
| FR-19 | Gợi ý địa điểm phù hợp ngay theo nội dung đang soạn thảo | Thành viên | Trung bình |
| FR-20 | Chia sẻ liên kết địa điểm, bài viết hoặc bộ sưu tập kèm thẻ xem trước cho mạng xã hội | Khách, Thành viên | Thấp |
| FR-21 | Đóng góp và phân loại thư viện ảnh quán (món ăn, thực đơn, không gian, mặt tiền) | Thành viên | Trung bình |
| FR-22 | Quản lý mốc địa danh Đà Nẵng và đồng bộ vị trí GPS bảo mật mã hóa AES-256-GCM | Thành viên | Trung bình |
| FR-23 | Vận hành Cổng quản trị (`/admin`) 5 tab cho kiểm duyệt báo cáo, xử lý đề xuất quán, quản lý địa điểm/người dùng; ghi audit log nội bộ | Quản trị viên | Cao |
| FR-26 | Cộng đồng gửi đề xuất thêm địa điểm mới; quản trị viên thẩm định và phê duyệt để công bố | Thành viên, Quản trị viên | Trung bình |
| FR-27 | Xóa vĩnh viễn tài khoản theo cơ chế ẩn danh hóa thông tin nhận diện và thu hồi toàn bộ phiên đang hoạt động | Thành viên | Trung bình |

## 3.2. Yêu cầu phi chức năng

Bảng 3.2 liệt kê mười yêu cầu phi chức năng kèm chỉ tiêu đo lường; các ngưỡng phản hồi xác lập dựa trên giới hạn nhận thức người dùng [20].

**Bảng 3.2: Yêu cầu phi chức năng**

| Mã | Yêu cầu | Chỉ tiêu | Cách đo |
|---|---|---|---|
| NFR-01 | Thời gian phản hồi tìm kiếm | p95 ≤ 300 ms với tập dữ liệu địa điểm hiện hành | Đo lặp nhiều lần gọi tuần tự |
| NFR-02 | Thời gian phản hồi danh sách | p95 ≤ 200 ms | Đo lặp nhiều lần gọi tuần tự |
| NFR-03 | Khả dụng dưới tải | 0% lỗi máy chủ ở mức tải khảo sát | Kiểm thử tải tăng dần trên k6 (Bảng 4.7, `load-test-stages.json`): 0% lỗi ở cả bốn mức 20–200 VU, 6.574 yêu cầu tại 200 VU với p95 120,93 ms |
| NFR-04 | Độ trễ cập nhật trạng thái nhóm | ≤ 2 giây tới mọi thành viên đang mở phòng | Quan sát đồng bộ thời gian thực SSE |
| NFR-05 | Kiểm soát xác thực cho thao tác ghi | 100% thao tác ghi có kiểm tra quyền truy cập | Kiểm tra tích hợp phân quyền |
| NFR-06 | Không phát sinh truy vấn N+1 ở danh sách | Số truy vấn không tăng tuyến tính theo kích thước trang | Đếm truy vấn ở nhiều kích thước trang |
| NFR-07 | Vận hành trên một máy chủ giới hạn | Toàn bộ thành phần chạy ổn định trong giới hạn tài nguyên của `compose.yaml` (dev) và `deploy/compose.prod.yml` (prod) | Thống kê CPU và RAM container |
| NFR-08 | Chống tạo trùng khi mạng chập chờn | Không tạo bản ghi thứ hai cho cùng thao tác | Kiểm thử gửi lặp cùng khoá lũy đẳng |
| NFR-09 | Phủ kiểm thử tự động | Mọi nhóm chức năng đều có ca kiểm thử tự động; bộ test 4 tầng đạt theo lần chạy hiện hành | Đối chiếu ma trận yêu cầu – kiểm thử |
| NFR-10 | Tách biệt thông tin nhạy cảm | Không lưu bí mật trong mã nguồn | Rà soát kho mã nguồn và cấu hình |

## 3.3. Use case

Hệ thống phục vụ năm tác nhân: Khách vãng lai, Thành viên, Khách trong phòng, Quản trị viên và Hệ thống. Hình 3.1 mô tả sơ đồ Use Case tổng thể cho 20 ca sử dụng.

```mermaid
flowchart LR
    Guest(("Khách vãng lai"))
    Member(("Thành viên"))
    RoomGuest(("Khách trong phòng"))
    Admin(("Quản trị viên"))
    Sys(("Hệ thống"))

    UC01["UC-01: Đăng ký tài khoản"]
    UC02["UC-02: Đăng nhập và liên kết Google"]
    UC03["UC-03: Khôi phục mật khẩu"]
    UC04["UC-04: Cập nhật hồ sơ, Taste Profile và cài đặt"]
    UC05["UC-05: Tìm kiếm địa điểm"]
    UC06["UC-06: Lọc và xem bản đồ cụm"]
    UC07["UC-07: Xem chi tiết địa điểm"]
    UC08["UC-08: Đăng bài kèm ảnh"]
    UC09["UC-09: Tương tác bài viết"]
    UC10["UC-10: Đánh giá 4 mức và bình chọn hữu ích"]
    UC11["UC-11: Quản lý bộ sưu tập"]
    UC12["UC-12: Nhận và tùy chỉnh thông báo"]
    UC13["UC-13: Tạo phòng nhóm"]
    UC14["UC-14: Đề xuất quán, tiêu chí và xếp hạng LAGA"]
    UC15["UC-15: Xem gợi ý cá nhân hoá"]
    UC16["UC-16: Chia sẻ liên kết"]
    UC17["UC-17: Tự động phát hiện địa điểm trong bài"]
    UC18["UC-18: Đề xuất địa điểm mới"]
    UC19["UC-19: Kiểm duyệt và xử lý đề xuất quán"]
    UC20["UC-20: Mốc địa danh và đồng bộ GPS"]

    Guest --> UC01
    Guest --> UC02
    Guest --> UC03
    Guest --> UC05
    Guest --> UC06
    Guest --> UC07
    Guest --> UC16
    Member --> UC02
    Member --> UC04
    Member --> UC05
    Member --> UC06
    Member --> UC07
    Member --> UC08
    Member --> UC09
    Member --> UC10
    Member --> UC11
    Member --> UC12
    Member --> UC13
    Member --> UC14
    Member --> UC15
    Member --> UC16
    Member --> UC18
    Member --> UC20
    RoomGuest --> UC14
    Admin --> UC19
    Sys --> UC17
```

*Hình 3.1: Sơ đồ use case tổng thể*

Bảng 3.3 tổng hợp 20 use case cùng tiền điều kiện và hậu điều kiện dưới góc độ nghiệp vụ người dùng. Các Bảng 3.4 đến 3.7 trình bày đặc tả chi tiết cho bốn use case trọng tâm của hệ thống; đặc tả của hai use case mở rộng (UC-18, UC-19) được đưa về Phụ lục B (Bảng B.2, B.3).

**Bảng 3.3: Đặc tả use case tổng hợp (20 use case)**

| Mã | Tên use case | Tác nhân | Tiền điều kiện | Luồng chính tóm tắt | Hậu điều kiện | FR |
|---|---|---|---|---|---|---|
| UC-01 | Đăng ký tài khoản | Khách | Email và tên định danh chưa được dùng | Nhập thông tin, đồng ý điều khoản → hệ thống kiểm tra trùng lặp và gửi liên kết kích hoạt | Tài khoản tạo ở trạng thái chờ xác thực email | FR-01 |
| UC-02 | Đăng nhập & liên kết Google | Khách, Thành viên | Tài khoản hợp lệ và đã xác thực | Đăng nhập bằng email/mật khẩu hoặc Google → điều hướng đúng vùng Người dùng hoặc Quản trị | Phiên làm việc hợp lệ được thiết lập | FR-02 |
| UC-03 | Khôi phục mật khẩu | Khách | Email đã đăng ký | Gửi yêu cầu đặt lại → mở liên kết còn hiệu lực → nhập mật khẩu mới | Mật khẩu mới có hiệu lực và phiên cũ bị thu hồi | FR-03 |
| UC-04 | Cập nhật hồ sơ, Taste Profile & Cài đặt | Thành viên | Đã đăng nhập tài khoản người dùng | Sửa thông tin hồ sơ, khai báo Taste Profile (vibes, mức giá, địa bàn), đổi mật khẩu hoặc yêu cầu xoá vĩnh viễn tài khoản | Hồ sơ và gu cập nhật hoặc tài khoản ẩn danh hoá hoàn toàn | FR-04, FR-27 |
| UC-05 | Tìm kiếm địa điểm | Khách, Thành viên | Không có | Nhập từ khoá (có dấu hoặc không dấu) → phân tích ý định, chạy các nhánh tìm kiếm lai ghép và hợp nhất RRF động | Danh sách địa điểm sắp xếp theo mức độ phù hợp | FR-05 |
| UC-06 | Lọc và xem bản đồ | Khách, Thành viên | Không có | Chọn quận, hạng mục, mức giá hoặc trạng thái mở cửa → đồng bộ danh sách và cụm ghim | Danh sách và bản đồ khớp chung điều kiện lọc | FR-06, FR-07 |
| UC-07 | Xem chi tiết địa điểm | Khách, Thành viên | Địa điểm đã công bố | Mở trang chi tiết → xem thư viện ảnh phân loại, giờ mở cửa, đánh giá và quán tương tự | Hiển thị đầy đủ thông tin; ghi nhận lượt xem | FR-08, FR-21 |
| UC-08 | Đăng bài kèm ảnh | Thành viên | Đã đăng nhập | Soạn nội dung, chọn gợi ý địa điểm nếu cần, đính kèm ảnh lưu cục bộ và đăng bài | Bài đăng mới hiển thị trên bảng tin cộng đồng | FR-09, FR-19 |
| UC-09 | Tương tác bài viết | Thành viên | Bài đăng tồn tại; đã đăng nhập | Thích, lưu bài viết hoặc gửi bình luận hoặc trả lời 1 cấp | Bộ đếm cập nhật và gửi thông báo tới tác giả | FR-11 |
| UC-10 | Đánh giá 4 mức & Hữu ích | Thành viên | Đã đăng nhập; địa điểm công khai | Chọn 1 trong 4 mức hài lòng, món nên thử, ảnh thực tế; người khác bình chọn hữu ích | Phân bố 4 mức, điểm trung bình thang 5 (hiện khi ≥3 đánh giá) và số bình chọn cập nhật | FR-12 |
| UC-11 | Quản lý bộ sưu tập | Thành viên | Đã đăng nhập | Tạo danh sách mới, thêm/sắp xếp quán, ghi chú từng quán và thả tim bộ sưu tập | Bộ sưu tập lưu thay đổi ở chế độ công khai hoặc riêng tư | FR-14 |
| UC-12 | Nhận & tùy chỉnh thông báo | Thành viên | Đã đăng nhập | Theo dõi thông báo đẩy trực tiếp qua SSE, đánh dấu đã đọc và bật/tắt nhóm thông báo | Trạng thái đã đọc và tùy chọn thông báo áp dụng ngay | FR-15 |
| UC-13 | Tạo phòng nhóm | Thành viên | Đã đăng nhập | Đặt tên phòng → hệ thống sinh mã mời 6 ký tự và thêm người tạo làm trưởng nhóm | Phòng nhóm mở, sẵn sàng mời thành viên tham gia | FR-16 |
| UC-14 | Đề xuất quán, tiêu chí & xếp hạng LAGA | Khách trong phòng, Thành viên | Biết mã mời và phòng đang mở | Tham gia phòng, ghim vị trí, gửi đề xuất quán/tiêu chí → xem bảng xếp hạng tổng hợp bằng LAGA | Mọi thành viên đồng bộ danh sách xếp hạng theo thời gian thực | FR-16, FR-17 |
| UC-15 | Xem gợi ý cá nhân hoá | Khách, Thành viên | Dữ liệu địa điểm khả dụng | Mở trang Khám phá → nhận tập quán cá nhân hoá theo Taste Profile, lịch sử tương tác, PR-STEM và ngữ cảnh | Hiển thị danh sách địa điểm gợi ý phù hợp | FR-18 |
| UC-16 | Chia sẻ liên kết | Khách, Thành viên | Tài nguyên đang hiển thị công khai | Chọn Chia sẻ để sao chép liên kết kèm thẻ xem trước Open Graph an toàn | Liên kết sẵn sàng chia sẻ qua các kênh ngoài | FR-20 |
| UC-17 | Phát hiện địa điểm trong bài | Hệ thống | Bài đăng chưa gắn thẻ được tạo | Tác vụ nền định kỳ trích xuất và đối sánh tên quán trong văn bản bài đăng | Bài đăng được gắn thẻ địa điểm phù hợp và gửi gợi ý | FR-10 |
| UC-18 | Đề xuất địa điểm mới | Thành viên | Đã đăng nhập | Điền thông tin quán mới (tên, địa chỉ, quận, hạng mục, giá, tọa độ, giờ mở) và gửi | Đề xuất được lưu vào hàng chờ kiểm duyệt | FR-26 |
| UC-19 | Kiểm duyệt & Xử lý đề xuất | Quản trị viên | Đã đăng nhập vai trò Quản trị | Truy cập Cổng quản trị (5 tab) để duyệt đề xuất quán, xử lý báo cáo, quản lý địa điểm/người dùng | Địa điểm duyệt được công bố; thao tác lưu vết kiểm toán | FR-13, FR-23, FR-26 |
| UC-20 | Mốc địa danh & Đồng bộ GPS | Thành viên | Đã đăng nhập | Chọn mốc địa danh Đà Nẵng hoặc bật đồng bộ vị trí GPS hiện tại (mã hóa AES-256-GCM) | Khoảng cách địa điểm tính theo mốc/GPS hiện hành | FR-22 |

**Bảng 3.4: Đặc tả use case Tìm kiếm địa điểm (UC-05)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-05 — Tìm kiếm địa điểm |
| Tác nhân chính | Khách vãng lai, Thành viên |
| Tiền điều kiện | Không có |
| Luồng sự kiện chính | 1. Người dùng nhập từ khoá tìm kiếm (hỗ trợ tiếng Việt có dấu, không dấu hoặc sai chính tả nhẹ).<br>2. Hệ thống chuẩn hoá truy vấn và chạy song song các nhánh: khớp tên bốn mức, lexical/FTS, khớp ngữ nghĩa dense và suy luận cấu trúc.<br>3. Hệ thống chọn bộ trọng số theo trạng thái định danh và hợp nhất thứ hạng bằng RRF với hằng số động.<br>4. Hệ thống áp chỉnh ngữ cảnh và hiển thị danh sách địa điểm phù hợp từ cao xuống thấp. |
| Luồng thay thế | 2a. Người dùng để trống từ khoá: hệ thống trả về danh sách địa điểm theo các bộ lọc hiện chọn.<br>3a. Nhánh ngữ nghĩa tạm gián đoạn: hệ thống tự động vận hành bình thường bằng các nhánh khớp tên, từ khoá, cấu trúc.<br>4a. Không có kết quả phù hợp: giao diện hiển thị trạng thái trống kèm gợi ý sửa từ khoá gần đúng. |
| Hậu điều kiện | Danh sách địa điểm hiển thị đúng thứ tự mức độ phù hợp với nhu cầu tìm kiếm. |

**Bảng 3.5: Đặc tả use case Đăng bài và phát hiện địa điểm (UC-08)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-08 — Đăng bài kèm ảnh và phát hiện địa điểm |
| Tác nhân chính | Thành viên (kích hoạt tiếp UC-17 bởi Hệ thống) |
| Tiền điều kiện | Thành viên đã đăng nhập và trong ngưỡng tần suất đăng bài cho phép |
| Luồng sự kiện chính | 1. Thành viên mở khung soạn thảo và nhập nội dung trải nghiệm.<br>2. Hệ thống gợi ý nhanh các địa điểm có tên gần với nội dung đang gõ.<br>3. Thành viên chọn địa điểm gắn thẻ (nếu muốn) và tải ảnh minh hoạ lên kho ảnh cục bộ.<br>4. Thành viên xác nhận đăng bài.<br>5. Hệ thống kiểm tra hợp lệ dữ liệu, kiểm soát khoá chống trùng, lưu bài viết và kích hoạt phát hiện địa điểm bất đồng bộ cho bài chưa gắn thẻ. |
| Luồng thay thế | 3a. Thành viên không đính kèm ảnh hoặc không gắn địa điểm: bài viết vẫn được lưu bình thường.<br>5a. Yêu cầu bị gửi lặp do mạng chập chờn: hệ thống nhận diện khoá lũy đẳng và trả về bản ghi vừa tạo thay vì tạo bản sao. |
| Hậu điều kiện | Bài viết hiển thị ngay trên bảng tin cộng đồng; tác vụ nền bổ sung gắn thẻ địa điểm nếu phát hiện được sự trùng khớp. |

**Bảng 3.6: Đặc tả use case Đánh giá 4 mức và bình chọn hữu ích (UC-10)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-10 — Đánh giá 4 mức hài lòng và bình chọn hữu ích |
| Tác nhân chính | Thành viên |
| Tiền điều kiện | Thành viên đã đăng nhập; địa điểm tồn tại và đang hiển thị công khai |
| Luồng sự kiện chính | 1. Thành viên mở trang chi tiết địa điểm và chọn viết đánh giá.<br>2. Chọn một trong bốn mức hài lòng (Phải thử, Rất ngon, Bình thường, Cần cải thiện), nhập tên món nên gọi, nhận xét và ảnh thực tế (nếu có).<br>3. Xác nhận gửi; hệ thống lưu đánh giá kèm ảnh và tính lại phân bố 4 mức cùng điểm trung bình thang 5 của địa điểm (chỉ hiển thị khi có ít nhất 3 đánh giá).<br>4. Các thành viên khác nhấn nút "Hữu ích" để bình chọn hoặc bỏ bình chọn cho nhận xét đó. |
| Luồng thay thế | 3a. Thành viên đã đánh giá địa điểm này trước đó: hệ thống cập nhật trực tiếp đánh giá hiện có thay vì tạo thêm bản ghi trùng.<br>4a. Thao tác gửi hoặc bình chọn bị lặp do chập chờn mạng: hệ thống khử trùng thông qua khoá duy nhất. |
| Hậu điều kiện | Đánh giá kèm ảnh hiển thị công khai; bảng phân bố 4 mức và tổng lượt bình chọn hữu ích được cập nhật chính xác. |

**Bảng 3.7: Đặc tả use case Phòng nhóm cộng tác và xếp hạng tiêu chí (UC-14)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-14 — Phòng nhóm cộng tác và xếp hạng tiêu chí |
| Tác nhân chính | Khách trong phòng, Thành viên |
| Tiền điều kiện | Phòng nhóm đang mở và người tham gia có mã mời hoặc liên kết chia sẻ |
| Luồng sự kiện chính | 1. Người tham gia nhập mã phòng 6 ký tự và xác nhận tên hiển thị.<br>2. Mỗi người chọn điểm xuất phát (qua GPS, mốc địa danh hoặc chấm trên bản đồ) để ghim vị trí lên bản đồ chung.<br>3. Các thành viên đề xuất quán ứng viên và lựa chọn các tiêu chí mong muốn (loại hình, quận, ngân sách tối đa, từ khoá).<br>4. Hệ thống đồng bộ dữ liệu theo thời gian thực tới mọi người đang mở phòng, tính khoảng cách công bằng và xếp hạng ứng viên bằng LAGA. |
| Luồng thay thế | 1a. Mã phòng không hợp lệ hoặc đã đóng: hệ thống báo không tìm thấy phòng.<br>1b. Tên hiển thị trùng thành viên khác: hệ thống yêu cầu chọn tên khác để phân biệt.<br>2a. Trên màn hình nhỏ: người dùng có thể thu gọn hoặc mở rộng bản đồ nhóm.<br>3a. Thành viên gỡ tiêu chí hoặc ứng viên: bảng xếp hạng được tính lại tức thì cho cả nhóm. |
| Hậu điều kiện | Mọi thành viên theo dõi được vị trí nhau trên bản đồ chung và danh sách quán sắp xếp minh bạch kèm cảnh báo mâu thuẫn. |

## 3.4. Kiến trúc hệ thống

Hình 3.2 mô tả kiến trúc triển khai tổng thể của hệ thống theo `compose.yaml` cho môi trường phát triển: các container thường trực gồm web (nginx), api, ml-service, postgres và redis, cộng service `migrate` chạy một lần (2,0 nhân / 1.024 MB) để migrate – seed – sinh embedding rồi thoát; profile `funnel` bật tailscale (0,5 nhân / 128 MB) và profile `bench` bật postgres-bench (4,0 nhân / 2.048 MB). Ở production, `deploy/compose.prod.yml` bổ sung Caddy biên 1,5 nhân / 256 MB phục vụ tệp tĩnh và vô hiệu hoá container `web` (nginx) bằng `entrypoint: ["true"]`, đồng thời nâng API lên 5,0 nhân / 2.944 MB, PostgreSQL lên 3,5 nhân / 1.536 MB.

```mermaid
flowchart TB
    Browser["Trình duyệt người dùng (Ứng dụng Web & Cổng quản trị)"]

    subgraph Edge["Container Web (nginx) - 0,35 nhân / 64 MB"]
        Nginx["Proxy ngược nginx (TLS, định tuyến, tệp tĩnh)"]
    end

    subgraph Api["Container API - 1,0 nhân / 512 MB"]
        Bun["Tiến trình Bun đơn (Hono + Prisma / Kysely + SSE)"]
        Cron["4 cron croner + pg_try_advisory_lock"]
        Metrics["Log Pino + chỉ số nội bộ HDR + cầu dao cockatiel"]
        Bun --> Cron
        Bun --> Metrics
    end

    subgraph ML["Container ML Service - 1,0 nhân / 1.536 MB"]
        FastAPI["FastAPI + ONNX int8 bge-m3 (1024d)"]
    end

    subgraph Data["Tầng lưu trữ nội bộ - PostgreSQL 1,0 nhân / 768 MB + Redis 0,2 nhân / 128 MB"]
        PG[("PostgreSQL 17 (3NF, pgvector, pg_trgm, unaccent, LISTEN/NOTIFY)")]
        Redis[("Redis 7 (giới hạn tốc độ, bộ nhớ đệm, GPS đồng bộ)")]
    end

    Uploads[("Kho ảnh cục bộ (DATA_DIR/uploads, volume api_data)")]
    SMTP["SMTP thật (xác thực email, quên mật khẩu)"]

    Browser -->|HTTPS| Nginx
    Nginx -->|HTTP nội bộ| Bun
    Bun -->|HTTP /embed| FastAPI
    Bun --> PG
    Bun --> Redis
    Bun -->|Ký URL + đọc/ghi ảnh| Uploads
    Bun -->|Nodemailer| SMTP
```

*Hình 3.2: Sơ đồ kiến trúc triển khai hệ thống*

Ba quyết định kiến trúc trọng tâm:

- **Một tiến trình Bun đơn cho HTTP, SSE và tác vụ định kỳ:** API không nhân bản tiến trình; 4 cron `croner` chạy trong cùng tiến trình và giành khóa `pg_try_advisory_lock` trước mỗi lượt để an toàn nếu sau này có nhiều instance. Tác vụ nặng (embedding `bge-m3`) tách hẳn sang container `ml-service` để giữ RAM API trong 512 MB.
- **Đồng bộ sự kiện thời gian thực không cần broker rời:** Sự kiện phòng nhóm và thông báo được phát qua **PostgreSQL `LISTEN/NOTIFY`** (`src/lib/pubsub.ts`) tới các kết nối SSE đang mở.
- **Lập lịch nền gọn trong tiến trình:** 4 job nền (`place-detect`, `event-retention`, `refresh-affinity`, `auth-cleanup`) khai báo trực tiếp trong `src/lib/queue.ts` bằng `croner`; `enqueuePlaceDetect` và `enqueueEmbedPlace` chạy bất đồng bộ trong tiến trình.

## 3.5. Luồng tương tác

Hình 3.3 trình bày biểu đồ tuần tự của luồng tìm kiếm lai ghép qua các nhánh chạy song song và hợp nhất RRF động.

```mermaid
sequenceDiagram
    autonumber
    participant TD as Trình duyệt
    participant XL as Tiến trình dịch vụ
    participant CSDL as Cơ sở dữ liệu
    participant MN as Mô hình nhúng

    TD->>XL: Yêu cầu tìm kiếm địa điểm theo từ khoá
    XL->>XL: Chuẩn hoá truy vấn về dạng không dấu
    XL->>XL: Bóc tách ý định cấu trúc và nâng ràng buộc lọc
    par Các nhánh tìm kiếm song song
        XL->>CSDL: Khớp tên chính xác / tiền tố / token / mờ
        CSDL-->>XL: Danh sách mã địa điểm
    and
        XL->>CSDL: Lexical trigram GIN kèm đồng nghĩa
        CSDL-->>XL: Danh sách mã địa điểm
    and
        XL->>CSDL: FTS to_tsquery trên search_tsv
        CSDL-->>XL: Danh sách mã địa điểm
    and
        XL->>CSDL: Khớp thuộc tính cấu trúc theo ý định
        CSDL-->>XL: Danh sách mã địa điểm
    and
        XL->>MN: Sinh vector truy vấn 1024 chiều (bge-m3)
        MN-->>XL: Vector đặc trưng truy vấn
        XL->>CSDL: Truy vấn halfvec cosine distance ≤ 0,62
        CSDL-->>XL: Danh sách mã địa điểm kèm khoảng cách
    end
    XL->>XL: Chọn trọng số theo trạng thái định danh
    XL->>XL: Hợp nhất RRF với k = max(10, floor(2*sqrt(N)))
    XL->>XL: Áp điểm trường, boost ngữ cảnh và chuẩn hoá
    XL->>CSDL: Truy xuất chi tiết danh sách kết quả
    CSDL-->>XL: Thông tin địa điểm kèm phân bố đánh giá
    XL-->>TD: Phản hồi thành công kèm danh sách kết quả
```

*Hình 3.3: Biểu đồ tuần tự luồng tìm kiếm địa điểm lai ghép*

Hình 3.4 mô tả luồng đăng bài và kích hoạt tác vụ nền phát hiện địa điểm nhắc tới trong nội dung.

```mermaid
sequenceDiagram
    autonumber
    participant TD as Trình duyệt
    participant XL as Tiến trình dịch vụ
    participant CSDL as Cơ sở dữ liệu
    participant NN as Tác vụ nền (croner)

    TD->>XL: Gửi yêu cầu đăng bài kèm nội dung và ảnh
    XL->>CSDL: Kiểm tra khoá chống trùng lặp
    XL->>CSDL: Lưu bản ghi bài đăng và danh sách ảnh
    CSDL-->>XL: Xác nhận lưu thành công
    XL->>XL: Sau commit, gọi enqueuePlaceDetect (chạy nền trong tiến trình)
    XL-->>TD: Trả về thông tin bài đăng vừa tạo
    NN->>CSDL: Đọc nội dung bài đăng và danh mục địa điểm
    NN->>NN: Đối sánh tên quán trong nội dung văn bản
    alt Phát hiện được địa điểm phù hợp
        NN->>CSDL: Tạo gợi ý gắn thẻ và thông báo tới tác giả
    else Không tìm thấy khớp
        NN->>CSDL: Đánh dấu bài viết đã hoàn tất quét
    end
    loop Cron place-detect mỗi 5 phút
        NN->>CSDL: Tìm bài viết chưa có bản ghi phát hiện
        CSDL-->>NN: Danh sách bài viết cần xử lý bù
    end
```

*Hình 3.4: Biểu đồ tuần tự luồng đăng bài và tác vụ phát hiện địa điểm nền*

Hình 3.5 minh họa luồng bình chọn, chốt quán và đồng bộ thời gian thực (SSE) trong phòng nhóm: thao tác ghi của thành viên được khóa ở mức hàng bản ghi phòng, tính kết quả bỏ phiếu (bao gồm chế độ xếp hạng IRV) rồi phát sự kiện theo mã phòng tới mọi thành viên đang mở kết nối.

```mermaid
sequenceDiagram
    autonumber
    participant TV as Thành viên / Khách
    participant XL as Hono API
    participant CSDL as PostgreSQL 17
    participant KN as Mọi thành viên (SSE)

    TV->>XL: Bỏ phiếu / Chốt quán / Mở lại
    XL->>CSDL: Mở giao dịch, khóa hàng bản ghi phòng (FOR UPDATE)
    XL->>CSDL: Lưu phiếu hoặc tính kết quả IRV
    CSDL-->>XL: Xác nhận giao dịch
    XL->>CSDL: Phát sự kiện theo mã phòng (LISTEN/NOTIFY)
    CSDL-->>XL: Chuyển tiếp thông điệp sự kiện
    XL-->>KN: Đẩy cập nhật tức thì qua luồng SSE
    KN-->>TV: Hiển thị trạng thái phòng và kết quả mới
```

*Hình 3.5: Biểu đồ tuần tự luồng bình chọn nhóm thời gian thực (SSE)*

Hình 3.6 trình bày luồng tải ảnh qua URL có chữ ký HMAC-SHA256 vào kho ảnh cục bộ của máy chủ.

```mermaid
sequenceDiagram
    autonumber
    participant TD as Trình duyệt
    participant XL as Tiến trình dịch vụ
    participant KDL as Kho ảnh cục bộ (DATA_DIR/uploads)

    TD->>XL: POST /media (thư mục, định dạng, kích thước)
    XL->>XL: Kiểm tra định dạng hợp lệ và giới hạn ≤ 5 MB
    XL->>XL: Sinh đường dẫn folder/userId/filename gắn với mã tài khoản
    XL->>XL: Ký URL HMAC-SHA256 có hạn 600 giây
    XL-->>TD: Trả về uploadUrl, publicUrl, key và expiresAt
    TD->>XL: PUT /media/upload/:folder/:userId/:filename kèm tham số chữ ký
    XL->>XL: Xác minh chữ ký hằng thời gian và hạn dùng
    XL->>XL: Làm sạch ảnh và chuyển mã bằng sharp
    XL->>KDL: Lưu tệp ảnh đã làm sạch
    KDL-->>XL: Xác nhận ghi thành công
    XL-->>TD: Trả về { ok: true, key }
    TD->>XL: Gửi bài đăng hoặc đánh giá kèm khoá ảnh
    XL->>XL: Kiểm tra quyền sở hữu khoá ảnh và lưu tham chiếu
```

*Hình 3.6: Biểu đồ tuần tự luồng lưu ảnh cục bộ qua URL có chữ ký HMAC*

Hình 3.7 trình bày luồng khai báo Taste Profile từ banner onboarding hoặc thẻ trong Cài đặt tới khi gợi ý cá nhân hóa sử dụng gu đã lưu.

```mermaid
sequenceDiagram
    autonumber
    participant TD as Trình duyệt
    participant XL as Tiến trình dịch vụ
    participant CSDL as Cơ sở dữ liệu

    TD->>XL: Mở trang Khám phá / Cài đặt
    XL->>CSDL: Đọc users.taste_prefs của tài khoản
    CSDL-->>XL: Trường JSON taste_prefs
    XL-->>TD: Trả về TasteProfile (vibes, priceLevel, districts, updatedAt)
    TD->>TD: Hiển thị banner onboarding hoặc thẻ Taste Profile trong Cài đặt
    TD->>XL: PUT /me/taste (vibes, priceLevel, districts)
    XL->>XL: Kiểm chứng bằng tasteProfileSchema (7 vibes, giá 1–3, tối đa 6 địa bàn)
    XL->>CSDL: Cập nhật users.taste_prefs
    CSDL-->>XL: Xác nhận cập nhật
    XL-->>TD: Trả về TasteProfile đã lưu kèm updatedAt
    TD->>XL: GET /places/recommended
    XL->>XL: buildTasteUserVector(taste, seedTokens) từ PR-STEM
    XL->>XL: Chấm điểm PR-STEM, cộng boost địa bàn và áp trần 3/hạng mục
    XL-->>TD: Danh sách gợi ý kèm giải thích yếu tố phù hợp
```

*Hình 3.7: Biểu đồ tuần tự luồng khai báo Taste Profile*

Hình 3.8 trình bày luồng cộng đồng đề xuất địa điểm mới và quy trình quản trị viên phê duyệt để công bố chính thức.

```mermaid
sequenceDiagram
    autonumber
    participant TV as Thành viên
    participant XL as Tiến trình dịch vụ
    participant CSDL as Cơ sở dữ liệu
    participant QT as Quản trị viên

    TV->>XL: Gửi thông tin đề xuất địa điểm mới
    XL->>CSDL: Lưu đề xuất ở trạng thái chờ duyệt
    XL-->>TV: Xác nhận đã tiếp nhận đề xuất (201)
    QT->>XL: Tải danh sách đề xuất chờ kiểm duyệt
    XL-->>QT: Trả về danh sách chờ duyệt
    QT->>XL: Phê duyệt đề xuất địa điểm
    XL->>CSDL: Giao dịch nguyên tử: tạo quán, lưu ảnh đính kèm, chuyển trạng thái và ghi audit log
    CSDL-->>XL: Xác nhận hoàn tất giao dịch
    XL->>XL: Gọi enqueueEmbedPlace(placeId) để tính vector bất đồng bộ
    XL-->>QT: Phản hồi thành công kèm thông tin quán mới công bố
```

*Hình 3.8: Biểu đồ tuần tự luồng đề xuất địa điểm mới và kiểm duyệt quản trị*

Hình 3.9 biểu diễn vòng đời trạng thái của một đề xuất tiêu chí trong phòng bình chọn nhóm: mọi chuyển đổi từ trạng thái *Mở* sang *Đã áp dụng* hoặc *Đã bỏ* đều qua cập nhật có điều kiện để loại trừ ghi đè song song.

```mermaid
stateDiagram
    [*] --> Mo: Tạo đề xuất mới
    Mo --> ApDung: Áp dụng thành công
    Mo --> DaBo: Bỏ đề xuất thành công
    Mo --> Mo: Xung đột cập nhật (trả mã 409)
    ApDung --> [*]
    DaBo --> [*]

    Mo: Đang mở
    ApDung: Đã áp dụng
    DaBo: Đã bỏ
```

*Hình 3.9: Biểu đồ trạng thái vòng đời một đề xuất trong phòng bình chọn*

Hình 3.10 trình bày biểu đồ hoạt động của luồng tìm kiếm địa điểm lai ghép, bao gồm phân nhánh sang phân trang thường khi không có từ khoá và nhánh tính gợi ý sửa lỗi từ khoá khi kết quả rỗng.

```mermaid
flowchart TD
    A(["Tiếp nhận yêu cầu tìm kiếm địa điểm"]) --> B{"Vượt giới hạn tốc độ?"}
    B -->|Có| B1(["Từ chối quá tần suất (429)"])
    B -->|Không| C["Phân tích bộ lọc và giải mã con trỏ"]
    C --> D{"Con trỏ hợp lệ?"}
    D -->|Không| D1(["Báo lỗi dữ liệu (400)"])
    D -->|Có| E{"Có từ khoá, không con trỏ và sắp xếp mặc định?"}
    E -->|Không| F["Phân trang con trỏ theo thứ tự đã chọn"]
    E -->|Có| G["Chạy tìm kiếm lai ghép: các nhánh song song"]
    G --> G0["Ưu tiên lọc theo ý định khi không trùng tên chính xác"]
    G --> G1["Nhánh ngữ nghĩa: vector 1024 chiều (bge-m3), ngưỡng 0,62, dự phòng ≤ 0,45"]
    G --> G2["Nhánh lexical/FTS: trigram GIN kèm đồng nghĩa và to_tsquery"]
    G --> G3["Nhánh tên: chính xác, tiền tố, token, mờ"]
    G --> G4["Nhánh cấu trúc: suy luận hạng mục, quận, tag, mở 24/7"]
    G0 --> H["Chọn bộ trọng số theo trạng thái định danh"]
    G1 --> H
    G2 --> H
    G3 --> H
    G4 --> H
    H --> I["Hợp nhất RRF với k = max(10, floor(2*sqrt(N)))"]
    I --> J{"Danh sách hợp nhất rỗng?"}
    J -->|Có| F
    J -->|Không| K["Truy xuất bản ghi theo thứ hạng hợp nhất"]
    F --> L["Tập kết quả đầu ra"]
    K --> L
    L --> M{"Không có kết quả và từ khoá từ 3 ký tự?"}
    M -->|Có| M1["Tính gợi ý sửa từ khoá bằng trigram"]
    M -->|Không| N["Bỏ qua gợi ý sửa lỗi"]
    M1 --> O["Ghi sự kiện tìm kiếm bất đồng bộ"]
    N --> O
    O --> P(["Trả về danh sách kết quả và siêu dữ liệu"])
```

*Hình 3.10: Biểu đồ hoạt động luồng tìm kiếm địa điểm lai ghép*

Hình 3.11 trình bày biểu đồ hoạt động gồm hai pha của luồng đăng bài và phát hiện địa điểm nhắc tên trong nội dung.

```mermaid
flowchart TD
    A(["Thành viên gửi yêu cầu đăng bài"]) --> B{"Đã xác thực và trong giới hạn tốc độ?"}
    B -->|Không| B1(["Từ chối (401 hoặc 429)"])
    B -->|Có| C{"Trùng khoá lũy đẳng đã xử lý?"}
    C -->|Có| C1(["Trả về bản ghi bài đăng cũ"])
    C -->|Không| D{"Dữ liệu đầu vào hợp lệ?"}
    D -->|Không| D1(["Báo lỗi đầu vào (400)"])
    D -->|Có| E{"Có chỉ định địa điểm?"}
    E -->|Có| E1{"Địa điểm tồn tại?"}
    E1 -->|Không| E2(["Báo không tìm thấy (404)"])
    E1 -->|Có| F
    E -->|Không| F["Kiểm tra quyền sở hữu tệp ảnh đính kèm"]
    F --> G["Giao dịch lưu bài đăng và danh sách ảnh"]
    G --> H{"Lưu thành công?"}
    H -->|Không| H1(["Báo lỗi máy chủ (500)"])
    H -->|Có| I{"Bài đăng chưa gắn địa điểm?"}
    I -->|Có| J["Gọi enqueuePlaceDetect chạy nền trong tiến trình"]
    I -->|Không| K
    J --> K(["Trả về bài đăng vừa tạo (201)"])

    K -.->|Xử lý nền| W1(["Tác vụ phát hiện địa điểm bắt đầu"])
    W1 --> W2["Tìm bài chưa gắn thẻ và chưa có gợi ý"]
    W2 --> W3{"Có bài cần xử lý?"}
    W3 -->|Không| W9(["Kết thúc chu kỳ"])
    W3 -->|Có| W4["Nạp danh mục địa điểm ứng viên"]
    W4 --> W5["Chuẩn hoá nội dung và xếp hạng khớp tên"]
    W5 --> W6{"Có địa điểm phù hợp?"}
    W6 -->|Không| W9
    W6 -->|Có| W7["Giao dịch lưu thông báo gợi ý và dấu xử lý"]
    W7 --> W8["Phát sự kiện thời gian thực sau commit"]
    W8 --> W9
```

*Hình 3.11: Biểu đồ hoạt động luồng đăng bài và phát hiện địa điểm*

## 3.6. Thiết kế thuật toán và phân hệ trí tuệ nhân tạo

Phân hệ trí tuệ nhân tạo và truy xuất thông tin là hạt nhân nghiệp vụ của Rendez, gồm sáu mô-đun liên kết chặt chẽ: (1) bộ phân tích ngôn ngữ tự nhiên tiếng Việt; (2) tìm kiếm lai ghép đa nhánh với RRF động; (3) Taste Profile cùng pipeline gợi ý cá nhân hóa và cold-start dùng mô hình **PR-STEM**; (4) thuật toán tổng hợp gu nhóm **LAGA**; (5) tín hiệu đồ thị **Hetero-LightGCN** bổ trợ trong pipeline gợi ý; và (6) bộ phát hiện địa điểm theo ngữ cảnh bài đăng cùng chấm điểm phòng nhóm.

### 3.6.1. Bộ phân tích ngôn ngữ tự nhiên tiếng Việt và bóc tách thực thể

Truy vấn người dùng trong ngữ cảnh ẩm thực Đà Nẵng thường pha trộn từ khóa tự do, tên quận, mức ngân sách bình dân và cả ý định loại trừ (*"cà phê yên tĩnh ở Sơn Trà dưới 65k không ồn"*). Gói dùng chung `@rendez/schema` (`natural-query`) cài đặt bộ phân tích tất định dùng chung giữa trình duyệt và máy chủ theo các bước:

1. **Chuẩn hóa Unicode và tách token giữ ranh giới mệnh đề:** Đưa chuỗi về dạng chuẩn tổ hợp `NFD`, loại bỏ dấu thanh, chuyển `đ/Đ → d`, viết thường và bảo toàn dấu `,` `;` làm ranh giới mệnh đề nhằm ngăn cụm phủ định ở vế sau lan sang vế trước.
2. **Nhận diện ngữ cảnh chống đảo nghĩa và chống đồng âm dấu:** Duy trì danh sách ngoại lệ `NON_NEGATION_AFTER_KHONG` (`"không gian"`, `"không khí"`) để câu *"cà phê không gian yên tĩnh"* không bị hiểu nhầm thành phủ định; áp dụng khớp theo cụm từ chính xác có dấu đối với các cặp đồng âm dễ nhầm.
3. **Bóc xuất 8 nhóm ràng buộc có cấu trúc và đọc giá số:** Trích xuất đồng thời loại hình dương/âm, quận dương/âm, các từ khóa không gian/nhu cầu, mở cửa `24/7`, khoảng cách gần tôi, địa danh tham chiếu và khoảng ngân sách dạng số tiếng Việt ánh xạ về 3 bậc giá. Các cụm đã khớp được gỡ bỏ khỏi chuỗi gốc để tạo **truy vấn phần dư (`residualQuery`)** truyền cho nhánh vector và từ khóa.
4. **Cơ chế Bảo vệ thực thể (`Entity Guard`) và Tự nới lỏng (`Auto-Relaxation`):** Tại `hybrid.ts` (`promotePlaceFilters`), hệ thống chỉ nâng các ràng buộc bóc được thành điều kiện lọc SQL cứng khi truy vấn không khớp chính xác tên riêng của một quán (`guardNames.exact.length === 0`). Nếu sau khi lọc cứng tập kết quả rỗng, hệ thống tự động quay về tìm trên truy vấn gốc kèm cờ `relaxedFilters = true`.

### 3.6.2. Hệ thống tìm kiếm lai ghép đa nhánh trên PostgreSQL

Hệ thống tìm kiếm của Rendez (`hybrid.ts`, `rrf.ts`, `name-matcher.ts`, `lexical.ts`, `intent.ts`, `dense.ts`) chạy song song các nhóm truy xuất rồi hợp nhất bằng RRF có trọng số phụ thuộc trạng thái định danh của truy vấn:

- **Bốn mức khớp tên (`name-matcher.ts`):** Truy vấn trên cột tên đã chuẩn hóa `immutable_search_normalize(p.name)`, tách thành bốn danh sách ưu tiên riêng: khớp chính xác toàn chuỗi (`exact`), khớp tiền tố (`prefix`), khớp toàn bộ token (`tokens`) và khớp mờ trigram (`fuzzy`, chỉ chạy khi ba danh sách đầu rỗng, truy vấn dài từ 4 ký tự, ngưỡng `word_similarity >= 0.35`).
- **Hai nhánh từ khoá (`lexical.ts`):** Mở rộng cụm đồng nghĩa miền ẩm thực rồi xếp hạng bằng hàm kết hợp độ tương đồng trigram (`pg_trgm`) trên chỉ mục GIN, đồng thời chạy thêm Postgres FTS trên `search_tsv` với trọng số riêng $1{,}4$.
- **Nhánh suy luận cấu trúc (`intent.ts`):** Chấm điểm độ chồng lấp hạng mục, quận, thẻ tag và cờ mở `24/7`.
- **Nhánh ngữ nghĩa vector (`dense.ts`, `embeddings.ts`):** Sử dụng `Xenova/bge-m3` ($d = 1024$, `halfvec`) chạy qua `ml-service` hoặc `@huggingface/transformers`, truy vấn lân cận cosine trên `place_embeddings` với `hnsw.iterative_scan = relaxed_order`, cắt ngưỡng `MAX_COSINE_DISTANCE = 0,62`; khi truy vấn không có bất kỳ tín hiệu lexical hay cấu trúc nào, danh sách dense được lọc thêm với ngưỡng dự phòng `distance <= 0,45`. Truy vấn được chuẩn hoá qua bộ nhớ đệm 2 tầng (`LRUCache` 100 mục + Redis) và cầu dao `cockatiel` (ngắt 30 giây sau 3 lỗi liên tiếp, timeout 3 giây), tự hạ cấp về các nhánh còn lại khi dịch vụ nhúng gặp sự cố.

Điểm hợp nhất và hằng số làm mịn thích ứng được tính theo công thức:

$$S(d) = \sum_{r \in R} \frac{w_r(\text{ev})}{k(N) + \mathrm{rank}_r(d)} \tag{3.1}$$

$$k(N) = \max\left(10,\ \left\lfloor 2\sqrt{N} \right\rfloor\right) \tag{3.2}$$

Trong đó:
- $r$: một nhánh xếp hạng đầu vào thuộc tập $R$ (mỗi nhánh lấy tối đa `HYBRID_POOL = 50` ứng viên).
- $\mathrm{rank}_r(d)$: thứ hạng của địa điểm $d$ ở nhánh $r$ (bắt đầu từ $1$).
- $w_r(\text{ev})$: trọng số chọn theo trạng thái định danh $\text{ev}$ và cờ `isPureIntentQuery`, xác định bởi nhánh điều kiện trong `runHybridPass` (Bảng 3.8).
- $N$: tổng số địa điểm đang công bố; trên corpus hiện hành $N = 1.729$ (hoặc 1.728 bản ghi đã công bố ở DB phát triển) cho $k(N) = \max(10, \lfloor 2\sqrt{1729} \rfloor) = 83$.

**Bảng 3.8: Trọng số các chế độ bằng chứng định danh trong `runHybridPass`**

| Chế độ bằng chứng ($\text{ev}$) | `exact` | `prefix` | `tokens` | `fuzzy` | `lexical` | `fts` | `structured` | `dense` |
|---|---|---|---|---|---|---|---|---|
| 1. Khớp tên chính xác (`hasExact && !isPureIntentQuery`) | 6,0 | 3,0 | 2,0 | — | 1,0 | 1,4 | 0,0 | 0,0 |
| 2. Khớp tiền tố/token (`!isPureIntentQuery && (hasPrefix \|\| hasTokens)`) | — | 2,8 | 1,6 | — | 1,0 | 1,4 | 1,0 | 2,4 |
| 3. Khớp mờ (`!isPureIntentQuery && hasFuzzy`) | — | — | — | 3,2 | 1,0 | 1,4 | 0,8 | 2,6 |
| 4. Truy vấn thuần ý định có thuộc tính cấu trúc (`hasCategoryAttr`) | 2,0 | 0,75 | 0,75 | — | 1,0 | 1,4 | 1,8 | 2,4 |
| 5. Truy vấn trừu tượng (không tên, không thuộc tính) | — | — | — | — | 1,0 | 1,4 | 0,8 | 2,8 |

Sau khi hợp nhất RRF, điểm cuối được tính bằng điểm liên quan $0{,}72 \cdot \text{normRRF} + 0{,}28 \cdot \text{fieldScore}$ cộng **boost ngữ cảnh** (`computeContextualBoost`): khớp thẻ mềm (tối đa $+0{,}18$), ràng buộc giá mềm ($+0{,}10$/$+0{,}14$ nếu thoả, $-0{,}06$ nếu vi phạm), phân rã khoảng cách $\exp(-d/4)$ với trọng số $0{,}35$ khi sắp theo khoảng cách hoặc $0{,}14$ khi không, $+0{,}02$ nếu có ảnh và cận dưới Wilson của tỉ lệ đánh giá tích cực nhân $0{,}08$.

**Cơ chế Bảo vệ thực thể và Tự nới lỏng** chạy trước khi truy xuất như mô tả ở mục 3.6.1. Toàn bộ tham số phía trên lấy trực tiếp từ `backend/src/lib/search/hybrid.ts`, `dense.ts`, `name-matcher.ts` và `rrf.ts`.

```text
Thuật toán 3.1: Tìm kiếm lai ghép có trọng số theo trạng thái định danh
Đầu vào: Truy vấn văn bản Q, bộ lọc gốc F, kích thước corpus N
Đầu ra:  Danh sách địa điểm đã xếp hạng kèm cờ relaxedFilters (nếu nới lỏng)

1:  Q_norm ← NormalizeNFD(Q)
2:  guardNames ← MatchFourTierNames(Q_norm, F)
3:  promotion ← PromoteNaturalFilters(Q, F)
4:  Nếu guardNames.exact = ∅ và promotion.hasPromotedConstraints:
      Thử truy xuất với promotedFilters và residualQuery
      Nếu tập kết quả khác rỗng → trả kết quả
      Ngược lại nới lỏng về (Q, F) kèm relaxedFilters ← true
5:  Chạy song song các nhóm truy xuất (pool = 50):
      [L_exact, L_prefix, L_tokens, L_fuzzy] ← MatchFourTierNames(Q_eff, F_eff)
      L_lexical ← FieldBoostedTrigramGIN(Q_eff + Synonyms, F_eff)
      L_fts     ← PostgresFTS(Q_eff, F_eff)
      L_structured ← IntentAttributeOverlap(Intent(Q_eff), F_eff)
      L_dense   ← DenseHalfvecCosine(Q_eff, F_eff, ≤ 0.62; fallback ≤ 0.45)
6:  Chọn bộ trọng số W theo 5 chế độ bằng chứng ở Bảng 3.8
7:  k ← max(10, floor(2 * sqrt(N))); hợp nhất S(d) theo công thức (3.1)
8:  Điểm cuối ← 0.72*normRRF + 0.28*fieldScore + ContextualBoost
9:  Trả về danh sách xếp hạng kèm gợi ý sửa lỗi trigram khi kết quả rỗng
```

### 3.6.3. Gợi ý cá nhân hóa với Taste Profile, PR-STEM và tín hiệu cộng tác

#### Taste Profile

Thành viên khai báo gu chủ động qua trường JSON `users.taste_prefs` (không tạo bảng riêng), truy cập bằng `GET /me/taste` và `PUT /me/taste`; giao diện hiển thị banner onboarding ở trang Khám phá (có dự phòng lưu cục bộ) và thẻ Taste Profile trong trang Cài đặt.

**Bảng 3.9: Thành phần Taste Profile và giới hạn hợp lệ**

| Trường | Kiểu | Ràng buộc | Vai trò trong gợi ý |
|---|---|---|---|
| `vibes` | mảng chuỗi | Tối đa 10 mục, không trùng; giá trị hợp lệ: `cafe`, `restaurant`, `street-food`, `bakery`, `bar`, `dessert`, `entertainment` | Tạo token onboarding có trọng số 2 khi dựng vector người dùng PR-STEM |
| `priceLevel` | số nguyên hoặc `null` | 1, 2 hoặc 3 | Bổ sung token mức giá khi không có vibes hoặc kết hợp trong vector |
| `districts` | mảng chuỗi | Tối đa 6 địa bàn thuộc danh mục chuẩn Đà Nẵng | Cộng $+0{,}15$ khi địa điểm gợi ý thuộc địa bàn đã khai báo |
| `updatedAt` | chuỗi thời gian | `null` hoặc ISO | Theo dõi thời điểm cập nhật gu |

#### Mô hình PR-STEM

PR-STEM là **một mô hình duy nhất** cho cold-start và cá nhân hóa, không phải họ nhiều biến thể. Mô hình được nạp từ `backend/data/models/pr-stem.json` và chạy trên CPU thông qua `backend/src/lib/ai/pr-stem.ts` cùng `pr-stem-runtime.ts`.

**Bảng 3.10: Siêu tham số và cấu trúc mô hình PR-STEM**

| Tham số | Giá trị | Ghi chú |
|---|---|---|
| Số chiều băm $D$ | 8192 | Không gian token băm cố định |
| Hạng (rank) | 0 | Thành phần low-rank $A, B$ không hoạt động; logit còn prior + additive |
| Số tham số | 24.578 | Đếm trực tiếp từ tệp trọng số |
| Kích thước tệp | 179.735 byte (0,1714 MB) | Nạp một lần vào bộ nhớ đệm runtime |
| Trọng số IDF | `idf = true` | Nhân vào số hạng additive theo token |
| Chuẩn hóa độ dài | `lengthNorm = false` | Không chia theo độ dài tập token |
| Nhiệt độ $\tau$ | 1,0 | Điểm xếp hạng $\sigma(\text{logit}/\tau)$ |
| Tập huấn luyện | 80.735 địa điểm nhiều thành phố, 8.000 chuyến, 6.000 mẫu train, 1.000 mẫu test | Benchmark ngoài; Đà Nẵng chưa có tương tác trong giao thức cold-start |
| Đánh giá | Recall@10, nDCG@10, MRR@10, coverage@10 | Bootstrap 10.000 vòng, seed 42; kiểm định Holm trên 15 so sánh baseline × chỉ số |

Logit của địa điểm $i$ với hồ sơ người dùng $x_u$ gồm prior bias, tổng trọng số prior trên token, personal bias và tổng trọng số personal nhân $x_{u,t}$ nhân `idf` của token; `scorePlaces` sắp xếp theo logit giảm dần và trả về giải thích top token đóng góp (`buildPrStemExplain`) cho giao diện.

#### Pipeline gợi ý

Quy trình `getRecommendedPlaces` trong `backend/src/lib/recommendations.ts` trải qua các bước:

1. **Tín hiệu thuộc về hạt giống:** `scoreAffinity` đọc `interaction_events` trong cửa sổ **90 ngày**, suy giảm theo bán rã **30 ngày** ($\exp(-\ln 2 \cdot \Delta t / 30)$), loại sự kiện hiển thị, lọc tổng trọng số dương ròng và lấy tối đa **50 hạt giống**. Mỗi hạt giống nén bằng $\max(\text{pos}) + \ln(1 + \sum \text{pos})$.
2. **Lọc cộng tác và nội dung:** Đọc `affinity_cache` cho hàng xóm đồng xuất hiện; dựng cụm vector hạt giống (tối đa 24 hạt giống, ưu tiên 5 hạt giống đầu với hệ số 1,35) qua `place_embeddings` + HNSW, trừ nhóm hạt giống phản hồi âm với hệ số Rocchio **$\beta = 0{,}5$**; nếu không có điểm nội dung, dự phòng thuộc tính **0,55 hạng mục + 0,30 địa bàn + 0,15 thẻ trùng**; trộn trọng số lọc cộng tác $\min(0{,}7, 0{,}55 + 0{,}15 \cdot |S|/10)$ và phần còn lại cho nội dung.
3. **Tín hiệu ngữ cảnh:** cộng khoảng cách **$0{,}12 \cdot e^{-d/4}$**, cộng **$+0{,}08$** khi đang mở cửa, cộng boost khung giờ trong ngày (0,06–0,10 theo hạng mục và giờ), nhân phạt số lần hiển thị **$0{,}88^{\min(\text{imp},5)}$**, và cộng tín hiệu đồ thị **Hetero-LightGCN** với hệ số **$0{,}22 \cdot gScore$** (`scoreHeteroLightGcn`).
4. **Đa dạng hóa:** `rerankWithMmr` với **$\lambda = 0{,}75$**, trần **3 địa điểm/hạng mục**; nếu còn thiếu suất thì bù bằng nhánh cold-start và giữ một suất khám phá khi giới hạn từ 6 trở lên.
5. **Cold-start:** khi chưa có lịch sử tương tác, `getPrStemColdStart` dựng vector người dùng từ **PR-STEM + Taste Profile + hạt giống đã lưu/đã đánh giá** (`place_save`, `review` mức tốt/must-try), chấm điểm toàn catalog, cộng $+0{,}15$ cho địa bàn trong gu và áp trần 3/hạng mục; nếu không có tín hiệu nào, hệ thống dùng **bộ xếp hạng dự phòng xác suất** trên SQL gồm Bayesian **0,50** (trung bình tiên nghiệm 3,8, $m = 10$), siêu dữ liệu **0,30** (ảnh 0,35, mô tả >10 ký tự 0,20, giờ mở cửa 0,20, thẻ 0,15, điện thoại 0,10), độ mới **0,15** và nhiễu tất định theo khung giờ **0,05**.

Hình 3.18 tóm tắt quy trình gợi ý cá nhân hóa và tổng hợp gu nhóm.

```mermaid
flowchart TD
    Taste["Taste Profile (vibes, priceLevel, districts)"] --> Blend["Bộ xếp hạng lai"]
    Affinity["Affinity 90 ngày · half-life 30 ngày · tối đa 50 hạt giống"] --> Blend
    Content["Cụm vector hạt giống bge-m3 + HNSW · Rocchio beta = 0,5"] --> Blend
    Context["Tín hiệu ngữ cảnh: khoảng cách, đang mở, khung giờ"] --> Blend
    Graph["Hetero-LightGCN · 0,22 * gScore"] --> Blend
    Blend --> MMR["MMR lambda = 0,75 · trần 3 địa điểm/hạng mục"] --> Out["Danh sách gợi ý cá nhân hóa"]
    Cold["Cold-start: PR-STEM + Taste Profile + hạt giống lưu/đánh giá"] --> MMR
    Fallback["Dự phòng xác suất SQL khi không có tín hiệu"] --> Out
    Group["Phòng nhóm: LAGA max_i rank_i(p) + khoảng cách công bằng"] --> RoomOut["Danh sách ứng viên nhóm"]
```

*Hình 3.18: Quy trình gợi ý cá nhân hóa PR-STEM và phòng nhóm LAGA*

Giao thức đánh giá PR-STEM tách train/validation/test (dữ liệu nhiều thành phố), chọn siêu tham số trên validation và chấm test một lần; Đà Nẵng là thành phố chưa có tương tác khi đánh giá cold-start. Kết quả chi tiết ở mục 4.5.4.

### 3.6.4. Tổng hợp gu nhóm thích ứng LAGA

Phòng nhóm cộng tác tổng hợp độ hài lòng của các thành viên bằng thuật toán **LAGA (Learned Adaptive Group Aggregation)** cài đặt trong `backend/src/lib/room-recommendations.ts`. Với từng thành viên $i$, hệ thống dựng vector PR-STEM từ Taste Profile, tiêu chí phòng và hạt giống đã lưu/đánh giá của thành viên, chấm điểm sigmoid $s_i(p) \in [0, 1]$ cho mọi ứng viên $p$, rồi đổi thành percentile hạng trong tập ứng viên:

$$\text{score}_{\text{LAGA}}(p) = \max_i \mathrm{rank}_i(p), \qquad \mathrm{rank}_i(p) \in [0, 1] \tag{3.3}$$

Trọng số của tổ hợp tuyến tính 17 đặc trưng hạng được học trên 500 nhóm validation bằng mục tiêu listwise softmax và chọn theo tổng recall@10 + nDCG@10; kết quả chọn đúng một đặc trưng `rank_max = 1,0`, các trọng số còn lại bằng 0. Kết hợp với xếp hạng nhóm, khoảng cách công bằng giữa các thành viên đã ghim vị trí được tính là $0{,}6 \cdot \bar{d} + 0{,}4 \cdot d_{\max}$ (mục 3.6.6) và điểm khoảng cách $0{,}35 \cdot e^{-\text{fairDist}/4}$.

Trên 500 nhóm test (kích thước 3–5 thành viên, cùng vùng đến, hạt giống 42), LAGA đạt recall@10 = 0,1571, nDCG@10 = 0,2053, MRR@10 = 0,4580, vượt gộp vector trung bình (0,1404/0,1820/0,4296) và Nash thích ứng (0,1437/0,1875/0,4445); kiểm định paired bootstrap 10.000 vòng hiệu chỉnh Holm cho thấy LAGA vượt average trên cả ba chỉ số ($p_{\text{Holm}} \le 0{,}0318$) và vượt Nash trên recall@10/nDCG@10 ($p_{\text{Holm}} \le 0{,}0042$), còn MRR@10 so với Nash có khoảng tin cậy chứa 0 ($p_{\text{Holm}} = 0{,}2444$).

### 3.6.5. Phát hiện địa điểm theo ngữ cảnh bài đăng

- **Phát hiện địa điểm từ nội dung (`ranking.ts`):** Chấm điểm ứng viên trên nội dung đã bỏ dấu theo 5 tín hiệu: khớp nguyên cụm tên quán $\ge 4$ ký tự ($+60$), khớp từng token tên ($+12/\text{token}$), khớp thẻ tag ($+10/\text{tag}$), từ khóa loại hình ($+8$), quận ($+8$) hoặc tên đường ($+6$)/thành phố ($+5$), cộng phần phá hòa chất lượng ($0{,}6\,\bar{r} + \min(v, 5000)/5000$). Hàm chạy đồng thời lúc người dùng gõ bài (`GET /places/suggestions`) và ở tác vụ `place-detect` chạy mỗi 5 phút bằng `croner` kèm khóa tư vấn.

### 3.6.6. Chấm điểm khoảng cách công bằng và tiêu chí phòng nhóm

Hàm `getRoomRecommendations` biên dịch tiêu chí từng thành viên bằng toán tử **HOẶC (OR)** trong cùng trường `category`/`district` của một người (giữ `priceMax` mới nhất, kiểm tra độc lập điều kiện loại trừ và từ khóa), sau đó tính khoảng cách trắc địa `@turf/distance` tới mọi thành viên đã ghim vị trí $u \in M_{\text{đã ghim}}$:

$$\text{fairDistance}(c) = 0{,}6 \cdot \bar{d}(c) + 0{,}4 \cdot d_{\max}(c) \tag{3.4}$$

Trong đó $\bar{d}(c)$ là khoảng cách trung bình (km) và $d_{\max}(c)$ là khoảng cách tới thành viên xa nhất. Danh sách ứng viên kết hợp điểm hài lòng LAGA, khoảng cách công bằng, ưu tiên ứng viên đang mở cửa, đề xuất được ghim và số phiếu bầu, kèm nhận định mức đồng thuận (aligned/balanced/conflict) theo độ phân tán cosine giữa các vector thành viên.

## 3.7. Thiết kế dữ liệu và quy trình chuẩn hóa corpus

Lược đồ cơ sở dữ liệu gồm **38 model (bảng) và 14 kiểu liệt kê (Enum)** quản lý qua thư mục `backend/prisma/migrations`, đạt chuẩn hóa 3NF. Taste Profile được lưu trong trường JSON `users.taste_prefs` của bảng `users`, không thêm bảng. Bảng 3.11 tóm tắt phân nhóm 38 bảng theo **9 miền nghiệp vụ**; chi tiết cấu trúc bảng `places` và danh mục 14 Enum trình bày trong Phụ lục C (Bảng C.1 và Bảng C.2).

**Bảng 3.11: Tổng hợp các nhóm bảng dữ liệu theo miền nghiệp vụ (38 bảng, 9 miền)**

| Miền nghiệp vụ | Số bảng | Vai trò chính |
|---|---|---|
| Tài khoản và phiên | 4 | `User` (kèm trường JSON `taste_prefs`), `Session`, `Account`, `Verification` |
| Quan hệ xã hội | 1 | `Follow` lưu quan hệ theo dõi một chiều |
| Địa điểm, đánh giá & đề xuất | 12 | `Place`, `Tag`, `PlaceTag`, `Source`, `PlaceSource`, `PlaceImage`, `Review`, `ReviewImage`, `ReviewHelpfulVote`, `PlaceReport`, `PlaceSubmission`, `PlaceEmbedding` |
| Nội dung và tương tác | 7 | `Post`, `PostImage`, `PostLike`, `PostSave`, `Comment`, `CommentLike`, `InteractionEvent` (phân vùng theo tháng) |
| Bộ sưu tập | 3 | `Collection`, `CollectionPlace`, `CollectionLike` |
| Phòng nhóm cộng tác | 5 | `Room`, `RoomMember`, `RoomProposal`, `RoomCandidate`, `RoomVote` |
| Thông báo | 2 | `Notification`, `PlaceSuggestionNotification` |
| Định vị và địa danh | 1 | `CityLandmark` lưu mốc địa danh công khai Đà Nẵng (GPS đồng bộ mã hóa lưu trong Redis/bộ nhớ đệm ngắn hạn) |
| Hạ tầng và kiểm toán | 3 | `IdempotencyKey`, `AffinityCache`, `AuditLog` |

Tổng kiểm tra: 4 + 1 + 12 + 7 + 3 + 5 + 2 + 1 + 3 = **38 bảng**, khớp đúng lược đồ `backend/prisma/schema.prisma`.

### 3.7.1. Quy trình làm sạch, chuẩn hóa dữ liệu và thống kê phân bố corpus

Nguồn dữ liệu địa điểm là tập biên tuyển tổng hợp từ web và OpenStreetMap [17], được hợp nhất và chuẩn hóa về một tệp phát hành duy nhất `data/places.json`, đi qua đường ống xử lý trong `clean-and-validate-corpus.ts` và `embed-places.ts` gồm 5 bước trước khi đưa vào PostgreSQL:

1. **Loại bỏ nhiễu phi ẩm thực (`isNonFnbPlace`):** Chặn các địa điểm không thuộc nhóm ăn uống/giải trí ẩm thực thông qua danh sách thẻ loại trừ và mẫu biểu thức chính quy tiếng Việt không dấu.
2. **Chuẩn hóa phân loại và tên hành chính:** Ánh xạ phân loại chi tiết về đúng 7 hạng mục chuẩn (`restaurant`, `cafe`, `street-food`, `bar`, `bakery`, `dessert`, `entertainment`); quy chiếu tên phường/xã cũ và mới về đúng 12 địa bàn thuộc danh mục chuẩn `DANANG_DISTRICTS_CANONICAL` theo địa giới hành chính Đà Nẵng 2025 (`DISTRICT_ALIAS`).
3. **Kiểm định ranh giới hình học (`@turf/boolean-point-in-polygon`):** Đối chiếu từng cặp tọa độ với đa giác hành chính `danang-districts.geojson`, chỉnh sửa các điểm geocode nhảy bờ sông Hàn (`COORD_FIXES_BY_NAME`) và tách giãn tọa độ trùng lặp (`destackCoordinates`).
4. **Hợp nhất ảnh thực tế và khử trùng lặp:** Gộp các bản ghi trùng cặp (tên chuẩn hóa, địa bàn) bằng cách giữ lại bản ghi giàu siêu dữ liệu và hợp nhất tập thẻ tags; kết quả được ghi duy nhất vào tệp phát hành chuẩn `data/places.json` (**1.729 địa điểm**), dùng cho cả `backend/scripts/seed.ts` và dữ liệu thử nghiệm giao diện. Tệp `backend/data/places.json` là bản sao cũ không được `seed.ts` đọc (đường dẫn ảnh thiếu tiền tố `data/`); nguồn chuẩn duy nhất là `data/places.json` ở gốc kho.
5. **Sinh và đồng bộ vector nhúng gia tăng (`embed-places.ts`):** Ghép văn bản mô tả ngữ nghĩa đầy đủ gồm tên quán, nhãn hạng mục tiếng Việt, mã hạng mục, quận, thẻ phân loại và mô tả chi tiết, sau đó tính mã băm `SHA-256` thành cột `content_hash` để chỉ gọi mô hình `Xenova/bge-m3` cho các địa điểm mới hoặc thay đổi nội dung.

Bảng 3.12 thống kê phân bố hạng mục, phân bố địa bàn và độ phủ siêu dữ liệu đo trực tiếp trên cơ sở dữ liệu PostgreSQL hiện hành (`rendez-postgres`). Một bản ghi trong 1.729 địa điểm chưa có `published_at` (1.728 địa điểm đã công bố); các trường khác được tính trên toàn bộ địa điểm chưa xoá mềm.

**Bảng 3.12: Thống kê phân bố và độ phủ siêu dữ liệu trên cơ sở dữ liệu hiện hành (1.729 địa điểm)**

| Nhóm thống kê | Chi tiết giá trị đo thực tế | Tỷ lệ / Nhận xét kỹ thuật |
|---|---|---|
| Phân bố theo 7 hạng mục | Quán ăn 798, Cà phê 486, Quán bar 119, Ăn vặt 104, Tiệm bánh 102, Tráng miệng 71, Giải trí 49 | Tập trung đúng nhu cầu ăn uống và hẹn hò (`restaurant` 46,2%, `cafe` 28,1%) |
| Phân bố theo 12 địa bàn | Hải Châu 372, Ngũ Hành Sơn 254, Thanh Khê 244, An Hải 206, Hòa Cường 192, Sơn Trà 110, Liên Chiểu 88, Cẩm Lệ 81, Hòa Khánh 73, Hòa Xuân 59, An Khê 27, Hải Vân 23 | Hiện diện tại toàn bộ 12 địa bàn (phường/xã) chuẩn Đà Nẵng 2025; Hải Châu chiếm 21,5% |
| Địa điểm đã công bố | 1.728 / 1.729 địa điểm có `published_at` và chưa xoá mềm | 1.703 `open`, 26 `unknown`; 1 bản ghi chưa công bố |
| Tọa độ địa lý (`lat`, `lng`) | 1.729 / 1.729 địa điểm có đầy đủ và hợp lệ | **100,0%** phục vụ cụm bản đồ và tính khoảng cách phòng nhóm chính xác |
| Địa chỉ và địa bàn | 1.729 / 1.729 địa điểm có `address` và `district` | **100,0%** cho phép lọc theo địa bàn và hiển thị chỉ đường |
| Thẻ phân loại (`tags`) | 1.729 / 1.729 địa điểm có tối thiểu 1 thẻ trong `place_tags` | **100,0%** giúp nhánh suy luận cấu trúc và vector `bge-m3` hoạt động hiệu quả |
| Ảnh địa điểm thật (`images`) | 1.564 / 1.729 địa điểm có ảnh nội bộ (kèm biến thể WebP) | **90,5%**; 165 địa điểm còn lại dùng placeholder theo hạng mục |
| Giờ mở cửa (`openingHours`) | 1.535 / 1.729 địa điểm có giờ mở cửa | **88,8%** hỗ trợ nhãn "đang mở/đã đóng" trên thẻ địa điểm |
| Mô tả dài hơn 50 ký tự (`description`) | 449 / 1.729 địa điểm có mô tả dài hơn 50 ký tự (1.602 địa điểm có mô tả khác rỗng) | **26,0%** mô tả đủ giàu ngữ cảnh cho tìm kiếm ngữ nghĩa |
| Số điện thoại (`phone`) | 1.344 / 1.729 địa điểm có số liên hệ | **77,7%** |
| Xác minh thực địa (`verified`) | 1.176 / 1.729 địa điểm được đánh dấu đã xác minh | **68,0%** |
| Vector nhúng (`place_embeddings`) | 1.728 / 1.728 địa điểm đã công bố có vector `halfvec(1024)` (khớp `backend/data/eval/vector-recall-audit.json`) | **100,0%** trên tập đã công bố; 1 bản ghi chưa công bố nằm ngoài phạm vi kiểm toán |
| Mức giá (`priceLevel`) | 1.729 / 1.729 địa điểm có nhãn giá 1–3 | **100,0%** phủ bộ lọc giá và tín hiệu gu |
| Đánh giá (`reviews`) | Tối đa 192 đánh giá mẫu theo seed: 12 từ `seed.ts` và 180 từ `seed-rich-demo.ts` khi bật `SEED_RICH_DEMO=true` | Số bản ghi thực tế trong cơ sở dữ liệu phụ thuộc cờ seed và có thể thay đổi do đánh giá người dùng; không phải hằng số của corpus |

Hình 3.12 mô tả sơ đồ lớp các miền nghiệp vụ chính trong hệ thống, thống nhất ngôn ngữ tiếng Việt và tách biệt lớp nghiệp vụ `DichVuTimKiem` cùng `DichVuGoiY`.

```mermaid
classDiagram
    class NguoiDung {
        +Chuoi ma
        +Chuoi tenHienThi
        +Chuoi dinhDanh
        +Chuoi email
        +Json guCaLoai
        +Bool hoSoRiengTu
        +ThoiGian ngayTao
        +dangKy()
        +dangNhap()
        +capNhatHoSo()
        +capNhatGu()
        +theoDoi(nguoiKhac)
    }
    class DiaDiem {
        +Chuoi ma
        +Chuoi ten
        +Chuoi diaChi
        +Chuoi quan
        +HangMuc hangMuc
        +SoNguyen mucGia
        +SoThuc viDo
        +SoThuc kinhDo
        +TrangThai trangThai
        +locDanhSach(boLoc)
        +xemChiTiet(ma)
        +xemBanDo(khungNhin)
    }
    class DanhGia {
        +MucHaiLong mucDanhGia
        +Chuoi noiDung
        +Chuoi[] monNenThu
        +ThoiGian ngayTao
        +taoDanhGia()
        +capNhatDanhGia()
        +binhChonHuuIch()
    }
    class BaiDang {
        +Chuoi noiDung
        +ThoiGian ngayTao
        +taoBaiDang()
        +phatHienDiaDiem()
        +thichBai()
        +luuBai()
    }
    class BoSuuTap {
        +Chuoi ten
        +Chuoi moTa
        +Bool riengTu
        +themDiaDiem(diaDiem)
        +sapXepThuTu()
        +thichBoSuuTap()
    }
    class PhongNhom {
        +Chuoi maMoi
        +Chuoi tenPhong
        +Json boLocChung
        +taoPhong()
        +thamGia(tenHienThi)
        +themTieuChi(tieuChi)
        +xepHangLAGA()
    }
    class TieuChiPhong {
        +Chuoi truong
        +Chuoi giaTri
        +ThoiGian ngayTao
        +moTaTiengViet()
    }
    class ThongBao {
        +LoaiThongBao loai
        +Bool daDoc
        +ThoiGian ngayTao
        +danhDauDaDoc()
        +phatThoiGianThuc()
    }
    class DichVuTimKiem {
        +nhungVanBan(truyVan)
        +xepHangTuKhoa(truyVan)
        +khopTenVaTienTo(truyVan)
        +suyLuanCauTruc(truyVan)
        +hopNhatRRF(danhSach, k)
        +timKiemLaiGhep(boLoc)
    }
    class DichVuGoiY {
        +dungVectorGu(nguoiDung)
        +chamDiemPRSTEM(diaDiem)
        +tinhDiemHanhVi(nguoiDung)
        +dangHoaMMR(danhSach)
        +goiYCaNhanHoa(nguoiDung)
    }

    NguoiDung "1" --> "*" BaiDang : tạo
    NguoiDung "1" --> "*" DanhGia : viết
    NguoiDung "1" --> "*" BoSuuTap : sở hữu
    NguoiDung "1" --> "*" PhongNhom : lập phòng
    NguoiDung "1" --> "*" ThongBao : nhận
    DiaDiem "1" --> "*" DanhGia : nhận
    DiaDiem "1" --> "*" BaiDang : gắn thẻ
    BoSuuTap "*" --> "*" DiaDiem : chứa
    PhongNhom "1" *-- "*" TieuChiPhong : gồm
    PhongNhom "*" --> "*" NguoiDung : tham gia
    DichVuTimKiem ..> DiaDiem : xếp hạng
    DichVuGoiY ..> DiaDiem : xếp hạng
```

*Hình 3.12: Sơ đồ lớp các lớp miền nghiệp vụ chính*

Hình 3.13 trình bày sơ đồ thực thể liên kết (ERD) cốt lõi kết nối các thực thể trung tâm của hệ thống. Các sơ đồ ERD chi tiết phân rã theo ba miền chuyên sâu (Tài khoản & Kiểm toán; Phòng nhóm & Bỏ phiếu; Cộng đồng, Đánh giá 4 mức, Bộ sưu tập, Báo cáo, Thông báo & Đề xuất quán) được đặt tại Phụ lục C (Hình C.1 đến Hình C.3).

```mermaid
erDiagram
    NGUOI_DUNG ||--o{ BAI_DANG : "tạo"
    NGUOI_DUNG ||--o{ BINH_LUAN : "viết"
    NGUOI_DUNG ||--o{ DANH_GIA : "đánh giá"
    NGUOI_DUNG ||--o{ BO_SUU_TAP : "sở hữu"
    NGUOI_DUNG ||--o{ THANH_VIEN_PHONG : "tham gia"
    NGUOI_DUNG ||--o{ THONG_BAO : "nhận"
    NGUOI_DUNG ||--o{ SU_KIEN_TUONG_TAC : "phát sinh"

    DIA_DIEM ||--o{ DANH_GIA : "được đánh giá"
    DIA_DIEM ||--o{ VECTOR_DIA_DIEM : "có vector"
    DIA_DIEM ||--o{ BAI_DANG : "được gắn thẻ"
    DIA_DIEM ||--o{ DIA_DIEM_BO_SUU_TAP : "nằm trong"

    BAI_DANG ||--o{ BINH_LUAN : "chứa"
    BO_SUU_TAP ||--o{ DIA_DIEM_BO_SUU_TAP : "bao gồm"
    PHONG ||--o{ THANH_VIEN_PHONG : "có thành viên"
    PHONG ||--o{ DE_XUAT_PHONG : "có tiêu chí"

    NGUOI_DUNG {
        uuid ma PK
        text email UK
        text dinh_danh UK
        text ten_hien_thi
        text vai_tro
        json gu_ca_loai
    }
    DIA_DIEM {
        text ma PK
        text ten
        text hang_muc
        text quan
        smallint muc_gia
    }
    BAI_DANG {
        uuid ma PK
        uuid tac_gia_ma FK
        text dia_diem_ma FK
        text noi_dung
    }
    DANH_GIA {
        uuid ma PK
        uuid tac_gia_ma FK
        text dia_diem_ma FK
        text muc_hai_long
        text noi_dung
    }
    PHONG {
        uuid ma PK
        text ma_moi UK
        uuid chu_phong_ma FK
        text giai_doan
    }
```

*Hình 3.13: Sơ đồ thực thể liên kết cốt lõi theo miền nghiệp vụ*

## 3.8. Thiết kế giao diện

Giao diện hệ thống chia làm hai vùng vận hành tách biệt hoàn toàn: **Ứng dụng người dùng cuối** (xác thực tài khoản với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà kèm Điều khoản sử dụng ở lần đầu đăng ký/đăng nhập; khám phá kèm banner onboarding Taste Profile; tìm kiếm; bản đồ cụm; chi tiết địa điểm kèm thư viện ảnh phân loại và đánh giá 4 mức; bảng tin cộng đồng; thông báo SSE; đã lưu và bộ sưu tập; phòng nhóm cộng tác; hồ sơ cá nhân; cài đặt tài khoản kèm thẻ Taste Profile) và **Cổng quản trị độc lập** (`/admin`) gồm 5 tab: Tổng quan, Báo cáo, Đề xuất quán, Địa điểm, Người dùng.

Để tránh lẫn lộn vai trò và bảo đảm an toàn vận hành, hai vùng được cô lập chặt chẽ:

- Giao diện người dùng không hiển thị bất kỳ liên kết quản trị hay thanh trạng thái nhân viên nào; các trang người dùng tự động chuyển hướng sang `/admin` nếu phiên đăng nhập mang vai trò quản trị hoặc kiểm duyệt.
- Cổng quản trị (`/admin`) không cung cấp nút chuyển sang giao diện người dùng công khai; khi cần trải nghiệm luồng người dùng, quản trị viên phải đăng xuất và đăng nhập bằng một tài khoản thành viên riêng biệt.

Hình 3.14 mô tả luồng điều hướng hai vùng tách biệt này.

```mermaid
flowchart TD
    Auth["Đăng nhập tài khoản"] -->|"Vai trò người dùng"| Home["Khám phá địa điểm"]
    Auth -->|"Vai trò quản trị hoặc kiểm duyệt"| Admin["Cổng quản trị độc lập (5 tab)"]

    subgraph UserZone["Vùng ứng dụng người dùng (cô lập khỏi Quản trị)"]
        Home --> Map["Bản đồ cụm địa điểm"]
        Home --> Search["Tìm kiếm tổng hợp"]
        Home --> Detail["Chi tiết địa điểm"]
        Home --> Taste["Banner onboarding Taste Profile"]
        Map --> Detail
        Home --> Social["Bảng tin cộng đồng"]
        Social --> Post["Chi tiết bài viết"]
        Home --> SuggestPlace["Đề xuất địa điểm mới"]
        Detail --> Saved["Đã lưu và Bộ sưu tập"]
        Saved --> Collection["Chi tiết bộ sưu tập"]
        Home --> RoomsLobby["Sảnh phòng nhóm"]
        RoomsLobby --> Room["Phòng nhóm cộng tác"]
        Profile["Hồ sơ cá nhân"] --> Collection
        Profile --> UserProfile["Hồ sơ công khai người khác"]
        Profile --> Settings["Cài đặt kèm thẻ Taste Profile"]
        Notif["Trung tâm thông báo"] --> Detail
    end

    subgraph AdminZone["Cổng quản trị (/admin)"]
        Overview["Tổng quan"] --> Reports["Báo cáo"]
        Reports --> Submissions["Đề xuất quán"]
        Submissions --> Places["Địa điểm"]
        Places --> Users["Người dùng"]
    end
    Admin --> Overview
```

*Hình 3.14: Sơ đồ điều hướng tách biệt giữa Ứng dụng người dùng và Cổng quản trị*

## 3.9. Thiết kế bảo mật

Bảng 3.13 liệt kê mười lớp tấn công và cơ chế phòng thủ tương ứng đã triển khai trong hệ thống [18], [19]. Mọi đầu vào đều được kiểm chứng lược đồ chặt chẽ trước khi xuống tầng lưu trữ [6].

**Bảng 3.13: Thiết kế bảo mật theo lớp tấn công**

| Lớp tấn công | Cơ chế phòng thủ | Tham số và bằng chứng kiểm soát |
|---|---|---|
| Chiếm đoạt phiên | Cookie `HttpOnly`, `Secure`, `SameSite=Lax`; phiên kiểm soát phía máy chủ | Hạn phiên 7 ngày |
| Giả mạo yêu cầu chéo trang (CSRF) | Kiểm tra `SameSite` kết hợp xác minh tiêu đề `Origin` ở thao tác ghi | Từ chối yêu cầu ngoài nguồn cho phép |
| Tiêm mã SQL | Truy vấn tham số hóa hoàn toàn qua ORM và trình dựng truy vấn có kiểm kiểu | Không nối chuỗi vào câu lệnh SQL |
| Truy cập trái phép đối tượng (IDOR) | Xác minh quyền sở hữu trên từng tài nguyên riêng tư (bộ sưu tập, thông báo, vị trí GPS đồng bộ) | Trả lỗi từ chối; có ca kiểm thử IDOR tự động |
| Leo thang đặc quyền quản trị | Lớp trung gian kiểm tra vai trò theo phân hệ và cô lập Cổng quản trị | Mọi thao tác quản trị đều ghi `AuditLog` nội bộ |
| Giả mạo yêu cầu máy chủ (SSRF) | Lọc dải IP nội bộ IPv4/IPv6 và danh sách miền được phép cho proxy bản đồ | Chặn loopback, mạng nội bộ RFC1918, link-local |
| Dò mật khẩu và lạm dụng API | Bộ đếm giới hạn tốc độ phân tán trên Redis theo IP và định danh | Ngưỡng riêng theo mức độ nhạy cảm |
| Lộ dữ liệu vị trí và thông tin cá nhân | Mã hóa vị trí bằng AES-256-GCM (HKDF-SHA256, AAD theo tài khoản hoặc mã phòng); che PII trong log | IV ngẫu nhiên 12 byte; thẻ xác thực 16 byte; từ chối bản mã bị sửa |
| Lộ bí mật trong mã nguồn | Đọc toàn bộ khóa từ biến môi trường và kiểm tra khi khởi động | Từ chối khởi động nếu thiếu khóa bắt buộc |
| Đoán mã phòng và tranh chấp bỏ phiếu | Mã mời 6 ký tự loại ký tự dễ nhầm; khóa hàng PostgreSQL khi chốt phiếu | Chặn hoàn toàn phiếu gửi sau thời điểm chốt |

## 3.10. Thiết kế các phân hệ mở rộng và vận hành

### 3.10.1. Phòng nhóm cộng tác theo vị trí và xếp hạng tiêu chí

Thay vì dùng bộ lọc cứng, phòng nhóm cộng tác cho phép thành viên ghim tọa độ thực tế lên bản đồ (hiển thị ảnh đại diện và tên, có hộp thoại đóng/mở bản đồ trên di động), đề xuất ứng viên và đặt tiêu chí cá nhân. Hệ thống đồng bộ tức thời qua SSE, tính khoảng cách công bằng và tổng hợp gu nhóm bằng LAGA, hỗ trợ chuyển sang pha bỏ phiếu (chọn nhiều, xếp hạng loại trừ dần IRV hoặc quay chọn ngẫu nhiên). Hình 3.15 mô tả vòng đời trạng thái của phòng nhóm.

```mermaid
stateDiagram
    [*] --> DangLoc: Tạo phòng kèm mã mời 6 ký tự
    DangLoc --> DangLoc: Đề xuất tiêu chí và ứng viên
    DangLoc --> DangBau: Chủ phòng mở bỏ phiếu (chọn nhiều hoặc IRV)
    DangLoc --> DaChot: Chủ phòng quay chọn ngẫu nhiên
    DangBau --> DangBau: Thành viên bỏ phiếu (khóa giao dịch)
    DangBau --> DaChot: Chủ phòng chốt kết quả cuối
    DaChot --> [*]

    DangLoc: Đang lọc và đề xuất
    DangBau: Đang bỏ phiếu
    DaChot: Đã chốt quán
```

*Hình 3.15: Biểu đồ trạng thái vòng đời phòng nhóm cộng tác*

### 3.10.2. Luồng ưu tiên định vị và đồng bộ GPS mã hóa

Để tính khoảng cách chính xác kể cả khi trình duyệt chưa cấp GPS hoặc người dùng đang ở xa địa điểm dự kiến, ứng dụng xác định tâm tìm kiếm theo chuỗi ưu tiên nhiều tầng dựa trên mốc địa danh Đà Nẵng, GPS trực tiếp, GPS đã đồng bộ của tài khoản và mặc định trung tâm Đà Nẵng. Khi bật đồng bộ GPS liên thiết bị qua `GET/PUT/DELETE /me/location`, tọa độ được mã hóa AES-256-GCM gắn định danh tài khoản làm AAD và lưu trong Redis/bộ nhớ đệm với TTL **4 giờ**; riêng vị trí thành viên phòng lưu trong Redis với TTL **24 giờ**, được lượng tử hóa **4 chữ số thập phân** và mã hóa với AAD là mã phòng. Bảng `CityLandmark` chỉ lưu các mốc địa danh công khai Đà Nẵng, không lưu vị trí cá nhân (Hình 3.16).

```mermaid
flowchart TD
    Start["Mở Khám phá hoặc Bản đồ"] --> L1{"1. Đã chọn mốc địa danh Đà Nẵng?"}
    L1 -->|Có| Use["Dùng tọa độ đã chọn tính khoảng cách"]
    L1 -->|Không| L2{"2. Trình duyệt cấp GPS trực tiếp?"}
    L2 -->|Có| Sync{"Bật đồng bộ GPS vào tài khoản?"}
    Sync -->|Có| Enc["Mã hóa AES-256-GCM + HKDF + AAD, TTL 4 giờ"] --> Use
    Sync -->|Không| Use
    L2 -->|Không| L3{"3. Có GPS mã hóa đồng bộ trên máy chủ?"}
    L3 -->|Có| Dec["Tải về và giải mã AES-256-GCM"] --> Use
    L3 -->|Không| L4{"4. Có tọa độ lưu trong phiên trình duyệt?"}
    L4 -->|Có| Use
    L4 -->|Không| L5["5. Mặc định trung tâm Đà Nẵng (Cầu Rồng)"] --> Use
```

*Hình 3.16: Luồng ưu tiên định vị và đồng bộ GPS mã hóa AES-256-GCM*

### 3.10.3. Chỉ số vận hành nội bộ và Cổng quản trị 5 tab

Cổng quản trị gồm đúng 5 tab và 5 nhóm API: `/admin/overview`, `/admin/reports`, `/admin/submissions`, `/admin/places`, `/admin/users`. Không có API hay tab observability/audit-logs riêng. Chỉ số vận hành (`lib/metrics.ts`) được thu thập trong tiến trình API và trả về trong tab Tổng quan qua `GET /admin/overview`: HDR histogram cho p50/p95/p99, độ trễ vòng lặp sự kiện, trạng thái và số lần ngắt của các cầu dao `cockatiel`, tỷ lệ cache hit, số lỗi 4xx/5xx và bộ đếm bảo mật (401, 403, 429, đăng nhập thất bại). Thao tác quản trị, xác thực và kiểm duyệt ghi bản ghi nội bộ vào bảng `audit_logs`; số bản ghi 24 giờ gần nhất được đếm trong ảnh chụp Tổng quan. Tác vụ nền dùng `croner` kèm 4 khóa tư vấn PostgreSQL (Hình 3.17 và Hình 3.22).

```mermaid
flowchart LR
    subgraph Sources["Nguồn tín hiệu vận hành trong tiến trình API"]
        HTTP["Middleware HTTP ghi độ trễ, mã lỗi, cache hit"]
        CB["Cầu dao cockatiel: embeddings, mailer, 2 nguồn bản đồ"]
        SEC["Bộ đếm bảo mật: 401, 403, 429, đăng nhập thất bại"]
        AUDIT["Bảng audit_logs trong PostgreSQL"]
        EL["Giám sát độ trễ vòng lặp sự kiện"]
    end

    Metrics["metricsSnapshot() - HDR histogram p50/p95/p99"]
    Overview["GET /admin/overview"]
    Tab["Tab Tổng quan của Cổng quản trị"]
    AdminTab["Tab Người dùng / Địa điểm / Đề xuất quán / Báo cáo"]

    HTTP --> Metrics
    EL --> Metrics
    CB --> Metrics
    SEC --> Metrics
    AUDIT --> Overview
    Metrics --> Overview
    Overview --> Tab
    Overview --> AdminTab
```

*Hình 3.17: Luồng chỉ số vận hành nội bộ tới tab Tổng quan của Cổng quản trị*

### 3.10.4. Proxy tile, Open Graph, lược đồ dùng chung và tác vụ nền

Hình 3.19 trình bày kiến trúc proxy tile bản đồ chống SSRF với cache hai tầng, cầu dao cho từng nguồn upstream và fallback tile lưới ngoại tuyến. Hình 3.20 mô tả luồng sinh thẻ xem trước Open Graph cho bot mạng xã hội tại cổng biên. Hình 3.21 tóm tắt vai trò hợp đồng `@rendez/schema` dùng chung giữa frontend và backend cùng cơ chế khóa lũy đẳng ghi; Hình 3.22 trình bày bốn tác vụ nền định kỳ.

```mermaid
flowchart LR
    Req["GET /tiles/:z/:x/:y.png"] --> L1{"L1 LRU (500 tile, TTL 24h)"}
    L1 -->|HIT| PNG["Trả PNG tức thời (<1 ms)"]
    L1 -->|MISS| L2{"L2 Disk (unstorage fs-lite)"}
    L2 -->|HIT| PNG
    L2 -->|MISS| OSM["OSM primary (cockatiel CB, retry 2x, timeout 3,5 s)"]
    OSM -->|OK| Store["Ghi đệm L1 + L2"] --> PNG
    OSM -->|Lỗi hoặc CB mở| Carto["CartoDB secondary (CB độc lập, timeout 3,5 s)"]
    Carto -->|OK| Store
    Carto -->|Lỗi hoặc CB mở| Offline["Fallback tile lưới ngoại tuyến (sharp, 256x256)"] --> PNG
```

*Hình 3.19: Kiến trúc proxy bản đồ có bộ nhớ đệm và chịu lỗi*

```mermaid
sequenceDiagram
    autonumber
    participant Bot as Social Bot / Trình duyệt
    participant GW as Caddy / nginx
    participant API as Hono API (og.ts)
    participant DB as PostgreSQL 17
    Bot->>GW: GET /discover/:id hoặc /post/:id
    alt User-Agent khớp social bot
        GW->>API: Rewrite /api/v1/og/place/:id hoặc /og/post/:id
        API->>DB: Đọc tên, mô tả, ảnh
        DB-->>API: Dữ liệu quán hoặc bài viết
        API-->>Bot: 200 OK HTML kèm meta og:title / og:image
    else Trình duyệt người dùng thật
        GW-->>Bot: 200 OK trả SPA tĩnh index.html
    end
```

*Hình 3.20: Biểu đồ tuần tự sinh thẻ xem trước Open Graph*

```mermaid
flowchart LR
    Schema["@rendez/schema (Zod, natural-query, opening-hours, cursor)"] --> FE["Frontend: React Hook Form + zodResolver, TanStack Query, nuqs"]
    Schema --> BE["Backend: Hono safeParse, DTO và migration"]
    FE -->|HTTP + Idempotency-Key| Guard["Idempotency guard (PostgreSQL)"]
    Guard -->|pending| Conflict["409 Conflict"]
    Guard -->|body hash khác| Unprocessable["422 Unprocessable"]
    Guard -->|completed| Replay["Replay response cũ"]
    Guard -->|mới| Handler["Xử lý mutation và lưu kết quả"]
```

*Hình 3.21: Kiến trúc lược đồ dùng chung và chống trùng lặp ghi*

```mermaid
flowchart TD
    Start(["Khởi động API: startQueue()"]) --> J1["place-detect: */5 * * * *"]
    Start --> J2["event-retention: 0 4 * * *"]
    Start --> J3["refresh-affinity: 30 3 * * *"]
    Start --> J4["auth-cleanup: 15 4 * * *"]
    J1 --> L["pg_try_advisory_lock(71001..71004)"]
    J2 --> L
    J3 --> L
    J4 --> L
    L -->|Không giành được| Skip(["Bỏ lượt, ghi log debug"])
    L -->|Giành được| Run["Chạy tác vụ trong tiến trình Bun"]
    Run --> Unlock["pg_advisory_unlock sau khi xong"]
    Async["enqueuePlaceDetect / enqueueEmbedPlace"] --> Run
```

*Hình 3.22: Tác vụ nền định kỳ với croner và khóa tư vấn PostgreSQL*

# CHƯƠNG 4: CÀI ĐẶT VÀ THỬ NGHIỆM

## 4.1. Môi trường cài đặt và đo lường

Bảng 4.1 mô tả môi trường cài đặt và đo lường của hệ thống, tách rõ giới hạn tài nguyên giữa cấu hình phát triển (`compose.yaml`) và cấu hình production (`deploy/compose.prod.yml`).

**Bảng 4.1: Môi trường cài đặt và đo lường**

| Thành phần | Công nghệ | Phiên bản | Giới hạn dev (`compose.yaml`) | Giới hạn prod (`deploy/compose.prod.yml`) |
|---|---|---|---|---|
| Máy chủ vật lý | x86_64 | Không áp dụng | 8 nhân, 32 GB RAM | 8 nhân, 32 GB RAM |
| Hệ điều hành | Linux | Kernel 6.x | Không giới hạn riêng | Không giới hạn riêng |
| Runtime backend (API + Croner) | Bun | 1.3.14 | 1,0 nhân / 512 MB | 5,0 nhân / 2.944 MB |
| Dịch vụ suy luận ML | Python FastAPI + ONNX `int8` | 3.12 | 1,0 nhân / 1.536 MB (`Xenova/bge-m3`) | 1,0 nhân / 1.536 MB |
| Framework và truy vấn | Hono / Prisma / Kysely | 4.13.17 / 7.10.1 / 0.29.9 | Chạy trong container `api` | Chạy trong container `api` |
| Giao diện web | React / Vite / Tailwind CSS | 19.3.1 / 8.3.6 / 4.3.5 | `web` (nginx) 0,35 nhân / 64 MB | Caddy 1,5 nhân / 256 MB phục vụ tệp tĩnh |
| Cơ sở dữ liệu | PostgreSQL `pgvector` `halfvec` | 17 (`pgvector` 0.8.7) | 1,0 nhân / 768 MB (`shared_buffers=384MB`) | 3,5 nhân / 1.536 MB |
| Bộ đệm & giới hạn tốc độ | Redis | 7-alpine | 0,2 nhân / 128 MB (`maxmemory 96mb`) | Theo `compose.yaml` |
| Service một lần | `migrate` | 3.12 | 2,0 nhân / 1.024 MB | 2,0 nhân / 1.024 MB |
| Service tùy chọn | `tailscale` (profile `funnel`) | stable | 0,5 nhân / 128 MB | Không chạy mặc định |
| Service đo đạc | `postgres-bench` (profile `bench`) | 17 | 4,0 nhân / 2.048 MB | Không chạy mặc định |
| Đóng gói | Docker Compose | Plugin hiện hành | Các container thường trực: web, api, ml-service, postgres, redis | Bổ sung Caddy biên phục vụ tệp tĩnh; vô hiệu hoá container `web` (nginx) bằng `entrypoint: ["true"]` |
| Kiểm thử tải | k6 | 0.5x | Chạy trên cùng máy vật lý | Không áp dụng |

> Giới hạn tài nguyên trên lấy trực tiếp từ `compose.yaml` và `deploy/compose.prod.yml`. Trong `compose.yaml`, các container thường trực gồm `postgres` 1,0 nhân / 768 MB, `redis` 0,2 nhân / 128 MB, `api` 1,0 nhân / 512 MB, `ml-service` 1,0 nhân / 1.536 MB, `web` 0,35 nhân / 64 MB; `migrate` chạy một lần 2,0 nhân / 1.024 MB rồi thoát; `tailscale` và `postgres-bench` chỉ chạy khi bật profile tương ứng. Ở production, `deploy/compose.prod.yml` nâng `api` lên 5,0 nhân / 2.944 MB, `postgres` lên 3,5 nhân / 1.536 MB, bổ sung `caddy:2-alpine` 1,5 nhân / 256 MB phục vụ `frontend/dist` và vô hiệu hoá container `web` (`entrypoint: ["true"]`, `restart: "no"`), đồng thời giữ nguyên `redis` và `ml-service` như tệp gốc.

### 4.1.1. Hướng dẫn cài đặt và vận hành hệ thống

Dự án hỗ trợ cả hai chế độ phát triển cục bộ và triển khai đóng gói đầy đủ bằng Docker Compose.

**Chế độ phát triển cục bộ:** Yêu cầu Bun (từ 1.3.14) và Docker; hai biến môi trường bắt buộc là `DATABASE_URL` và `BETTER_AUTH_SECRET` (tối thiểu 32 ký tự):

```bash
bun install                              # Cài phụ thuộc cho cả monorepo
bun run db:up                            # Khởi động PostgreSQL (pgvector) và Redis 7
(cd backend && cp .env.example .env)     # Khởi tạo tệp cấu hình môi trường
bun run db:migrate                       # Áp dụng toàn bộ migration Prisma
bun run db:generate                      # Sinh kiểu dữ liệu Prisma và Kysely
bun run db:seed                          # Nạp 1.729 địa điểm và mốc địa danh Đà Nẵng
(cd backend && bun run scripts/embed-places.ts) # Nạp vector bge-m3 1024 chiều cho 1.728 địa điểm đã công bố
bun run dev:api                          # Khởi động dịch vụ API
bun run dev                              # Khởi động giao diện React
```

Lệnh `db:seed` có tính lũy đẳng: đọc trực tiếp tệp phát hành `data/places.json` (**1.729 địa điểm**) và chỉ nạp những bản ghi chưa tồn tại, nên chạy lại nhiều lần không tạo trùng; biến `SEED_MODE` (`dev`/`prod`/`test`) quyết định phạm vi dữ liệu mẫu được tạo thêm. Trên dữ liệu phát triển hiện hành, 1.728/1.729 địa điểm ở trạng thái công bố.

**Chế độ triển khai đầy đủ:** Thực thi lệnh `docker compose up -d --build` để khởi động PostgreSQL/Redis qua healthcheck, chạy service `migrate` một lần (migration, seed và nạp vector `embed-places.ts`), rồi khởi động dịch vụ API (một tiến trình Bun), dịch vụ suy luận `ml-service` và container `web` (nginx) phục vụ giao diện; ở production, chồng thêm `deploy/compose.prod.yml` để bật Caddy biên phục vụ `frontend/dist` và vô hiệu hoá container `web` (`entrypoint: ["true"]`).

## 4.2. Các module đã cài đặt

Bảng 4.2 tổng hợp các phân hệ chức năng đã hoàn thiện theo từng miền nghiệp vụ.

**Bảng 4.2: Danh mục phân hệ đã cài đặt**

| Phân hệ | Phạm vi chức năng chính |
|---|---|
| Xác thực và phiên | Đăng ký kèm Điều khoản sử dụng, đăng nhập (Email + Google OAuth tùy chọn), xác thực email và khôi phục mật khẩu qua SMTP, phân quyền RBAC và xóa ẩn danh tài khoản |
| Địa điểm và thư viện ảnh | Danh sách, bản đồ cụm, chi tiết địa điểm, bộ lọc đa điều kiện kiểm kiểu tĩnh, thư viện ảnh phân loại |
| Tìm kiếm lai ghép | Chạy song song các nhánh tín hiệu (trigram GIN, FTS, vector `halfvec` 1024 chiều, bốn mức khớp tên, suy luận cấu trúc), chọn trọng số theo trạng thái định danh, hợp nhất RRF động ($k = 83$ cho 1.729 địa điểm) và gợi ý sửa lỗi từ khoá |
| Taste Profile | Lưu gu trong `users.taste_prefs` với 7 vibes, mức giá 1–3 và tối đa 6 địa bàn; API `GET/PUT /me/taste`; banner onboarding và thẻ trong Cài đặt |
| Gợi ý PR-STEM và pipeline | Mô hình PR-STEM (`D = 8192`, 24.578 tham số, 179.735 byte) chấm điểm cold-start/cá nhân hóa kết hợp Taste Profile, hạt giống lưu/đánh giá; pipeline affinity 90 ngày, half-life 30 ngày, 50 hạt giống, nội dung vector, tín hiệu ngữ cảnh, phạt hiển thị và MMR; Hetero-LightGCN cộng $0{,}22 \cdot gScore$; dự phòng xác suất SQL khi không có tín hiệu |
| Tổng hợp gu nhóm LAGA | Phòng nhóm tính điểm hài lòng từng thành viên bằng PR-STEM, tổng hợp bằng `max_i rank_i(p)` với `rank_max = 1,0`, khoảng cách công bằng và nhận định mức đồng thuận |
| Bài đăng cộng đồng | Tạo, xem, xoá, thích, lưu, bình luận/trả lời 1 cấp và tự động phát hiện địa điểm qua `enqueuePlaceDetect` + cron 5 phút |
| Đánh giá 4 mức & Hữu ích | Đánh giá theo bốn mức hài lòng kèm món đề xuất, ảnh thực tế, bình chọn hữu ích và báo cáo vi phạm |
| Đề xuất địa điểm cộng đồng | Thành viên gửi đề xuất quán mới vào hàng chờ; quản trị viên thẩm định, phê duyệt công bố và gọi `enqueueEmbedPlace` tính vector |
| Bộ sưu tập | Tạo, sửa, sắp xếp thứ tự địa điểm, ghi chú từng quán và thích bộ sưu tập công khai |
| Phòng nhóm cộng tác | Tạo phòng mã mời, ghim vị trí thành viên, đề xuất ứng viên và tiêu chí, tính khoảng cách công bằng và cảnh báo mâu thuẫn |
| Vị trí địa danh và GPS mã hóa | Mốc địa danh Đà Nẵng qua `/landmarks` và đồng bộ GPS qua `/me/location` (Redis/bộ nhớ đệm TTL 4 giờ, AES-256-GCM) |
| Thông báo | Lưu trữ thông báo tương tác, đánh dấu đã đọc, đẩy thời gian thực qua SSE (`/notifications/events`) và tùy chỉnh theo loại |
| Lưu ảnh cục bộ | Ký URL HMAC-SHA256 TTL 600 giây qua `POST /media`, nhận ảnh tại `PUT /media/upload/...` (làm sạch `sharp`, tối đa 5 MB) và phục vụ tại `GET /media/files/...` |
| Tác vụ nền | `croner` kèm 4 khóa tư vấn PostgreSQL: `place-detect` mỗi 5 phút, `event-retention` 04:00, `refresh-affinity` 03:30, `auth-cleanup` 04:15; `enqueuePlaceDetect/enqueueEmbedPlace` chạy bất đồng bộ trong tiến trình |
| Cổng quản trị 5 tab | Tổng quan (kèm ảnh chụp chỉ số nội bộ), Báo cáo, Đề xuất quán, Địa điểm, Người dùng; 5 nhóm API `/admin/*`; audit log ghi nội bộ bảng `audit_logs` |
| Proxy tile và Open Graph | Proxy tile chống SSRF kèm cache, cầu dao và fallback; sinh thẻ xem trước OG cho địa điểm và bài viết |
| Chia sẻ và cài đặt | Chia sẻ liên kết, tùy chỉnh thông báo, đổi mật khẩu, đăng xuất và xóa tài khoản |

### 4.2.1. Cấu trúc tổ chức mã nguồn

```text
rendez/
├── backend/
│   ├── prisma/               # Lược đồ 38 model, 14 enum và các migration
│   ├── src/
│   │   ├── routes/           # Tầng định tuyến REST/SSE gồm 15 router module và /healthz
│   │   └── lib/              # Tìm kiếm lai ghép, PR-STEM, Taste Profile, LAGA, phòng nhóm, mã hóa, metrics
│   ├── test/                 # 54 tệp kiểm thử tích hợp API, tương tranh và bảo mật
│   ├── data/                 # places.json, model pr-stem.json, token artifact và eval đóng băng
│   └── scripts/              # Nạp dữ liệu, làm sạch/embedding corpus và đo lường thuật toán
├── frontend/
│   ├── src/
│   │   ├── app/              # Định tuyến, cô lập vai trò Consumer/Admin và providers
│   │   ├── features/         # Các phân hệ giao diện người dùng và Cổng quản trị 5 tab
│   │   ├── components/       # Thành phần UI chuẩn (@base-ui/react) và khung bố cục
│   │   ├── hooks/            # Custom hook trạng thái lạc quan, định vị và API
│   │   └── lib/              # Định dạng dữ liệu, khoảng cách và HTTP client
│   └── e2e/                  # Bộ kịch bản kiểm thử đầu cuối tự động Playwright
├── ml-service/               # Dịch vụ FastAPI + ONNX chạy bge-m3
└── packages/schema/          # Lược đồ Zod dùng chung, phân tích truy vấn, Taste và giờ mở cửa
```

## 4.3. Xử lý kỹ thuật quan trọng

Bảng 4.3 tổng hợp mười vấn đề kỹ thuật trọng tâm gặp phải khi phát triển cùng giải pháp và kết quả kiểm chứng thực tế.

**Bảng 4.3: Xử lý kỹ thuật quan trọng và kết quả kiểm chứng**

| Vấn đề | Giải pháp | Kết quả đo / kiểm chứng |
|---|---|---|
| Truy vấn tiếng Việt không dấu không khớp tên có dấu | Tạo chỉ mục GIN trigram trên biểu thức bỏ dấu của tên địa điểm | Tìm kiếm không dấu chạy ổn định với các ca kiểm thử hiện hành |
| Lỗi gõ làm mất kết quả | Xếp hạng từ khoá bằng trigram và bổ sung khớp tên mờ với `word_similarity >= 0.35` | Nhánh từ khoá và khớp mờ vẫn xếp hạng truy vấn lệch ký tự |
| Hợp nhất đa nhánh làm giảm hạng tên đúng | Chọn trọng số theo năm chế độ định danh, bảo vệ thực thể và tự nới lỏng | Tìm kiếm lai ghép đầy đủ đạt P@5 = 0,638 trên bộ nội bộ đóng băng, cao hơn hợp nhất 2 nhánh (+0,043, $p_{\text{Holm}} < 0{,}001$) |
| Truy vấn SQL chuỗi thuần rủi ro khi đổi lược đồ | Dùng trình dựng truy vấn kiểm kiểu tĩnh kết hợp nối ngang phân nhánh | Loại bỏ hoàn toàn truy vấn nối chuỗi ở luồng đọc chính |
| Trùng lặp công thức khoảng cách giữa phòng nhóm và gợi ý | Dùng gói `@turf/distance` thay hai bản `haversineKm` tự viết | Một nguồn tính khoảng cách trắc địa duy nhất cho cả chấm điểm phòng nhóm và gợi ý |
| Sự kiện SSE không tới được kết nối ở tiến trình khác | Phát qua kênh `LISTEN/NOTIFY` của PostgreSQL tới tiến trình đang giữ kết nối SSE | Sự kiện phòng nhóm và thông báo đến đầy đủ các kết nối SSE |
| Tranh chấp TOCTOU khi vừa bỏ phiếu vừa chốt phòng | Khóa giao dịch mức hàng trên bản ghi phòng khi chốt phiếu | 18 yêu cầu song song trên PostgreSQL thật đạt 0 phiếu lọt |
| Mạng chập chờn tạo bản ghi trùng | Khoá lũy đẳng gắn ràng buộc duy nhất cho thao tác ghi | Toàn bộ ca kiểm thử gửi lặp giữ nguyên một bản ghi |
| Lọc ra 0 địa điểm làm ẩn thanh lọc hoặc giật trang | Cố định thanh công cụ; đồng bộ URL qua `nuqs` và giữ dữ liệu cũ lúc tải | Không mất bộ lọc và giữ nguyên vị trí cuộn khi đổi lọc |
| Sai lệch giờ mở cửa theo múi giờ máy chủ | Chuẩn hóa tính toán theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`) | Kết quả đồng nhất dưới các múi giờ hệ điều hành khác nhau |

## 4.4. Kiểm thử chức năng, biên và tương tranh

Chiến lược kiểm thử tự động gồm bốn tầng (Hình 2.1). Các kiểm thử tích hợp API vận hành trực tiếp trên PostgreSQL thật dựng qua Testcontainers, kết hợp kiểm thử theo tính chất (`fast-check`) kiểm chứng bất biến mật mã, con trỏ phân trang và bộ phân tích truy vấn. Bảng 4.4 tổng hợp quy mô và kết quả đo thực tế khi chạy đầy đủ cả bốn tầng trên mã nguồn hiện hành.

**Bảng 4.4: Tổng hợp kết quả bộ kiểm thử tự động theo 4 tầng**

| Tầng kiểm thử | Công cụ | Số tệp | Số ca đạt | Tỷ lệ | Phạm vi kiểm tra trọng tâm |
|---|---|---|---|---|---|
| 1. Lược đồ và logic thuần (`packages/schema`) | `bun:test`, `fast-check` | 4 tệp | 23/23 ca đạt | 100% | Giờ mở cửa xuyên đêm đa múi giờ, biên tọa độ, chống ReDoS, bất biến lược đồ, Taste Profile |
| 2. Backend API, bảo mật & tương tranh | `bun:test`, Testcontainers, `fast-check` | 54 tệp | 54/54 tệp đạt | 100% | Mã hóa AES-256-GCM (AAD/tampering), con trỏ PBT, tranh chấp phòng nhóm, IDOR, SSRF, phân quyền RBAC, media local, admin 5 tab |
| 3. Frontend Unit & Component | Vitest, Testing Library, `fast-check` | 56 tệp | 246/246 ca đạt | 100% | Cô lập vai trò Quản trị/Người dùng, tách bộ lọc URL, tính điểm nhóm, hoàn tác lạc quan, banner Taste và thẻ Taste |
| 4. Kiểm thử đầu cuối trên trình duyệt (E2E) | Playwright | 23 tệp | 51/51 ca desktop + 2/2 ca mobile đạt (project `mock`) | 100% | Đăng nhập, đăng ký kèm điều khoản, tìm kiếm, bản đồ cụm, chi tiết, cộng đồng, phòng nhóm SSE; chạy lại 53/53 ca ngày 2026-12-28 |

Ngày 2026-12-22 có 53/54 tệp backend đạt; `test/places.test.ts` còn 1 ca timeout 30 s ở kiểm thử `sort=rating` do phân trang toàn bộ corpus 1.729 địa điểm hai lượt ở kích thước trang 9 (193 trang mỗi lượt). Đã xử lý gốc bằng cách giới hạn ca kiểm thử vào một địa bàn (Hải Vân, 23 địa điểm, 3 trang) mà vẫn giữ nguyên bất biến thứ tự và khóa keyset; chạy lại riêng `test/places.test.ts` ngày 2026-12-27 đạt 35/35 ca, nâng tổng lên 54/54 tệp. Lần chạy lại toàn bộ backend ngày 2026-12-28 xác nhận 54/54 tệp đạt.

Ba khiếm khuyết phát hiện qua các lần chạy trước đây đã được xử lý tận gốc thay vì nới ngưỡng chờ hay bỏ qua ca kiểm thử: (i) `backend/src/lib/prisma.ts` tạo `PrismaPg` mà không bật `disposeExternalPool`, khiến `prisma.$disconnect()` để nhóm kết nối sống tới `idleTimeoutMillis` 30 giây và đẩy ca `SEED_MODE=prod` trong `backend/test/resilience.test.ts` vượt ngưỡng `30_000 ms`; bật cờ này đưa ca đó về 2,7 giây; (ii) `priceLevelFor()` trong `backend/scripts/seed.ts` chỉ nhận số nguyên nên bỏ qua toàn bộ chuỗi VNĐ của dataset — nay `parsePriceLevel()` quy đổi khoảng VNĐ thành bậc 1–3; (iii) ca kiểm thử sắp xếp khám phá đếm toàn bộ tiêu đề thẻ trên trang thay vì chỉ vùng kết quả — nay bộ chọn được giới hạn trong vùng kết quả và kiểm thêm tính duy nhất của tiêu đề thẻ.

Quá trình viết ca kiểm thử biên, ngoại lệ và tương tranh đã phát hiện và xử lý triệt để các lỗi thực tế: (1) thiếu khóa `post_id` khiến công việc quét lại tạo thông báo đề xuất địa điểm trùng; (2) tranh chấp TOCTOU cho phép phiếu bầu ghi nhận muộn sau khi chốt phòng; (3) bộ đếm tương tác có thể giảm âm khi hoàn tác lạc quan gặp lỗi mạng; và (4) xung đột vùng nhận con trỏ của thanh công cụ nổi với nút phóng to bản đồ cùng trạng thái đóng menu chọn quận.

Bảng 4.5 trình bày mười hai kịch bản kiểm thử tiêu biểu theo cấu trúc 7 cột chuẩn từ cả bốn tầng kiểm thử, bao phủ Taste Profile, PR-STEM cold-start, LAGA, media local, admin 5 tab và các ca biên hiện hành.

**Bảng 4.5: Ca kiểm thử tiêu biểu (7 cột chuẩn) và các lỗi thực tế phát hiện được**

| Mã TC | Mục tiêu | Dữ liệu vào | Các bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|---|
| TC-01 | Tìm kiếm tiếng Việt không dấu | Từ khoá `"banh xeo"` | Gửi yêu cầu tìm kiếm qua API và kiểm tra danh sách địa điểm trả về | Chỉ trả địa điểm có tên chuẩn hoá khớp cụm từ | Mọi kết quả khớp chính xác Bánh xèo | Đạt |
| TC-02 | Từ chối con trỏ phân trang sai (PBT) | Hàng trăm chuỗi con trỏ ngẫu nhiên sinh bởi `fast-check` | Gửi lần lượt các con trỏ bị cắt, đảo byte qua tham số phân trang | Từ chối bằng mã 400, không phát sinh lỗi 500 | 100% mẫu biến dạng trả về mã 400 | Đạt |
| TC-03 | Kiểm chứng Taste Profile | Payload vibes 7 giá trị hợp lệ và districts vượt 6 mục | Gọi `PUT /me/taste` với dữ liệu hợp lệ và dữ liệu vượt giới hạn | Lưu đúng vào `users.taste_prefs`; từ chối payload vượt giới hạn bằng 400 | Lưu và từ chối đúng theo lược đồ Zod | Đạt |
| TC-04 | Đánh giá giờ mở cửa xuyên đêm đa múi giờ | Khung `18:00-02:00` dưới nhiều múi giờ OS | Thực thi hàm kiểm tra mở cửa qua biến môi trường `TZ` khác nhau | Khớp giờ Việt Nam (`UTC+7`) tại mọi thời điểm biên | Đồng nhất chính xác dưới mọi múi giờ | Đạt |
| TC-05 | Gợi ý địa điểm theo ngữ cảnh bài viết | Nội dung nhắc món và địa danh Đà Nẵng | Gọi API gợi ý theo nội dung đang soạn trên giao diện và API | Trả 1–3 địa điểm phù hợp kèm lý do khớp | Trả đủ danh sách và lý do trong ngưỡng xử lý | Đạt |
| TC-06 | Cold-start PR-STEM từ Taste Profile | Người dùng mới có `vibes = ["cafe"]`, `priceLevel = 1` | Gọi `GET /places/recommended` rồi kiểm tra vector gu và trần hạng mục | Danh sách gợi ý có giải thích yếu tố, tối đa 3 quán/hạng mục | Trả danh sách cold-start đúng trần và có giải thích | Đạt |
| TC-07 | Tổng hợp gu nhóm LAGA | Ma trận điểm hài lòng 3 thành viên × 5 ứng viên | Gọi `lagaRankMaxScores` và so với tính tay $\max_i \text{rank}_i(p)$ | Điểm LAGA khớp percentile hạng cao nhất của từng ứng viên | Khớp tuyệt đối với công thức | Đạt |
| TC-08 | Tính toàn vẹn mã hóa GPS AES-256-GCM | Tọa độ người dùng A, khóa/AAD của B hoặc sửa 1 byte | Mã hóa bằng AAD A rồi thử giải mã bằng AAD B hoặc bản mã sửa bit | Từ chối giải mã, ném lỗi xác thực GCM, không lộ tọa độ | Từ chối 100% mẫu giả mạo hoặc tráo AAD | Đạt |
| TC-09 | Ký URL media cục bộ và chống giả mạo | File ảnh JPEG hợp lệ, chữ ký sửa 1 ký tự, file quá 5 MB | Xin URL qua `POST /media`, tải lên qua `PUT /media/upload/...`, thử chữ ký sai và file lớn | Tải hợp lệ lưu qua `sharp`; chữ ký sai trả 403; quá 5 MB trả 400 | Tải, làm sạch và từ chối đúng theo chữ ký và giới hạn | Đạt |
| TC-10 | Chống tranh chấp TOCTOU khi chốt phiếu | 18 yêu cầu bỏ phiếu + 1 lệnh chốt phòng | Gửi song song đồng thời các yêu cầu bỏ phiếu và chốt kết quả lên PostgreSQL | Khóa mức hàng tuần tự hóa giao dịch, không lọt phiếu sau khi chốt | Đạt tuyệt đối: 0 phiếu ghi nhận sau khi chốt | Đạt |
| TC-11 | Phân quyền 5 tab Cổng quản trị | Tài khoản `user`, `moderator`, `admin` | Gọi lần lượt 5 nhóm API `/admin/overview`, `/admin/reports`, `/admin/submissions`, `/admin/places`, `/admin/users` | Chỉ vai trò phù hợp truy cập; tab Người dùng chỉ dành cho `admin` | Truy cập bị chặn đúng theo vai trò | Đạt |
| TC-12 | Hoàn tác bộ đếm lạc quan khi mạng lỗi | Thao tác thích/bỏ thích với API giả lập lỗi 500 | Bấm nút thích trên giao diện, nhận lỗi 500 từ máy chủ | Hủy yêu cầu cũ và khôi phục bộ đếm gốc, không âm | Bộ đếm trở về nguyên trạng, không xuống âm | Đạt |

## 4.5. Đánh giá hiệu năng và độ chính xác

Mục 4.5.1 ghi phép đo tải đơn lẻ trên stack hiện hành (lưu tại `docs/bao-cao/data/single-load.json`, đo ngày 2026-12-22). Mục 4.5.2 trình bày phép đo tải tăng dần bằng k6 trên corpus 1.729 địa điểm và cấu hình hiện hành (lưu tại `docs/bao-cao/data/load-test-stages.json`). Các bảng độ chính xác thuật toán (4.8–4.13) trích từ các artifact đánh giá hiện hành trong `backend/data/eval/`.

### 4.5.1. Thời gian phản hồi ở mức tải đơn lẻ

Bảng 4.6 ghi thời gian phản hồi của sáu endpoint cốt lõi trên cơ sở dữ liệu 1.729 địa điểm hiện hành, mỗi endpoint đo lặp 20 lần tuần tự không có tải đồng thời qua web HTTPS bằng `curl time_total`, dùng `X-Forwarded-For` riêng cho từng lượt đo để tránh giới hạn theo IP (`measuredAt: 2026-12-22T09:48:49Z`).

**Bảng 4.6: Thời gian phản hồi ở mức tải đơn lẻ**

| Endpoint | Số lần | Lỗi | p50 (ms) ↓ | p95 (ms) ↓ | Trung bình (ms) | Lớn nhất (ms) | Chỉ tiêu NFR (ms) |
|---|---|---|---|---|---|---|---|
| `GET /healthz` | 20 | 0 | 8,94 | 9,26 | 8,82 | 9,49 | — |
| `GET /places?limit=20` | 20 | 0 | 11,53 | 13,69 | 17,03 | 119,31 | p95 ≤ 200 |
| `GET /places?q=ca%20phe&limit=10` | 20 | 0 | 13,77 | 24,20 | 16,40 | 53,56 | p95 ≤ 300 |
| `GET /places?q=hai%20san&limit=10` | 20 | 0 | 14,88 | 34,66 | 23,20 | 170,34 | p95 ≤ 300 |
| `GET /places/:id` (chi tiết) | 20 | 0 | 8,54 | 15,07 | 9,80 | 15,97 | p95 ≤ 200 |
| `GET /` (trang web qua HTTPS) | 20 | 0 | 6,24 | 8,92 | 6,67 | 9,18 | p95 ≤ 200 |

Cả sáu endpoint đều đạt chỉ tiêu NFR-01 về p95 trong phép đo này (p95 từ 8,92 đến 34,66 ms, 0 lỗi trên 120 lượt đo).

### 4.5.2. Kiểm thử tải tăng dần

Bảng 4.7 trình bày kết quả chạy k6 qua web HTTPS với bốn mức 20, 50, 100 và 200 người dùng ảo, mỗi mức 8 giây, trộn 45% tìm kiếm, 25% danh sách, 20% chi tiết và 10% `/healthz` (`measuredAt: 2026-12-22T09:51:03Z`). Ở mức cao nhất 200 VU, hệ thống đạt **796,74 yêu cầu/giây**, p95 **120,93 ms** và **0% lỗi** trên 6.574 yêu cầu.

**Bảng 4.7: Kết quả kiểm thử tải tăng dần bằng k6 (mỗi mức 8 giây)**

| Mức tải (VU) | Thời lượng (s) | Số yêu cầu | Thông lượng (req/s) ↑ | p95 (ms) ↓ | Trung bình (ms) ↓ | Tỷ lệ lỗi (%) ↓ |
|---|---|---|---|---|---|---|
| 20 | 8 | 785 | 95,87 | 6,39 | 4,93 | 0 |
| 50 | 8 | 1.946 | 237,26 | 10,43 | 5,77 | 0 |
| 100 | 8 | 3.905 | 476,14 | 17,54 | 5,64 | 0 |
| 200 | 8 | 6.574 | 796,74 | 120,93 | 43,03 | 0 |

### 4.5.3. Độ chính xác tìm kiếm

Tập kiểm chuẩn nội bộ đóng băng gồm **344 truy vấn** (ghi nhận thời điểm đóng băng `frozenAt = 2026-12-11T19:59:15.140Z`) chia theo 41 nhóm ý định cùng nhiều biến thể diễn đạt tiếng Việt không dấu, đảo thứ tự từ, từ đồng nghĩa đa ngữ và truy vấn ngữ cảnh. Nhãn relevance được suy từ ràng buộc lược đồ (`category`, `tagsAll`, `tagsAny`, `district`, `alwaysOpen`) trên **corpus 1.729 địa điểm hiện hành**. Bốn cấu hình được gọi nhất quán xuyên suốt báo cáo: **Khớp từ khoá**, **Khớp ngữ nghĩa**, **Hợp nhất 2 nhánh** và **Tìm kiếm lai ghép đầy đủ**. Bảng 4.8, Hình 4.1 và Bảng 4.9 tổng hợp kết quả.

**Bảng 4.8: Độ chính xác tìm kiếm trên tập nội bộ đóng băng (344 truy vấn, corpus 1.729 địa điểm)**

| Phương pháp | P@5 ↑ | P@10 ↑ | R@10 ↑ | nDCG@10 ↑ | MRR ↑ | p95 (ms) ↓ |
|---|---|---|---|---|---|---|
| Khớp từ khoá (trigram GIN + FTS) | 0,557 | 0,503 | 0,625 | 0,615 | 0,612 | 78 |
| Khớp ngữ nghĩa (`bge-m3` + `halfvec`) | 0,585 | 0,542 | 0,677 | 0,694 | 0,696 | **59** |
| Hợp nhất 2 nhánh (RRF 2 nhánh, $k = 60$) | 0,595 | 0,540 | 0,694 | 0,711 | 0,718 | 134 |
| **Tìm kiếm lai ghép đầy đủ (bản hiện hành)** | **0,638** | **0,583** | **0,746** | **0,791** | **0,765** | 117 |

```mermaid
xychart-beta
    x-axis ["Từ khoá", "Ngữ nghĩa", "Hợp nhất 2 nhánh", "Lai ghép đầy đủ"]
    y-axis "P@5" 0 --> 1
    bar [0.557, 0.585, 0.595, 0.638]
```

*Hình 4.1: Biểu đồ độ chính xác tại 5 trên tập truy vấn nội bộ đóng băng*

Tìm kiếm lai ghép đầy đủ đạt **P@5 = 0,638** và dẫn đầu trên mọi chỉ số còn lại (`P@10 = 0,583`, `R@10 = 0,746`, `nDCG@10 = 0,791`, `MRR = 0,765`) với tỷ lệ trả về kết quả rỗng `0,0%`. So với hợp nhất 2 nhánh, mức tăng tuyệt đối trên P@5 là $+0{,}043$ với khoảng tin cậy 95% $[0{,}022;\, 0{,}063]$; so với khớp ngữ nghĩa là $+0{,}053$ $[0{,}029;\, 0{,}078]$; so với khớp từ khoá là $+0{,}081$ $[0{,}053;\, 0{,}109]$.

**Bảng 4.9: Kiểm định ý nghĩa thống kê Bootstrap hiệu chỉnh Holm trên tập nội bộ**

| Cặp so sánh trên P@5 | Chênh lệch trung bình ($\Delta$) ↑ | Khoảng tin cậy 95% | $p_{\text{raw}}$ ↓ | $p_{\text{Holm}}$ ↓ |
|---|---|---|---|---|
| **Lai ghép đầy đủ − Hợp nhất 2 nhánh** | **+0,043** | `[0,022; 0,063]` | 0,0000 | **0,0000** |
| **Lai ghép đầy đủ − Khớp ngữ nghĩa** | **+0,053** | `[0,029; 0,078]` | 0,0000 | **0,0000** |
| **Lai ghép đầy đủ − Khớp từ khoá** | **+0,081** | `[0,053; 0,109]` | 0,0000 | **0,0000** |
| Khớp ngữ nghĩa − Khớp từ khoá | +0,028 | `[-0,001; 0,056]` | 0,0284 | 0,0568 |
| Hợp nhất 2 nhánh − Khớp ngữ nghĩa | +0,011 | `[-0,008; 0,030]` | 0,1311 | 0,1311 |

Ba so sánh chính đều có ý nghĩa sau hiệu chỉnh Holm. Hai so sánh phụ có CI chứa 0 và **không** được tuyên bố là khác biệt: cải thiện của nhánh ngữ nghĩa so với từ khoá, và của RRF hai nhánh so với nhánh ngữ nghĩa thuần.

Nhãn của bộ nội bộ được suy từ chính các ràng buộc mà bộ phân tích ý định cũng bóc tách, nên tồn tại **rò rỉ lexicon** đã đăng ký trước trong `docs/RESEARCH-PROTOCOL.md` mục 3a; vì vậy kết quả này đo năng lực nhất quán với ràng buộc, không đo năng lực tổng quát hoá ngoài từ vựng của lexicon. Để bổ trợ, đồ án đánh giá trên benchmark ngoài **NanoBEIR-vi** [36] (`NanoQuoraRetrieval`, 700 tài liệu sau cắt, 50 truy vấn, 70 qrels, $k$ động 52) ở Bảng 4.10.

**Bảng 4.10: Độ chính xác tìm kiếm trên benchmark ngoài NanoBEIR-vi**

| Phương pháp | nDCG@10 ↑ | R@10 ↑ | MRR ↑ |
|---|---|---|---|
| BM25 | 0,8838 | 0,9387 | 0,8950 |
| Khớp ngữ nghĩa thuần (dense, ablation thành phần) | 0,9964 | 1,0000 | 1,0000 |
| RRF tĩnh $k = 60$ | 0,9480 | 0,9960 | 0,9487 |
| RRF động theo $k$ | 0,9480 | 0,9960 | 0,9487 |
| **Hợp nhất RRF có trọng số (weightedRrf)** | **0,9679** | **1,0000** | **0,9689** |

Trên benchmark ngoài, trong nhóm fusion, weightedRrf vượt cả rrf60/BM25 trên cả ba chỉ số; RRF động và RRF tĩnh cho kết quả tương đương. Khớp ngữ nghĩa thuần chạy cao hơn trong tập này và được giữ vai trò **ablation thành phần** để cho thấy đóng góp của từng nhánh, không dựng làm đối thủ chính của hệ lai ghép.

### 4.5.4. Độ chính xác gợi ý, tổng hợp gu nhóm và kết quả ngoài miền

#### PR-STEM trên tập đánh giá giữ lại

Mô hình **PR-STEM** duy nhất (mô tả tại mục 3.6.3: $D = 8192$, hạng 0, 24.578 tham số, 179.735 byte, `idf = true`, `lengthNorm = false`) được đánh giá trên 1.000 mẫu test (3541 ứng viên, 997 dương) với bootstrap 10.000 vòng và kiểm định Holm trên 15 so sánh baseline × chỉ số. Kết quả chính và so sánh với baseline tốt nhất `tfidf_content_cosine` trình bày ở Bảng 4.11.

**Bảng 4.11: Kết quả gợi ý của mô hình PR-STEM so với các baseline**

| Phương pháp | Recall@10 ↑ | nDCG@10 ↑ | MRR@10 ↑ | Coverage@10 |
|---|---|---|---|---|
| Ngẫu nhiên | 0,0145 | 0,0099 | 0,0140 | 0,9133 |
| Tần suất token toàn cục | 0,0078 | 0,0070 | 0,0121 | 0,0113 |
| Tần suất token theo vùng | 0,0078 | 0,0070 | 0,0121 | 0,0113 |
| Độ phổ biến hạng mục (train) | 0,0017 | 0,0021 | 0,0056 | 0,0113 |
| `tfidf_content_cosine` (baseline tốt nhất) | 0,1891 | 0,1258 | 0,1613 | 0,3612 |
| **PR-STEM** | **0,2017** | **0,1507** | **0,2042** | 0,1971 |

PR-STEM vượt baseline tốt nhất `tfidf_content_cosine` trên cả ba chỉ số xếp hạng: recall@10 $+0{,}0126$ với CI 95% $[0{,}0007;\, 0{,}0245]$, $p_{\text{Holm}} = 0{,}0342$; nDCG@10 $+0{,}0249$ $[0{,}0156;\, 0{,}0345]$, $p_{\text{Holm}} = 0{,}0015$; MRR@10 $+0{,}0429$ $[0{,}0267;\, 0{,}0595]$, $p_{\text{Holm}} = 0{,}0015$. Khoảng tin cậy bootstrap của chính PR-STEM cho recall@10 là $[0{,}1842;\, 0{,}2201]$, nDCG@10 $[0{,}1370;\, 0{,}1649]$, MRR@10 $[0{,}1843;\, 0{,}2247]$. Coverage@10 của PR-STEM thấp hơn baseline (0,1971 so với 0,3612), phản ánh việc mô hình tập trung điểm vào ít ứng viên hơn; pipeline phục vụ bù lại bằng đa dạng hóa MMR và trần 3 địa điểm/hạng mục.

Kiểm định chẩn đoán hoán vị hồ sơ người dùng (dịch vòng theo một bước) làm recall@10 giảm từ 0,2017 xuống 0,0944, nDCG@10 từ 0,1507 xuống 0,0649 — xác nhận điểm xếp hạng phụ thuộc vào tín hiệu hồ sơ chứ không dựa vào tiên nghiệm vị trí.

```mermaid
xychart-beta
    x-axis ["Recall@10", "nDCG@10", "MRR@10"]
    y-axis "Điểm" 0 --> 0.25
    bar [0.1891, 0.1258, 0.1613]
    bar [0.2017, 0.1507, 0.2042]
```

*Hình 4.2: Kết quả PR-STEM so với baseline `tfidf_content_cosine` trên tập đánh giá giữ lại (thanh trên: baseline; thanh dưới: PR-STEM)*

#### Tổng hợp gu nhóm LAGA

LAGA được huấn luyện trên 500 nhóm validation và đánh giá một lần trên 500 nhóm test (kích thước 3–5 thành viên, cùng vùng đến, seed 42, bootstrap 10.000 vòng, hiệu chỉnh Holm trên 18 so sánh). Bảng 4.12 tổng hợp kết quả.

**Bảng 4.12: Kết quả tổng hợp gu nhóm của LAGA so với các baseline**

| Phương pháp | Recall@10 ↑ | nDCG@10 ↑ | MRR@10 ↑ |
|---|---|---|---|
| Ngẫu nhiên | 0,0101 | 0,0126 | 0,0341 |
| Độ phổ biến | 0,0054 | 0,0079 | 0,0243 |
| Prior-only | 0,0324 | 0,0257 | 0,0516 |
| Least-misery | 0,1042 | 0,1310 | 0,3197 |
| Gộp vector trung bình | 0,1404 | 0,1820 | 0,4296 |
| Nash thích ứng | 0,1437 | 0,1875 | 0,4445 |
| **LAGA (`rank_max = 1,0`)** | **0,1571** | **0,2053** | **0,4580** |

LAGA vượt gộp vector trung bình trên cả ba chỉ số: recall@10 $+0{,}0167$ $[0{,}0084;\, 0{,}0251]$, $p_{\text{Holm}} = 0{,}0018$; nDCG@10 $+0{,}0233$ $[0{,}0140;\, 0{,}0327]$, $p_{\text{Holm}} = 0{,}0018$; MRR@10 $+0{,}0284$ $[0{,}0052;\, 0{,}0515]$, $p_{\text{Holm}} = 0{,}0318$. So với Nash thích ứng, LAGA vượt trên recall@10 ($+0{,}0134$ $[0{,}0055;\, 0{,}0215]$, $p_{\text{Holm}} = 0{,}0042$) và nDCG@10 ($+0{,}0178$ $[0{,}0090;\, 0{,}0270]$, $p_{\text{Holm}} = 0{,}0018$), còn MRR@10 có khoảng tin cậy chứa 0 ($+0{,}0135$ $[-0{,}0090;\, 0{,}0361]$, $p_{\text{Holm}} = 0{,}2444$).

#### Kết quả ngoài miền trên MovieLens-1M

Để kiểm chứng cài đặt, đồ án chạy tín hiệu đồ thị Hetero-LightGCN [33], [34] bổ trợ trên miền khác — MovieLens-1M [15] (2.000 người dùng có ít nhất 10 lượt đánh giá, ngưỡng dương 4,0/5, leave-one-out theo thời gian, 562.719 cặp train, 3.533 phim, seed 42). Bảng 4.13 ghi nhận kết quả hiện hành.

**Bảng 4.13: Kết quả ngoài miền của tín hiệu đồ thị Hetero-LightGCN trên MovieLens-1M**

| Phương pháp | Recall@5 ↑ | Recall@10 ↑ | Recall@20 ↑ | nDCG@10 ↑ | MRR ↑ | Coverage |
|---|---|---|---|---|---|---|
| `lightgcn` | 0,0215 | 0,0415 | 0,0730 | 0,0199 | 0,0212 | 0,0408 |
| `hetero-geo-lightgcn` | 0,0220 | 0,0420 | 0,0725 | 0,0202 | 0,0213 | 0,0416 |
| **`hetero-geo-lightgcn+profile`** | **0,0235** | **0,0540** | **0,0925** | **0,0244** | **0,0241** | **0,1251** |

Trên miền phim, bật tín hiệu hồ sơ thuộc tính nâng recall@10 từ 0,0420 lên 0,0540 (+28,6%); IDF gần như không đổi kết quả do 18 thể loại phổ biến nên trọng số gần như đồng đều. Phép thử xác nhận cài đặt chạy đúng trên miền khác và tách phần phổ quát (hồ sơ nội dung) khỏi phần gắn với cấu trúc miền địa điểm. Cần nhắc lại rằng Rendez chỉ phục vụ Đà Nẵng; dữ liệu POI đa thành phố trong các benchmark trên chỉ dùng cho huấn luyện/đánh giá, còn Đà Nẵng là thành phố chưa có tương tác trong giao thức cold-start.

## 4.6. Ảnh giao diện hệ thống tiêu biểu

Tám màn hình đại diện dưới đây trình bày các phân hệ trọng tâm của Rendez theo ba ngữ cảnh tài khoản độc lập ở độ phân giải 1280×800 (`Khách vãng lai`, `Thành viên` và `Quản trị viên`). Toàn bộ 24 màn hình phụ trợ còn lại được sắp xếp đầy đủ trong **Phụ lục D** (Hình D.1 đến Hình D.24).

![Màn hình Đăng nhập với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà](hinh/fig-4-01-login.png)

*Hình 4.3: Màn hình Đăng nhập với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà*

![Màn hình Đăng ký tài khoản mới và chấp thuận Điều khoản sử dụng](hinh/fig-4-02-register.png)

*Hình 4.4: Màn hình Đăng ký tài khoản mới và chấp thuận Điều khoản sử dụng*

![Màn hình Khám phá địa điểm với dải gợi ý, chip danh mục và nút Bộ lọc ghi điều kiện lên URL](hinh/fig-4-05-discover.png)

*Hình 4.5: Màn hình Khám phá địa điểm với dải gợi ý, chip danh mục và nút Bộ lọc ghi điều kiện lên URL*

![Màn hình Bản đồ cụm địa điểm đồng bộ điều kiện lọc](hinh/fig-4-07-map.png)

*Hình 4.6: Màn hình Bản đồ cụm địa điểm đồng bộ điều kiện lọc*

![Màn hình Chi tiết địa điểm kèm giờ mở cửa, đánh giá 4 mức và bản đồ thu nhỏ](hinh/fig-4-08-place-detail.png)

*Hình 4.7: Màn hình Chi tiết địa điểm kèm giờ mở cửa, đánh giá 4 mức và bản đồ thu nhỏ*

![Bảng tin cộng đồng kèm khung soạn bài và bài đăng gắn thẻ địa điểm](hinh/fig-4-17-social.png)

*Hình 4.8: Bảng tin cộng đồng kèm khung soạn bài và bài đăng gắn thẻ địa điểm*

![Phòng nhóm cộng tác 1 màn hình với xếp hạng ứng viên, bình chọn nhanh và điểm trung tâm](hinh/fig-4-24-room-candidates.png)

*Hình 4.9: Phòng nhóm cộng tác 1 màn hình với xếp hạng ứng viên, bình chọn nhanh và điểm trung tâm*

![Cổng quản trị độc lập (/admin) — Tab Tổng quan vận hành](hinh/fig-4-26-admin-overview.png)

*Hình 4.10: Cổng quản trị độc lập (`/admin`) — Tab Tổng quan vận hành*

# CHƯƠNG 5: KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

## 5.1. Kết luận

Bảng 5.1 đối chiếu năm mục tiêu đặt ra ở Chương 1 với kết quả đo đạc và kiểm chứng thực tế.

**Bảng 5.1: Đối chiếu mục tiêu và kết quả**

| Mục tiêu | Kết quả đạt được | Trạng thái |
|---|---|---|
| Mạng xã hội địa điểm đủ nghiệp vụ | Hoàn thiện đầy đủ nghiệp vụ cốt lõi (đánh giá 4 mức + hữu ích, cộng đồng, đề xuất quán, phòng nhóm bản đồ và tiêu chí, Taste Profile, Cổng quản trị 5 tab tách biệt) | Đạt |
| Tìm kiếm hiểu ý định theo ngữ nghĩa, chịu không dấu và lỗi gõ | Tìm kiếm lai ghép đầy đủ đạt P@5 = 0,638 / nDCG@10 = 0,791 trên tập nội bộ đóng băng 344 truy vấn (corpus 1.729), vượt hợp nhất 2 nhánh $+0{,}043$ ($p_{\text{Holm}} < 0{,}001$); p95 = 117 ms | Đạt |
| Gợi ý hoạt động khi chưa có lịch sử | PR-STEM đạt recall@10 = 0,2017, nDCG@10 = 0,1507, MRR@10 = 0,2042, coverage@10 = 0,1971, vượt baseline tốt nhất `tfidf_content_cosine` trên cả ba chỉ số xếp hạng ($p_{\text{Holm}} \le 0{,}0342$); Taste Profile và cold-start dùng PR-STEM + gu + hạt giống lưu/đánh giá | Đạt |
| Tổng hợp gu nhóm cho phòng cộng tác | LAGA đạt recall@10 = 0,1571, nDCG@10 = 0,2053, MRR@10 = 0,4580 trên 500 nhóm test, vượt gộp trung bình và Nash thích ứng trên recall@10/nDCG@10 | Đạt |
| Đo thời gian phản hồi dưới tải trên máy chủ đơn | Tải đơn lẻ đạt p95 8,92–34,66 ms (0 lỗi/120 lượt); tải tăng dần k6 đạt 796,74 yêu cầu/giây ở 200 VU, p95 = 120,93 ms, 0% lỗi (`docs/bao-cao/data/`) | Đạt |
| Kiểm thử tự động phủ toàn bộ yêu cầu | 4 tầng: 4 tệp lược đồ (23/23 ca), 54 tệp tích hợp backend đạt theo bộ test, 56 tệp unit/component frontend (246/246 ca) và 23 tệp Playwright E2E (53/53 ca, project `mock`) | Đạt |

Hệ thống hoàn thiện theo kiến trúc monorepo phân tách rõ giữa giao diện người dùng, Cổng quản trị 5 tab, tầng dịch vụ API 15 router module và cơ sở dữ liệu quan hệ chuẩn hóa 3NF (38 model, 14 enum) kết hợp tìm kiếm vector `halfvec(1024)`, chạy trên một máy chủ đơn với `compose.yaml` cho phát triển và `deploy/compose.prod.yml` cho production. Phân hệ trí tuệ nhân tạo gồm bộ phân tích ngôn ngữ tự nhiên tiếng Việt, tìm kiếm lai ghép đa nhánh với RRF động, mô hình **PR-STEM** duy nhất cho cold-start/cá nhân hóa, Taste Profile, LAGA cho tổng hợp gu nhóm và bộ phát hiện địa điểm theo ngữ cảnh bài đăng.

Về trục học máy, kết luận là: trên benchmark đánh giá giữ lại, **PR-STEM vượt baseline nội dung mạnh nhất trên cả ba chỉ số xếp hạng** với kiểm định hiệu chỉnh Holm (recall@10 +0,0126, nDCG@10 +0,0249, MRR@10 +0,0429); Taste Profile cung cấp tín hiệu khai báo có kiểm soát lưu trong `users.taste_prefs`; và **LAGA** là phương pháp tổng hợp gu nhóm đạt kết quả cao nhất trong nhóm so sánh trên cả ba chỉ số. Pipeline phục vụ kết hợp các tín hiệu này với lịch sử tương tác 90 ngày, nội dung vector, ngữ cảnh, phạt số lần hiển thị, tín hiệu đồ thị và đa dạng hóa MMR; khi thiếu tín hiệu, bộ xếp hạng dự phòng xác suất trên SQL bảo đảm vẫn trả kết quả hợp lý. Các con số trong báo cáo được trích từ artifact đang lưu trong `backend/data/eval/` và tái lập được bằng các script hiện hành.

## 5.2. Hạn chế

1. **Rò rỉ lexicon trên tập kiểm chuẩn nội bộ.** Nhãn của bộ 344 truy vấn đóng băng được suy từ chính các ràng buộc mà bộ phân tích ý định bóc tách, nên kết quả P@5 phản ánh năng lực **nhất quán với ràng buộc**, không phải năng lực tổng quát hoá. Đây là hạn chế đã đăng ký trước trong `docs/RESEARCH-PROTOCOL.md` mục 3a.
2. **Dữ liệu tương tác thực tế tại Đà Nẵng còn ít.** PR-STEM được huấn luyện và đánh giá trên benchmark dữ liệu đa thành phố; Đà Nẵng giữ vai trò thành phố chưa có tương tác trong giao thức cold-start. Rendez chỉ triển khai tại Đà Nẵng, nên chưa có đánh giá trực tuyến với người dùng thật quy mô lớn.
3. **Đánh giá ngoài miền có giới hạn.** Trên MovieLens-1M, tín hiệu đồ thị Hetero-LightGCN với hồ sơ nội dung đạt recall@10 = 0,0540 nhưng IDF gần như không tác dụng do 18 thể loại phổ biến; kết quả này dùng để kiểm chứng cài đặt và phân định thành phần phổ quát, không dùng để tuyên bố ưu thế tuyệt đối trên miền phim.
4. **Độ phủ siêu dữ liệu.** 165/1.729 địa điểm (9,5%) chưa có ảnh thật và dùng placeholder theo hạng mục; 449/1.729 địa điểm (26,0%) có mô tả dài hơn 50 ký tự; 1 bản ghi chưa được công bố.
5. **Đồng bộ vector nhúng sau thao tác quản trị.** Duyệt đề xuất đưa vào hàng chờ nền `enqueueEmbedPlace`; tạo hoặc sửa trực tiếp ở `/admin/places` chưa tự động enqueue mà cần chạy `embed-places.ts`.
6. **Phép đo hiệu năng cục bộ.** Số đo tải thực hiện trên một máy, cấu hình dev; chưa kiểm chứng đa nút hoặc TLS từ xa; artifact lưu tại `docs/bao-cao/data/`.
7. **Tích hợp hạ tầng ngoài cục bộ.** Hệ thống chưa được triển khai trên máy chủ đám mây công khai; lưu ảnh dùng kho cục bộ, tile bản đồ chưa có SLA và chứng chỉ TLS trên tên miền riêng.
8. **Phạm vi chạy E2E.** Project `mock` chạy 23 tệp / 53 ca (gồm 2 ca mobile); nhánh E2E nối backend thật chưa được đưa vào CI vì cần PostgreSQL thật và tài khoản kiểm thử.

## 5.3. Hướng phát triển

1. **Thu thập dữ liệu tương tác thật tại Đà Nẵng** để tinh chỉnh PR-STEM, Taste Profile và trọng số pipeline, đồng thời đánh giá trực tuyến trong điều kiện người dùng thực.
2. **Mở rộng benchmark gợi ý và tìm kiếm** sang dữ liệu địa điểm nhiều thành phố có cấu trúc địa lý thật, bổ sung bộ kiểm chuẩn độc lập từ vựng theo `RESEARCH-PROTOCOL.md` để loại bỏ rò rỉ lexicon.
3. **Tự động đồng bộ vector nhúng `bge-m3`** cho mọi thao tác tạo/cập nhật/phê duyệt địa điểm thay vì chỉ đi qua `enqueueEmbedPlace` ở luồng duyệt đề xuất.
4. **Hoàn thiện phép đo hiệu năng** bằng kịch bản k6 lưu trong repo và raw JSON trong `docs/bao-cao/data/`, đo trên cả cấu hình dev và prod.
5. **Mở rộng tích hợp hạ tầng ngoài**: lưu trữ đối tượng tương thích S3 nếu triển khai, SMTP/TLS thật trên tên miền riêng, sao lưu và khôi phục volume ảnh.
6. **Bổ sung ảnh thật** cho 165 địa điểm còn thiếu, mở rộng E2E cho `/admin` và đưa nhánh E2E backend thật vào CI.

# TÀI LIỆU THAM KHẢO

[1] Hono. *Hono: Web framework built on Web Standards*. https://hono.dev/docs (truy cập 10/11/2026).

[2] Prisma. *Prisma ORM Documentation: Schema, Migrations, Driver Adapters*. https://www.prisma.io/docs (truy cập 10/11/2026).

[3] Better Auth. *Better Auth Documentation: Email & Password, Session Management*. https://www.better-auth.com/docs (truy cập 10/11/2026).

[4] PostgreSQL Global Development Group. *PostgreSQL 17 Documentation: Text Search, unaccent, pg_trgm, JSON Types*. https://www.postgresql.org/docs/17/ (truy cập 10/11/2026).

[5] Croner. *Croner: Trigger functions or evaluate cron expressions in JavaScript/TypeScript*. https://github.com/hexagon/croner (truy cập 10/11/2026).

[6] Zod. *Zod Documentation: TypeScript-first schema validation*. https://zod.dev (truy cập 10/11/2026).

[7] Bun. *Bun Documentation: HTTP server, SQL, Test runner*. https://bun.sh/docs (truy cập 10/11/2026).

[8] Caddy. *Caddy Documentation: Automatic HTTPS, reverse_proxy, encode*. https://caddyserver.com/docs/ (truy cập 10/11/2026).

[9] React. *React Documentation: Hooks, Suspense*. https://react.dev (truy cập 10/11/2026).

[10] Node.js. *Crypto — createHmac, timingSafeEqual*. https://nodejs.org/api/crypto.html (truy cập 10/11/2026).

[11] Grafana. *k6 Documentation: Test types, thresholds, metrics*. https://k6.io/docs/ (truy cập 10/11/2026).

[12] Cormack, G. V., Clarke, C. L. A., và Büttcher, S. (2009). *Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods*. Proceedings of the 32nd International ACM SIGIR Conference, tr. 758–759.

[13] Robertson, S., và Zaragoza, H. (2009). *The Probabilistic Relevance Framework: BM25 and Beyond*. Foundations and Trends in Information Retrieval, 3(4), tr. 333–389.

[14] Sarwar, B., Karypis, G., Konstan, J., và Riedl, J. (2001). *Item-based collaborative filtering recommendation algorithms*. Proceedings of the 10th International Conference on World Wide Web, tr. 285–295.

[15] Harper, F. M., và Konstan, J. A. (2015). *The MovieLens Datasets: History and Context*. ACM Transactions on Interactive Intelligent Systems, 5(4), tr. 1–19.

[16] Schein, A. I., Popescu, A., Ungar, L. H., và Pennock, D. M. (2002). *Methods and metrics for cold-start recommendations*. Proceedings of the 25th International ACM SIGIR Conference, tr. 253–260.

[17] OpenStreetMap contributors. *OpenStreetMap: dữ liệu bản đồ theo giấy phép ODbL*. https://www.openstreetmap.org/copyright (truy cập 10/11/2026).

[18] OWASP Foundation. *OWASP Top 10: Web Application Security Risks*. https://owasp.org/www-project-top-ten/ (truy cập 10/11/2026).

[19] OWASP Foundation. *OWASP Application Security Verification Standard*. https://owasp.org/www-project-application-security-verification-standard/ (truy cập 10/11/2026).

[20] Nielsen, J. (1993). *Response Times: The 3 Important Limits*. Nielsen Norman Group. https://www.nngroup.com/articles/response-times-3-important-limits/ (truy cập 10/11/2026).

[21] Fielding, R. T. (2000). *Architectural Styles and the Design of Network-based Software Architectures*. Luận văn tiến sĩ, University of California, Irvine.

[22] Pautasso, C., Zimmermann, O., và Leymann, F. (2008). *RESTful Web Services vs. "Big" Web Services: Making the Right Architectural Decision*. Proceedings of the 17th International Conference on World Wide Web, tr. 801–810.

[23] Kleppmann, M. (2017). *Designing Data-Intensive Applications*. O'Reilly Media.

[24] W3C. *Web Content Accessibility Guidelines (WCAG) 2.1*. https://www.w3.org/TR/WCAG21/ (truy cập 10/11/2026).

[25] Nielsen, J. (1994). *10 Usability Heuristics for User Interface Design*. Nielsen Norman Group. https://www.nngroup.com/articles/ten-usability-heuristics/ (truy cập 10/11/2026).

[26] Reimers, N., và Gurevych, I. (2019). *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks*. Proceedings of EMNLP-IJCNLP 2019, tr. 3982–3992.

[27] Karpukhin, V., Oğuz, B., Min, S., Lewis, P., Wu, L., Edunov, S., Chen, D., và Yih, W. (2020). *Dense Passage Retrieval for Open-Domain Question Answering*. Proceedings of EMNLP 2020, tr. 6769–6781.

[28] Kysely. *Kysely: A type-safe TypeScript SQL query builder*. https://kysely.dev/docs/intro (truy cập 22/11/2026).

[29] Dubien, N. *fast-check: Property-based testing framework for JavaScript/TypeScript*. https://fast-check.dev/ (truy cập 22/11/2026).

[30] Gregg, B. (2020). *Systems Performance: Enterprise and the Cloud* (ấn bản 2). Addison-Wesley Professional.

[31] Salton, G., và Buckley, C. (1988). *Term-Weighting Approaches in Automatic Text Retrieval*. Information Processing & Management, 24(5), tr. 513–523.

[32] Chen, J., Xiao, S., Zhang, P., Luo, K., Lian, D., và Liu, Z. (2024). *BGE M3-Embedding: Multi-Lingual, Multi-Functionality, Multi-Granularity Text Embeddings Through Self-Knowledge Distillation*. arXiv:2402.03216.

[33] He, X., Deng, K., Wang, X., Li, Y., Zhang, Y., và Wang, M. (2020). *LightGCN: Simplifying and Powering Graph Convolution Network for Recommendation*. Proceedings of the 43rd International ACM SIGIR Conference, tr. 639–648.

[34] Rendle, S., Freudenthaler, C., Gantner, Z., và Schmidt-Thieme, L. (2009). *BPR: Bayesian Personalized Ranking from Implicit Feedback*. Proceedings of the 25th Conference on Uncertainty in Artificial Intelligence (UAI), tr. 452–461.

[35] Carbonell, J., và Goldstein, J. (1998). *The Use of MMR, Diversity-Based Reranking for Reordering Documents and Producing Summaries*. Proceedings of the 21st Annual International ACM SIGIR Conference, tr. 335–336.

[36] sionic-ai. *NanoBEIR-vi: public-ground-truth retrieval benchmark*. Hugging Face Datasets. https://huggingface.co/datasets/sionic-ai/NanoBEIR-vi (truy cập 22/12/2026).



# PHỤ LỤC A: DANH MỤC API ENDPOINT VÀ ĐẶC TẢ GIAO DIỆN LẬP TRÌNH

Bảng A.1 tổng hợp 15 router module được mount trong `backend/src/routes/index.ts` cùng điểm kiểm tra sức khỏe `/healthz`; các đường dẫn được ghi tương đối theo router. Các Bảng A.2 đến A.4 trình bày đặc tả chi tiết ba nhóm điểm cuối trọng tâm.

**Bảng A.1: Danh mục các nhóm API endpoint của hệ thống (15 router module)**

| STT | Router | Đường dẫn tương đối | Phương thức | Mô tả chức năng | Xác thực |
|---|---|---|---|---|---|
| — | `/healthz` | `/healthz` | GET | Điểm kiểm tra sức khỏe trả về `{ status: "ok" }` | Công khai |
| 1 | `auth` | `/me`, `/me/taste`, `/session`, `/auth/providers`, `/auth/*`, `/register` | GET, POST, PUT, PATCH, DELETE | Đăng ký/đăng nhập qua Better Auth, kiểm tra nhà cung cấp OAuth, hồ sơ của tôi và `GET/PUT /me/taste` cho Taste Profile | Công khai / Có phiên |
| 2 | `places` | `/places`, `/places/map`, `/places/saved`, `/places/suggestions`, `/places/recommended`, `/places/:id`, `/places/:id/posts`, `/places/:id/similar`, `/places/:id/media`, `/places/:id/images` | GET, POST | Danh sách/tìm kiếm lai ghép, bản đồ, đã lưu, gợi ý soạn bài, gợi ý cá nhân hóa (PR-STEM + Taste), chi tiết, bài viết gắn quán, thư viện ảnh và đóng góp ảnh quán | Công khai / Bắt buộc (`/saved`, `POST`) |
| 3 | `users` | `/users`, `/users/suggestions`, `/users/:handle`, `/users/:handle/posts`, `/users/:handle/collections`, `/users/:handle/follow`, `/me/notification-prefs` | GET, POST, PATCH, DELETE | Tìm kiếm người dùng, gợi ý kết nối, hồ sơ công khai, bài đăng/bộ sưu tập theo tab, theo dõi và tùy chọn thông báo | Công khai (`GET`) / Bắt buộc |
| 4 | `posts` | `/posts`, `/posts/:id`, `/posts/:id/place`, `/posts/:id/like`, `/posts/:id/save`, `/posts/:id/comments`, `/comments/:id/like`, `/comments/:id` | GET, POST, PATCH, DELETE | Bảng tin cộng đồng, tạo/xem/sửa/xoá bài viết, gắn địa điểm, thích/lưu, bình luận/trả lời 1 cấp, thích bình luận | Công khai (`GET`) / Bắt buộc |
| 5 | `notifications` | `/notifications`, `/notifications/:id`, `/notifications/events` | GET, PATCH | Danh sách thông báo, đánh dấu đã đọc và luồng đẩy SSE | Bắt buộc |
| 6 | `reviews` | `/places/:id/reviews`, `/reviews/:id/helpful`, `/users/:handle/reviews`, `/places/:id/reports` | GET, POST, DELETE | Đánh giá 4 mức (có chống trùng), bình chọn hữu ích, danh sách đánh giá công khai và báo cáo vi phạm | Công khai (`GET`) / Bắt buộc |
| 7 | `collections` | `/collections`, `/collections/liked`, `/collections/:id`, `/collections/:id/places`, `/collections/:id/places/:placeId`, `/collections/:id/reorder`, `/collections/:id/like` | GET, POST, PATCH, DELETE | Quản lý bộ sưu tập, danh sách đã thích, ghi chú quán, sắp xếp và thích bộ sưu tập công khai | Công khai (`GET`) / Bắt buộc |
| 8 | `rooms` | `/rooms`, `/rooms/mine`, `/rooms/:code`, `/rooms/:code/join`, `/rooms/:code/me/location`, `/rooms/:code/candidates`, `/rooms/:code/proposals`, `/rooms/:code/filter`, `/rooms/:code/voting/*`, `/rooms/:code/recommendations`, `/rooms/:code/quick-vote`, `/rooms/:code/quick-pick`, `/rooms/:code/events` | GET, POST, PATCH, DELETE | Tạo/tham gia phòng nhóm, ghim tọa độ, ứng viên, tiêu chí, bộ lọc, bỏ phiếu/chốt nhanh, tổng hợp LAGA, SSE và rời phòng | Thành viên phòng / Token phòng |
| 9 | `media` | `/media`, `/media/upload/:folder/:userId/:filename`, `/media/files/:folder/:userId/:filename` | POST, PUT, GET | Xin URL tải ảnh ký HMAC-SHA256 vào kho cục bộ `DATA_DIR/uploads`, nhận ảnh qua URL ký (làm sạch `sharp`) và phân phát ảnh | Bắt buộc (`POST`) / Chữ ký URL (`PUT`) |
| 10 | `tiles` | `/tiles/:z/:x/:file` | GET | Proxy tile bản đồ chống SSRF, cache LRU + đĩa, fallback OSM → Carto → tile lưới offline và cầu dao | Công khai |
| 11 | `og` | `/og/place/:id`, `/og/post/:id` | GET | Sinh thẻ xem trước Open Graph cho bot mạng xã hội | Công khai |
| 12 | `events` | `/events` | POST | Thu thập sự kiện tương tác người dùng từ trình duyệt | Công khai |
| 13 | `admin` | `/admin/overview`, `/admin/reports`, `/admin/places`, `/admin/users` | GET, POST, PATCH | 4 nhóm API quản trị (nhóm `/admin/submissions` do router `submissions` đảm nhiệm), đủ cho 5 tab Cổng quản trị | Quản trị viên / Kiểm duyệt viên (riêng `/admin/users` chỉ Quản trị viên) |
| 14 | `location` | `/landmarks`, `/me/location` | GET, PUT, DELETE | Mốc địa danh Đà Nẵng và đồng bộ GPS mã hóa AES-256-GCM (TTL 4 giờ) | Công khai (`/landmarks`) / Bắt buộc |
| 15 | `submissions` | `/places/submissions`, `/me/submissions`, `/admin/submissions`, `/admin/submissions/:id` | GET, POST, PATCH | Thành viên gửi/tra cứu đề xuất quán mới và kiểm duyệt viên xử lý đề xuất | Bắt buộc / Quản trị viên hoặc Kiểm duyệt viên |
| — | `place-media` / `post-comments` | `/places/:id/media`, `/places/:id/images`, `/posts/:id/comments`, `/comments/:id/like`, `/comments/:id` | GET, POST, PATCH, DELETE | Các router phụ trợ được gắn vào luồng địa điểm và bình luận (thư mục `backend/src/routes` gồm 23 tệp nguồn) | Công khai / Bắt buộc |

**Bảng A.2: Đặc tả chi tiết API Tìm kiếm và lọc địa điểm**

| Thuộc tính | Đặc tả kỹ thuật |
|---|---|
| Tên điểm cuối | `GET /places` |
| Tham số truy vấn | `q` (chuỗi tìm kiếm tùy chọn), `category`, `district`, `priceMax` (`1\|2\|3`), `sort` (`newest\|rating\|distance`), `lat`/`lng`, `cursor`, `limit` |
| Xử lý nội bộ | Phân tích ý định tự nhiên bằng `@rendez/schema`, chạy tìm kiếm lai ghép khi có `q` ở trang đầu, hoặc phân trang keyset cursor khi duyệt/lọc |
| Phản hồi thành công (`200`) | `{ items: Place[], next: string \| null, meta: { didYouMean?: string } }` |
| Mã lỗi chính | `400 Bad Request` (con trỏ phân trang hoặc tham số biên không hợp lệ), `429 Too Many Requests` |

**Bảng A.3: Đặc tả chi tiết API Đăng bài và kích hoạt phát hiện địa điểm**

| Thuộc tính | Đặc tả kỹ thuật |
|---|---|
| Tên điểm cuối | `POST /posts` |
| Đầu vào (JSON Body) | `{ caption: string, placeId?: string, images?: string[] }`, kèm header `Idempotency-Key` |
| Xác thực & Chống trùng | Bắt buộc cookie phiên hợp lệ; kiểm tra trùng lặp theo `idempotency_keys` trong DB |
| Phản hồi thành công (`201`) | Trả đối tượng bài đăng đã tạo; gọi `enqueuePlaceDetect` chạy phát hiện địa điểm bất đồng bộ trong tiến trình nếu thiếu `placeId` (cron 5 phút quét bù khi lỗi) |
| Mã lỗi chính | `400 Bad Request` (ảnh không thuộc quyền sở hữu hoặc nội dung sai định dạng), `401 Unauthorized`, `404 Not Found` (địa điểm không tồn tại) |

**Bảng A.4: Đặc tả chi tiết API Áp dụng đề xuất phòng nhóm thời gian thực**

| Thuộc tính | Đặc tả kỹ thuật |
|---|---|
| Tên điểm cuối | `POST /rooms/:code/proposals/:proposalId/apply` |
| Xác thực | Thành viên hợp lệ trong phòng (qua phiên tài khoản hoặc cookie `HttpOnly` token phòng) |
| Kiểm soát tương tranh | Giao dịch PostgreSQL dùng CAS có điều kiện `WHERE id = :id AND status = 'open'` |
| Phản hồi thành công (`200`) | Đối tượng `Room` cập nhật kèm bộ lọc chung; đồng thời phát sự kiện SSE qua PostgreSQL `LISTEN/NOTIFY` tới các kết nối đang mở |
| Mã lỗi chính | `403 Forbidden`, `404 Not Found`, `409 Conflict` (đề xuất đã được thành viên khác áp dụng hoặc huỷ bỏ trước đó) |



# PHỤ LỤC B: ĐẶC TẢ CHI TIẾT CÁC USE CASE MỞ RỘNG

Phụ lục này bổ sung đặc tả chi tiết cho hai use case mở rộng (UC-18, UC-19) được dẫn chiếu từ Bảng 3.3 trong Chương 3.

**Bảng B.2: Đặc tả use case Đề xuất địa điểm mới từ cộng đồng (UC-18)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-18 — Cộng đồng đề xuất thêm địa điểm mới |
| Tác nhân chính | Thành viên |
| Tiền điều kiện | Thành viên đã đăng nhập giao diện người dùng |
| Luồng sự kiện chính | 1. Thành viên mở hộp thoại Đề xuất địa điểm mới ở cuối trang Khám phá (`/discover`).<br>2. Nhập tên quán, địa chỉ, quận, hạng mục, mức giá, chọn tọa độ trên bản đồ hoặc nhập tọa độ, kèm giờ mở cửa.<br>3. Gửi đề xuất; hệ thống kiểm chứng dữ liệu qua `@rendez/schema` và lưu vào hàng chờ kiểm duyệt qua `POST /places/submissions`.<br>4. Đề xuất được lưu để tra cứu trạng thái qua API `GET /me/submissions`. |
| Luồng thay thế | 2a. Thiếu trường bắt buộc hoặc tọa độ nằm ngoài phạm vi hợp lệ: biểu mẫu thông báo lỗi chi tiết ngay tại trường nhập trước khi gửi. |
| Hậu điều kiện | Đề xuất được lưu ở trạng thái chờ kiểm duyệt và hiển thị ngay trong hàng chờ của Cổng quản trị. |

**Bảng B.3: Đặc tả use case Kiểm duyệt và xử lý đề xuất quản trị (UC-19)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-19 — Kiểm duyệt báo cáo, phê duyệt đề xuất quán và quản trị dữ liệu |
| Tác nhân chính | Quản trị viên (hoặc Kiểm duyệt viên đối với các tab nội dung) |
| Tiền điều kiện | Đã đăng nhập tài khoản có vai trò Quản trị hoặc Kiểm duyệt trong Cổng quản trị (`/admin`) |
| Luồng sự kiện chính | 1. Quản trị viên mở một trong 5 tab tại Cổng quản trị: Tổng quan, Báo cáo, Đề xuất quán, Địa điểm, Người dùng.<br>2. Rà soát danh sách đề xuất địa điểm mới hoặc báo cáo vi phạm từ cộng đồng.<br>3. Chọn Phê duyệt (hoặc Từ chối kèm lý do): hệ thống thực hiện giao dịch nguyên tử tạo địa điểm công khai kèm ảnh đính kèm từ đề xuất, chuyển trạng thái hồ sơ, gửi thông báo cho người đề xuất, ghi bản ghi `AuditLog` và gọi `enqueueEmbedPlace` để tính vector nhúng bất đồng bộ.<br>4. Quản lý địa điểm và người dùng trong các tab tương ứng; thao tác nhạy cảm được che PII và ghi `AuditLog`; chỉ số vận hành xem trong tab Tổng quan. |
| Luồng thay thế | 3a. Tên địa điểm được duyệt trùng với quán sẵn có: hệ thống tự động thêm phần phân biệt ở mã định danh để không ghi đè dữ liệu cũ.<br>3b. Tài khoản người dùng thường cố truy cập đường dẫn `/admin`: lớp bảo vệ vai trò từ chối quyền truy cập. |
| Hậu điều kiện | Địa điểm được duyệt hiển thị công khai trên Khám phá/Bản đồ; mọi thay đổi quản trị đều có bản ghi kiểm toán nội bộ trong `audit_logs`. |

# PHỤ LỤC C: CHI TIẾT LƯỢC ĐỒ CƠ SỞ DỮ LIỆU VÀ CÁC SƠ ĐỒ ERD PHÂN RÃ THEO MIỀN

Phụ lục này cung cấp đặc tả chi tiết bảng trung tâm `places` (Bảng C.1), danh mục 14 kiểu liệt kê Enum (Bảng C.2) và ba sơ đồ thực thể liên kết phân rã chi tiết theo miền nghiệp vụ (Hình C.1 đến Hình C.3) được dẫn chiếu từ Mục 3.7.

**Bảng C.1: Mô tả cấu trúc chi tiết bảng Địa điểm (`places`, trích các nhóm cột chính)**

Bảng `places` gồm 35 cột vật lý trong migration hiện hành; bảng dưới liệt kê các cột nghiệp vụ và cột dẫn xuất chính (nhóm metadata kiểm duyệt/cào dữ liệu được tóm tắt ở các dòng cuối). Mọi cột thời gian dùng kiểu PostgreSQL `TIMESTAMP(3)` (`timestamp(3) without time zone`).

| Trường dữ liệu | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `text` | Khoá chính | Định danh duy nhất dạng slug sinh từ tên và địa chỉ |
| `name` | `text` | Bắt buộc | Tên địa điểm tiếng Việt có dấu |
| `address` | `text` | Bắt buộc | Địa chỉ hiển thị của địa điểm |
| `city` | `text` | Mặc định `"Đà Nẵng"` | Thành phố trực thuộc |
| `district` | `text` | Cho phép rỗng | Một trong 12 địa bàn (phường/xã) chuẩn Đà Nẵng 2025 |
| `category` | `PlaceCategory` (Enum) | Bắt buộc | Một trong 7 hạng mục: `restaurant`, `cafe`, `street-food`, `bar`, `bakery`, `dessert`, `entertainment` |
| `price_level` | `integer` | `NULL` hoặc `CHECK (price_level IS NULL OR price_level BETWEEN 1 AND 3)` | Mức giá tham khảo theo 3 bậc |
| `lat` | `double precision` | Cho phép rỗng | Vĩ độ thực tế của địa điểm |
| `lng` | `double precision` | Cho phép rỗng | Kinh độ thực tế của địa điểm |
| `status` | `PlaceStatus` (Enum) | Mặc định `unknown` | Trạng thái hoạt động: `open`, `closed`, `unknown` |
| `description` | `text` | Cho phép rỗng | Mô tả chi tiết phục vụ hiển thị và vector nhúng |
| `phone` | `text` | Cho phép rỗng | Số điện thoại liên hệ |
| `opening_hours` | `text` | Cho phép rỗng | Giờ mở cửa dạng chuỗi chuẩn hóa |
| `geo_source`, `geo_precision`, `venue_page_url`, `tier`, `osm_id`, `image_kind`, `image_note` | `text` | Cho phép rỗng | Siêu dữ liệu nguồn, độ chính xác định vị và ảnh của corpus |
| `verified` | `boolean` | Mặc định `false` | Cờ đã xác minh thực địa |
| `collected_at` | `timestamp(3)` | Cho phép rỗng | Thời điểm thu thập dữ liệu |
| `published_at` | `timestamp(3)` | Cho phép rỗng | Thời điểm được công bố hiển thị công khai |
| `moderation_status`, `moderation_note`, `moderated_by`, `moderated_at`, `created_by`, `updated_by` | `text` / `uuid` / `timestamp(3)` | Cho phép rỗng | Metadata kiểm duyệt và người tạo/cập nhật |
| `created_at`, `updated_at` | `timestamp(3)` | `created_at` mặc định `CURRENT_TIMESTAMP` | Mốc tạo và cập nhật bản ghi |
| `deleted_at` | `timestamp(3)` | Cho phép rỗng | Thời điểm xoá mềm giữ toàn vẹn tham chiếu |
| `version` | `integer` | Mặc định `1` | Số phiên bản kiểm soát đồng thời lạc quan |
| `search_text` | `text` | `NOT NULL DEFAULT ''` | Chuỗi tìm kiếm chuẩn hóa (tên, địa chỉ, thành phố, quận, tag, mô tả), cập nhật tự động bằng trigger |
| `search_tsv` | `tsvector` | Cho phép rỗng | Vector FTS trọng số A/B/C/D trên tên, tag, địa chỉ/quận/thành phố và mô tả |

> [!NOTE]
> Hai cột `search_text` và `search_tsv` được tạo bởi migration `20261208163000_search_fts_and_trgm_materialized` và cập nhật bằng trigger `places_search_columns_trg` cùng trigger trên `place_tags`; chúng không được ánh xạ trong model Prisma `Place` mà chỉ đọc/ghi qua SQL thô. Các chỉ mục GIN liên quan gồm `places_search_text_trgm_idx` trên `search_text gin_trgm_ops`, `places_search_tsv_gin_idx` trên `search_tsv` và `places_name_norm_trgm_idx` trên `immutable_search_normalize(name) gin_trgm_ops`; ngoài ra có các chỉ mục B-tree `places_published_at_status_idx`, `places_lat_lng_idx`, `places_category_idx`, `places_district_idx` và chỉ mục một phần `places_active_published_idx` cho bản ghi chưa xoá.

**Bảng C.2: Tổng hợp 14 kiểu liệt kê (Enum) trong cơ sở dữ liệu**

| STT | Tên Enum (trong lược đồ) | Các giá trị hợp lệ | Miền nghiệp vụ áp dụng |
|---|---|---|---|
| 1 | `UserRole` | `user`, `moderator`, `admin` | Tài khoản & Phân quyền RBAC |
| 2 | `PlaceCategory` | `cafe`, `restaurant`, `street_food` (`@map "street-food"`), `bakery`, `dessert`, `bar`, `entertainment` | Địa điểm & Đề xuất quán |
| 3 | `PlaceStatus` | `open`, `closed`, `unknown` | Địa điểm |
| 4 | `SubmissionStatus` | `pending`, `reviewed`, `dismissed` | Đề xuất địa điểm cộng đồng |
| 5 | `PlaceMediaKind` | `venue` (không gian), `dish_real` (món thực tế), `menu_price` (bảng giá/thực đơn) | Thư viện ảnh địa điểm |
| 6 | `ReviewTier` | `must_try` (phải thử), `good` (rất ngon), `ok` (ổn), `not_for_me` (cần cải thiện) | Đánh giá 4 mức |
| 7 | `ReportReason` | `closed`, `wrong_info` (`@map "wrong-info"`), `duplicate`, `outdated_menu`, `wrong_image`, `other` | Báo cáo vi phạm địa điểm |
| 8 | `ReportStatus` | `pending`, `reviewed`, `dismissed` | Kiểm duyệt báo cáo |
| 9 | `RoomPhase` | `filtering` (đang lọc), `voting` (đang bỏ phiếu), `locked` (đã chốt) | Phòng nhóm cộng tác |
| 10 | `RoomVotingMode` | `swipe_match`, `ranked_choice` (xếp hạng IRV), `random_wheel` (quay ngẫu nhiên) | Chế độ bình chọn phòng |
| 11 | `RoomProposalKind` | `include` (bao gồm), `exclude` (loại trừ) | Loại tiêu chí đề xuất phòng |
| 12 | `RoomProposalField` | `category`, `district`, `keyword`, `price_max` (`@map "priceMax"`) | Trường tiêu chí phòng |
| 13 | `RoomProposalStatus` | `open`, `applied`, `dismissed` | Trạng thái đề xuất tiêu chí phòng |
| 14 | `NotificationType` | `place_suggestion` (`"place-suggestion"`), `like`, `comment`, `follow`, `system`, `room_event` (`"room-event"`) | Thông báo người dùng |

```mermaid
erDiagram
    NGUOI_DUNG ||--o{ PHIEN_DANG_NHAP : "1-n"
    NGUOI_DUNG ||--o{ TAI_KHOAN_LIEN_KET : "1-n"
    NGUOI_DUNG ||--o{ QUAN_HE_THEO_DOI : "người theo dõi"
    NGUOI_DUNG |o--o{ NHAT_KY_KIEM_TOAN : "thao tác"
    NGUOI_DUNG ||--o{ KHOA_LUY_DANG : "1-n"

    NGUOI_DUNG {
        uuid id PK
        text name
        text handle UK
        text email UK
        bool email_verified
        text role
        bool private_profile
        json taste_prefs
        json notification_prefs
        timestamp deleted_at
    }
    PHIEN_DANG_NHAP {
        uuid id PK
        uuid user_id FK
        text token UK
        timestamp expires_at
    }
    TAI_KHOAN_LIEN_KET {
        uuid id PK
        uuid user_id FK
        text provider_id
        text account_id
        text password
    }
    MA_XAC_THUC {
        uuid id PK
        text identifier
        text value
        timestamp expires_at
    }
    QUAN_HE_THEO_DOI {
        uuid follower_id PK, FK
        uuid following_id PK, FK
        timestamp created_at
    }
    NHAT_KY_KIEM_TOAN {
        uuid id PK
        uuid actor_id FK
        text action
        text entity
        text entity_id
        json meta
        timestamp created_at
    }
    KHOA_LUY_DANG {
        text key PK
        uuid user_id PK, FK
        text request_hash
        text status
        timestamp expires_at
    }
    CITY_LANDMARK {
        uuid id PK
        text slug UK
        text name
        text district
        float lat
        float lng
        int sort_order
    }
```

*Hình C.1: Sơ đồ ERD phân rã miền Tài khoản và Kiểm toán*

```mermaid
erDiagram
    NGUOI_DUNG ||--o{ PHONG : "sở hữu"
    NGUOI_DUNG |o--o{ THANH_VIEN_PHONG : "là thành viên"
    PHONG ||--o{ THANH_VIEN_PHONG : "1-n"
    PHONG ||--o{ DE_XUAT_TRONG_PHONG : "1-n"
    PHONG ||--o{ UNG_VIEN_PHONG : "1-n (tối đa 50)"
    PHONG ||--o{ PHIEU_BAU_PHONG : "1-n"
    PHONG |o--o| DIA_DIEM : "quán thắng"
    THANH_VIEN_PHONG ||--o{ DE_XUAT_TRONG_PHONG : "đề xuất"
    THANH_VIEN_PHONG ||--o{ UNG_VIEN_PHONG : "đề cử"
    THANH_VIEN_PHONG ||--o{ PHIEU_BAU_PHONG : "bỏ phiếu"
    DIA_DIEM ||--o{ UNG_VIEN_PHONG : "ứng viên"
    UNG_VIEN_PHONG ||--o{ PHIEU_BAU_PHONG : "nhận phiếu"

    PHONG {
        uuid id PK
        text code UK
        text name
        uuid owner_id FK
        text phase
        text voting_mode
        timestamp voting_deadline_at
        uuid winner_place_id FK
        timestamp locked_at
        json filter
        int version
        timestamp created_at
        timestamp updated_at
    }
    THANH_VIEN_PHONG {
        uuid id PK
        uuid room_id FK
        uuid user_id FK
        text display_name
        bool is_guest
        text token_hash UK
        timestamp last_seen_at
        timestamp joined_at
    }
    DE_XUAT_TRONG_PHONG {
        uuid id PK
        uuid room_id FK
        uuid member_id FK
        text kind
        text field
        text value
        text status
        uuid applied_by FK
        timestamp applied_at
        timestamp created_at
        timestamp updated_at
    }
    UNG_VIEN_PHONG {
        uuid id PK
        uuid room_id FK
        text place_id FK
        uuid added_by_member_id FK
        timestamp created_at
    }
    PHIEU_BAU_PHONG {
        uuid id PK
        uuid room_id FK
        uuid candidate_id FK
        uuid member_id FK
        text decision
        int rank
        timestamp created_at
        timestamp updated_at
    }
    DIA_DIEM {
        text id PK
        text name
        text category
        text district
    }
```

*Hình C.2: Sơ đồ ERD phân rã miền Phòng nhóm cộng tác và Bỏ phiếu*

```mermaid
erDiagram
    NGUOI_DUNG ||--o{ BAI_DANG : "viết"
    NGUOI_DUNG ||--o{ BINH_LUAN : "viết"
    NGUOI_DUNG ||--o{ DANH_GIA : "đánh giá"
    NGUOI_DUNG ||--o{ BINH_CHON_HUU_ICH : "bình chọn"
    NGUOI_DUNG ||--o{ BAO_CAO_DIA_DIEM : "báo cáo"
    NGUOI_DUNG ||--o{ BO_SUU_TAP : "sở hữu"
    NGUOI_DUNG ||--o{ THONG_BAO : "nhận"
    NGUOI_DUNG ||--o{ DE_XUAT_DIA_DIEM : "gửi đề xuất"
    DIA_DIEM ||--o{ BAI_DANG : "gắn thẻ"
    DIA_DIEM ||--o{ DANH_GIA : "nhận"
    DIA_DIEM ||--o{ BAO_CAO_DIA_DIEM : "bị báo cáo"
    DIA_DIEM |o--o{ DE_XUAT_DIA_DIEM : "được tạo từ"
    BAI_DANG ||--o{ ANH_BAI_DANG : "kèm ảnh"
    BAI_DANG ||--o{ BINH_LUAN : "chứa"
    BAI_DANG ||--o{ THICH_BAI_DANG : "nhận"
    BAI_DANG ||--o{ LUU_BAI_DANG : "được lưu"
    BAI_DANG ||--o| THONG_BAO_GOI_Y_DIA_DIEM : "gợi ý"
    BINH_LUAN |o--o{ BINH_LUAN : "trả lời 1 cấp"
    BINH_LUAN ||--o{ THICH_BINH_LUAN : "nhận"
    DANH_GIA ||--o{ ANH_DANH_GIA : "kèm ảnh"
    DANH_GIA ||--o{ BINH_CHON_HUU_ICH : "nhận phiếu"
    BO_SUU_TAP ||--o{ BO_SUU_TAP_DIA_DIEM : "chứa"
    BO_SUU_TAP ||--o{ THICH_BO_SUU_TAP : "nhận"
    DIA_DIEM ||--o{ BO_SUU_TAP_DIA_DIEM : "được lưu"
    THONG_BAO ||--o| THONG_BAO_GOI_Y_DIA_DIEM : "đính kèm"

    BAI_DANG {
        uuid id PK
        uuid author_id FK
        text place_id FK
        text caption
        timestamp pinned_at
        timestamp deleted_at
    }
    ANH_BAI_DANG {
        uuid id PK
        uuid post_id FK
        text url
        int position
    }
    THICH_BAI_DANG {
        uuid post_id PK, FK
        uuid user_id PK, FK
    }
    LUU_BAI_DANG {
        uuid post_id PK, FK
        uuid user_id PK, FK
    }
    BINH_LUAN {
        uuid id PK
        uuid post_id FK
        uuid author_id FK
        uuid parent_id FK
        text content
    }
    THICH_BINH_LUAN {
        uuid comment_id PK, FK
        uuid user_id PK, FK
    }
    DANH_GIA {
        uuid id PK
        text place_id FK
        uuid author_id FK
        text tier
        text content
        text[] recommended_dishes
        text[] quick_tags
        timestamp deleted_at
    }
    ANH_DANH_GIA {
        uuid id PK
        uuid review_id FK
        text url
        int position
    }
    BINH_CHON_HUU_ICH {
        uuid review_id PK, FK
        uuid user_id PK, FK
        timestamp created_at
    }
    BAO_CAO_DIA_DIEM {
        uuid id PK
        text place_id FK
        uuid reporter_id FK
        text reason
        text status
        int version
    }
    BO_SUU_TAP {
        uuid id PK
        uuid owner_id FK
        text name
        bool is_private
        int version
        timestamp deleted_at
    }
    BO_SUU_TAP_DIA_DIEM {
        uuid collection_id PK, FK
        text place_id PK, FK
        int position
        text note
    }
    THICH_BO_SUU_TAP {
        uuid collection_id PK, FK
        uuid user_id PK, FK
    }
    THONG_BAO {
        uuid id PK
        uuid user_id FK
        text type
        json payload
        timestamp read_at
    }
    THONG_BAO_GOI_Y_DIA_DIEM {
        uuid post_id PK, FK
        uuid notification_id FK, UK
        timestamp created_at
    }
    DE_XUAT_DIA_DIEM {
        uuid id PK
        uuid submitter_id FK
        text name
        text address
        text category
        text district
        text status
        uuid reviewer_id FK
        uuid created_place_id FK
    }
```

Tên bảng vật lý tương ứng của các thực thể trong sơ đồ: `BAI_DANG` = `posts`, `BINH_LUAN` = `comments`, `DANH_GIA` = `reviews`, `BINH_CHON_HUU_ICH` = `review_helpful_votes`, `ANH_DANH_GIA` = `review_images`, `BAO_CAO_DIA_DIEM` = `place_reports`, `BO_SUU_TAP_DIA_DIEM` = `collection_places`, `THONG_BAO` = `notifications` và `THONG_BAO_GOI_Y_DIA_DIEM` = `place_suggestion_notifications`.

*Hình C.3: Sơ đồ ERD phân rã miền Cộng đồng, Đánh giá 4 mức, Bộ sưu tập, Báo cáo, Thông báo và Đề xuất quán*

# PHỤ LỤC D: TOÀN BỘ ẢNH CHỤP CÁC MÀN HÌNH PHỤ TRỢ CỦA HỆ THỐNG

Phụ lục này lưu trữ 24 màn hình phụ trợ (chi tiết từng hộp thoại, tab quản trị, hồ sơ, bộ sưu tập và điều hướng tĩnh) bổ sung cho 8 màn hình chính đã trình bày ở Mục 4.6.

## D.1. Nhóm màn hình xác thực và hỗ trợ tài khoản

![Màn hình Quên mật khẩu](hinh/fig-4-03-forgot-password.png)

*Hình D.1: Màn hình Quên mật khẩu (`/forgot-password`)*

![Màn hình Xác thực email](hinh/fig-4-04-verify-email.png)

*Hình D.2: Màn hình Xác thực email và gửi lại liên kết kích hoạt (`/verify-email`)*

![Trang Điều khoản sử dụng](hinh/fig-4-36-terms.png)

*Hình D.3: Trang Điều khoản sử dụng (`/terms`)*

![Trang Chính sách quyền riêng tư](hinh/fig-4-37-privacy.png)

*Hình D.4: Trang Chính sách quyền riêng tư (`/privacy`)*

![Màn hình Lỗi 404](hinh/fig-4-38-not-found.png)

*Hình D.5: Màn hình điều hướng an toàn khi đường dẫn không tồn tại (`404 Not Found`)*

## D.2. Nhóm màn hình khám phá, đánh giá và bộ sưu tập

![Màn hình Tìm kiếm truy vấn không dấu](hinh/fig-4-06-search.png)

*Hình D.6: Màn hình Tìm kiếm tổng hợp (`/search`) hỗ trợ tiếng Việt không dấu*

![Khu vực Đánh giá 4 mức](hinh/fig-4-09-place-reviews.png)

*Hình D.7: Khu vực Đánh giá 4 mức (Phải thử, Rất ngon, Bình thường, Cần cải thiện), điểm trung bình thang 5 và bình chọn hữu ích*

![Hộp thoại Lưu vào bộ sưu tập](hinh/fig-4-10-save-collection-dialog.png)

*Hình D.8: Hộp thoại Lưu địa điểm vào bộ sưu tập cá nhân*

![Trang Đã lưu](hinh/fig-4-11-saved.png)

*Hình D.9: Trang Đã lưu (`/saved`) quản lý bài viết, địa điểm và bộ sưu tập đã lưu*

![Hộp thoại Đề xuất địa điểm mới](hinh/fig-4-12-suggest-place-dialog.png)

*Hình D.10: Hộp thoại Đề xuất địa điểm mới gửi cộng đồng kiểm duyệt*

![Trang Chi tiết bộ sưu tập](hinh/fig-4-13-collection-detail.png)

*Hình D.11: Trang Chi tiết bộ sưu tập (`/collections/:id`) hỗ trợ sắp xếp thứ tự và ghi chú quán*

## D.3. Nhóm màn hình cá nhân, cộng đồng và thông báo

![Trang Hồ sơ cá nhân](hinh/fig-4-14-profile.png)

*Hình D.12: Trang Hồ sơ cá nhân (`/profile`)*

![Trang Hồ sơ người dùng công khai](hinh/fig-4-15-public-profile.png)

*Hình D.13: Trang Hồ sơ công khai (`/u/:handle`) với thao tác theo dõi và danh sách bài đăng*

![Trang Cài đặt tài khoản](hinh/fig-4-16-settings.png)

*Hình D.14: Trang Cài đặt (`/settings`) tùy chỉnh thông báo, thẻ Taste Profile, đổi mật khẩu và xóa tài khoản*

![Thẻ Taste Profile trong Cài đặt](hinh/fig-4-34-taste-settings.png)

*Hình D.15: Thẻ Taste Profile trong trang Cài đặt với vibes, mức giá và địa bàn ưa thích*

![Khung soạn bài đăng](hinh/fig-4-18-compose-post.png)

*Hình D.16: Khung soạn bài đăng kèm tự động gợi ý địa điểm theo nội dung*

![Trang Chi tiết bài viết](hinh/fig-4-19-post-detail.png)

*Hình D.17: Trang Chi tiết bài viết (`/post/:id`) kèm luồng bình luận/trả lời 1 cấp*

![Trung tâm Thông báo](hinh/fig-4-22-notifications.png)

*Hình D.18: Trung tâm Thông báo (`/notification`) phân loại thông báo tương tác và phòng nhóm*

![Sảnh Phòng nhóm](hinh/fig-4-23-rooms-lobby.png)

*Hình D.19: Sảnh Phòng nhóm (`/rooms`) cho phép tạo phòng mới hoặc tham gia bằng mã 6 ký tự*

## D.4. Nhóm màn hình các phân hệ còn lại của Cổng quản trị (`/admin`)

![Admin — Quản lý địa điểm](hinh/fig-4-27-admin-places.png)

*Hình D.20: Cổng quản trị — Tab Quản lý địa điểm*

![Admin — Duyệt đề xuất địa điểm](hinh/fig-4-28-admin-submissions.png)

*Hình D.21: Cổng quản trị — Tab Đề xuất quán từ cộng đồng chờ kiểm duyệt*

![Admin — Xử lý báo cáo](hinh/fig-4-29-admin-reports.png)

*Hình D.22: Cổng quản trị — Tab Báo cáo vi phạm*

![Admin — Quản lý người dùng](hinh/fig-4-30-admin-users.png)

*Hình D.23: Cổng quản trị — Tab Quản lý người dùng (RBAC)*

## D.5. Nhóm màn hình phòng nhóm bổ sung

![Tiêu chí từng thành viên trong phòng nhóm](hinh/fig-4-25-room-preferences.png)

*Hình D.24: Khu vực Tiêu chí từng thành viên trong phòng nhóm cộng tác (`/rooms/:code`)*
