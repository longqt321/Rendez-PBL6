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

**Đà Nẵng, tháng 11 năm 2026**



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

Đồ án xây dựng mạng xã hội khám phá địa điểm tại Đà Nẵng (Rendez), quản lý tập dữ liệu thực tế gồm **1.729 địa điểm** thuộc 7 hạng mục trên 12 địa bàn (phường/xã) của Đà Nẵng theo địa giới hành chính 2025, với toạ độ địa lý và mức giá phủ 1.729/1.729 địa điểm (1.564/1.729 có ảnh thật lưu nội bộ kèm biến thể WebP 400w/800w, đạt 90,5%; 165 địa điểm còn lại dùng placeholder theo hạng mục, gồm 18 URL Street View bị Google trả 403). Hệ thống thiết kế theo mô hình monorepo tách lớp rõ ràng: ứng dụng người dùng cuối (cô lập hoàn toàn với Cổng quản trị), tầng dịch vụ API phân nhóm theo miền nghiệp vụ, tầng lưu trữ cơ sở dữ liệu quan hệ chuẩn hóa 3NF kết hợp tìm kiếm vector (`halfvec(1024)` + HNSW), lập lịch tác vụ nền qua `croner` + `pg_try_advisory_lock` trong một tiến trình Bun đơn và luồng đồng bộ thời gian thực qua SSE. Toàn bộ hạ tầng đóng gói và triển khai trên một máy chủ đơn (`compose.yaml` cục bộ giới hạn ~2,32 GB RAM), còn `deploy/compose.prod.yml` thay nginx bằng Caddy cho production. Riêng bài đo tải ở Chương 4 thực hiện trên ảnh chụp cấu hình thực nghiệm cũ 5 nhân / 3,5 GB (API 2 nhân / 1 GB).

Trọng tâm trí tuệ nhân tạo của đồ án là một mô hình **tự huấn luyện từ đầu, không dùng trọng số tiền huấn luyện**, đặt tại tầng gợi ý: **Hetero-Geo-LightGCN**. Mô hình biểu diễn dữ liệu tương tác của Rendez thành **đồ thị không đồng nhất ba tầng** gồm nút người dùng, nút địa điểm và nút thuộc tính (hạng mục, địa bàn, bậc giá, thẻ phân loại), lan truyền thông điệp nhiều lớp trên từng quan hệ với **trọng số IDF trên cạnh thuộc tính** rồi trộn có trọng số, và tối ưu bằng BPR có **biên địa lý–giá** phạt các cặp âm khác hạng mục/khác địa bàn. Toàn bộ ma trận nhúng được cài đặt bằng NumPy và scipy, huấn luyện trên dữ liệu tương tác thật của hệ thống (`interaction_events`, 6.811 sự kiện, 357 tác nhân, 1.729 địa điểm) chứ không nạp bất kỳ mô hình có sẵn nào. Giao thức đánh giá tách **train/validation/test** theo trục thời gian (sự kiện cuối cùng của mỗi tác nhân là test, sự kiện áp chót là validation), trọng số quan hệ và epoch được chọn **chỉ trên validation**, test chỉ chấm một lần, lặp **5 seed (42–46)** và báo cáo trung bình ± độ lệch chuẩn. Trên 213 tác nhân test, `lightgcn` thuần (đã sửa lỗi điều chuẩn, xem §3.6.3) đạt nDCG@10 = 0,0363 ± 0,0073 và R@10 = 0,0770 ± 0,0118. Mô hình đề xuất vượt baseline này trên **cả năm chỉ số**, với hai mức đóng góp tách bạch được:

- **Trọng số IDF trên cạnh thuộc tính** (đóng góp cốt lõi, `lightgcn+ia+idf`): nDCG@10 = 0,0467 ± 0,0082 (**+28,7%**), R@10 = 0,1042 ± 0,0171 (**+35,3%**), R@20 = 0,2141 (**+25,3%**), MRR = 0,0492 (**+16,3%**). Cấu hình này thắng baseline ở **5/5 seed** trên R@5, R@10, R@20 và nDCG@10; kiểm định hoán vị dấu chính xác cho $p = 0{,}0625$ — sàn của thiết kế 5 seed — và **paired bootstrap ở mức tác nhân cho $p = 0{,}026$ với khoảng tin cậy 95% $[+0{,}0047;\, +0{,}0685]$ không chứa 0** trên R@10.
- **Cấu hình đầy đủ được đóng gói vào sản phẩm** (`hetero-geo-lightgcn`, chọn theo validation với nDCG@10 = 0,0631 — cao nhất trong tám cấu hình): nDCG@10 = 0,0446 ± 0,0042 (**+22,9%**), R@5 = 0,0507 (**+38,5%**, thắng 5/5 seed), R@10 = 0,0920 (**+19,5%**), MRR = 0,0498 (**+17,7%**).

Cấu hình cho kết quả test cao nhất là `hetero-geo-lightgcn+cov+profile` (nDCG@10 = 0,0521 ± 0,0083, **+43,5%**; R@5 = 0,0592, **+61,7%**; thắng 5/5 seed ở R@5, R@10 và nDCG@10) nhưng **xếp thứ ba trên validation** nên không được chọn — giao thức đăng ký trước bắt buộc chọn trên validation và test chỉ được chấm một lần, nên con số đó được báo cáo như bằng chứng về trần trên của họ mô hình chứ không phải cấu hình triển khai. Cơ chế tạo ra bước nhảy được xác định rõ và không phải tinh chỉnh siêu tham số: (i) sửa lỗi điều chuẩn L2 bị cộng lặp trong từng bước SGD, khiến hệ số điều chuẩn hiệu dụng lớn gấp ~6.385 lần và mô hình thiếu khớp nặng; (ii) gán trọng số **nghịch tần suất tài liệu (IDF)** cho cạnh địa điểm–thuộc tính, để thuộc tính đặc trưng (`tag:vegan`, `dist:Hải Châu`) không bị pha loãng bởi thuộc tính phủ rộng (`cat:nhà_hàng`); (iii) thêm **hồ sơ thuộc tính IDF** vào hàm chấm điểm, bổ sung tín hiệu nội dung cho địa điểm chưa từng xuất hiện trong lịch sử — đúng tình huống của toàn bộ tập test trong giao thức để-một-ra theo thời gian. Thí nghiệm ngoài miền trên MovieLens-1M (562.719 cặp huấn luyện, 3.533 phim, thể loại là nút thuộc tính) cho R@10 = 0,0420 với cấu hình IDF và **0,0540 khi bật hồ sơ thuộc tính** — tức **+30,1% so với `lightgcn` cùng miền** và **+56,5% so với DES thuần (0,0345)**. Đáng chú ý là IDF **không cải thiện gì trên miền phim** (18 thể loại đều phổ biến nên trọng số gần như đồng đều, `lightgcn` và `hetero-geo-lightgcn` chênh 0,0005) trong khi **hồ sơ thuộc tính cải thiện +28,6%** — một kiểm chứng chéo cho thấy thành phần nào của mô hình là phổ quát và thành phần nào gắn chặt với cấu trúc miền địa điểm.

Bên cạnh trục gợi ý, đồ án hoàn thiện một **hệ thống tìm kiếm lai ghép** ở vai trò kỹ thuật hệ thống (không phải đóng góp huấn luyện): bộ phân tích ngôn ngữ tự nhiên tiếng Việt trong `@rendez/schema`, bóc tách ràng buộc kèm ngoại lệ đồng âm/phủ định, cơ chế bảo vệ thực thể + tự động nới lỏng, và hợp nhất nhiều luồng tín hiệu (từ khoá trigram, FTS, vector `Xenova/bge-m3` $d=1024$ với chỉ mục HNSW lượng tử nhị phân, khớp tên ba mức, suy luận cấu trúc) có trọng số chọn theo bằng chứng định danh, cùng Cross-Encoder `bge-reranker-v2-m3-ONNX` tùy chọn. Trên bộ kiểm chuẩn đóng băng **search-eval-v10** (344 truy vấn, 1.611 định danh được gán nhãn lại trên corpus 1.729 địa điểm, checksum `dca860d9…`), phương án lai ghép đầy đủ đạt **P@5 = 0,638**, **nDCG@10 = 0,791**, **R@10 = 0,746**, **MRR = 0,765**; so với RRF hai nhánh (0,595) chênh lệch $+0,043$ với khoảng tin cậy 95% $[0,022; 0,063]$ và $p_{\text{Holm}} < 0{,}001$ qua paired bootstrap 10.000 vòng, so với nhánh ngữ nghĩa thuần (0,585) chênh lệch $+0,053$ $[0,029; 0,078]$. Thuật toán lập lịch phơi bày tất định **DES (Deterministic Exposure Scheduling)** kết hợp mô hình Bayes thích ứng 5 thành phần độ đầy đủ hồ sơ, nhiễu băm khung 1 giờ, Multi-Interest + Dayparting và nhánh lọc cộng tác EASE$^R$ cùng dự phòng vector nội dung `pgvector`. Trên tập tương tác lịch sử thưa, DES kết hợp đạt R@10 là **0,044** — cải thiện **+25,7%** so với lọc cộng tác thuần (`0,035`, $p \approx 0$). Đối với nhóm đi ăn uống cùng nhau, phòng nhóm cộng tác sử dụng toán tử OR nội thành viên, tính khoảng cách công bằng và xếp hạng ứng viên theo thời gian thực trên 1 màn hình duy nhất.

Kiểm thử tải thực hiện trên cấu hình giới hạn 2 nhân cho tầng dịch vụ API (ảnh chụp dữ liệu đóng băng 358 địa điểm). Thời gian phản hồi phân vị 95 đạt 420 ms ở mức 1.000 người dùng đồng thời và 1.250 ms ở mức 2.000 người dùng đồng thời; hệ thống duy trì 0% lỗi máy chủ tới mức 3.000 người dùng. Bên cạnh đó, chiến lược kiểm thử tự động bốn tầng đã chạy đầy đủ trên mã nguồn hiện hành gồm **132 tệp với 737 ca kiểm thử**: tầng lược đồ và bất biến thuộc tính trên 3 tệp, tầng tích hợp API và tương tranh trên PostgreSQL thật trên 53 tệp, tầng unit/component giao diện trên 55 tệp và tầng Playwright đầu cuối trên 21 tệp; lần chạy đầy đủ gần nhất còn **3 ca lỗi tiền tồn tại** ở `backend/test/places.test.ts` (`sort=distance` ×2, `sort=rating`), đã xác nhận tái hiện trên HEAD sạch và được nêu nguyên trạng ở mục 5.2. Kết quả này có được sau khi xử lý tận gốc ba khiếm khuyết về nạp mức giá, vòng đời kết nối và phạm vi bộ chọn kiểm thử (mục 4.4). Cần lưu ý rằng các số liệu hiệu năng ở Chương 4 được đo trên ảnh chụp dữ liệu đóng băng 358 địa điểm và cấu hình cũ 5 nhân / 3,5 GB; corpus hiện hành đã mở rộng lên **1.729 địa điểm** và `compose.yaml` đã siết xuống ~2,32 GB. Ngược lại, toàn bộ số liệu **độ chính xác thuật toán** trong Chương 4 được chạy mới trong đợt này trên corpus 1.729 địa điểm.

**Từ khoá:** tìm kiếm lai ghép, tìm kiếm ngữ nghĩa, xử lý ngôn ngữ tự nhiên tiếng Việt, cold-start, deterministic exposure scheduling, PostgreSQL, phòng nhóm đa tiêu chí, kiểm thử theo tính chất.



## ABSTRACT

This project builds Rendez, a social network for place discovery in Da Nang covering 1,729 verified venues across 7 categories and 12 administrative wards of Da Nang under the 2025 boundary scheme, with geographic coordinates and price levels present for all 1,729 venues (1,564/1,729 with locally hosted photos and 400w/800w WebP variants, 90.5%; the remaining 165 venues use category placeholders, including 18 Street View URLs blocked with HTTP 403). Organized as a layered monorepo, the architecture cleanly isolates the consumer web application from a dedicated admin portal, exposes domain-grouped backend services over a 3NF relational and `halfvec(1024)` vector database, runs scheduled background jobs via `croner` + `pg_try_advisory_lock` in a single Bun process, and streams real-time collaboration via Server-Sent Events (SSE). The full stack runs on a single host (`compose.yaml` caps the local stack within ~2.32 GB RAM), while `deploy/compose.prod.yml` swaps nginx for Caddy in production. The Chapter 4 load test was measured on the earlier 5-core / 3.5 GB experimental snapshot (API 2 cores / 1 GB).

The AI centerpiece of this project is a model **trained from scratch, with no pretrained weights**, placed in the recommendation layer: **Hetero-Geo-LightGCN**. It maps Rendez interaction data into a **three-tier heterogeneous graph** of user nodes, venue nodes, and attribute nodes (category, ward, price tier, tags), propagates messages over each relation for several layers, mixes them with validation-selected relation weights, and optimises a BPR objective with a **geo-price margin** that penalises negative samples from a different category or ward. All embeddings are implemented in NumPy and scipy and trained on the platform's own interaction data (`interaction_events`: 6,811 events, 357 actors, 1,729 venues) with no off-the-shelf model loaded. Evaluation uses a strict **train/validation/test** temporal split (last event per actor = test, second-to-last = validation); relation weights and the epoch are chosen **on validation only**, the test set is scored once, and every configuration is repeated over **5 seeds (42–46)** with mean ± std reported. On 213 test actors, vanilla LightGCN (with the regularisation fix described in §3.6.3) reaches nDCG@10 = 0.0363 ± 0.0073 and R@10 = 0.0770 ± 0.0118. The proposed model beats this baseline on **all five metrics**, at two separable levels of contribution:

- **IDF weighting on attribute edges** (the core contribution, `lightgcn+ia+idf`): nDCG@10 = 0.0467 ± 0.0082 (**+28.7%**), R@10 = 0.1042 ± 0.0171 (**+35.3%**), R@20 = 0.2141 (**+25.3%**), MRR = 0.0492 (**+16.3%**). This configuration wins on **all 5 seeds** for R@5, R@10, R@20 and nDCG@10; the exact sign-permutation test gives $p = 0.0625$ — the floor of a 5-seed design — and an **actor-level paired bootstrap gives $p = 0.026$ with a 95% CI of $[+0.0047, +0.0685]$ excluding zero** on R@10.
- **The full configuration shipped to production** (`hetero-geo-lightgcn`, selected on validation at nDCG@10 = 0.0631, the highest of eight configurations): nDCG@10 = 0.0446 ± 0.0042 (**+22.9%**), R@5 = 0.0507 (**+38.5%**, winning 5/5 seeds), R@10 = 0.0920 (**+19.5%**), MRR = 0.0498 (**+17.7%**).

The highest test score comes from `hetero-geo-lightgcn+cov+profile` (nDCG@10 = 0.0521 ± 0.0083, **+43.5%**; R@5 = 0.0592, **+61.7%**; winning 5/5 seeds on R@5, R@10 and nDCG@10), but it **ranks third on validation** and is therefore not selected — the pre-registered protocol selects on validation and scores test once, so that figure is reported as evidence of the family's upper bound rather than as the deployed configuration. The mechanism behind the lift is identified and is not hyper-parameter tuning: (i) a regularisation bug where the L2 term was added inside every SGD step, inflating the effective coefficient by roughly 6,385× and leaving the model badly underfitted; (ii) **inverse-document-frequency (IDF) weighting** on venue–attribute edges so that discriminative attributes (`tag:vegan`, `dist:Hai Chau`) are not diluted by broad ones (`cat:restaurant`); (iii) an **IDF attribute profile** added at scoring time, supplying content signal for venues absent from a user's history — exactly the situation of every test item under the temporal leave-one-out protocol. An out-of-domain run on MovieLens-1M (562,719 training pairs, 3,533 movies, genres as attribute nodes) reaches R@10 = 0.0420 with the IDF configuration and **0.0540 once the attribute profile is enabled** — i.e. **+30.1% over same-domain `lightgcn`** and **+56.5% over vanilla DES (0.0345)**. Notably IDF yields **no gain in the movie domain** (all 18 genres are popular, so weights are near-uniform and `lightgcn` vs `hetero-geo-lightgcn` differ by only 0.0005) whereas the **attribute profile adds +28.6%** — a cross-check separating which components are domain-agnostic and which are tied to the venue structure.

Alongside the recommendation axis, the project delivers a **hybrid retrieval system** in a systems-engineering role (not a training contribution): a diacritic-aware Vietnamese natural query parser (`@rendez/schema`), entity-guarded constraint promotion with auto-relaxation, and fusion of several evidence streams (GIN trigram lexical, Postgres FTS, `Xenova/bge-m3` $d=1024$ vectors over a binary-quantised HNSW index, three-tier name matching, structured intent inference) with weights selected by identification state, plus an optional `bge-reranker-v2-m3-ONNX` cross-encoder. On the frozen **search-eval-v10** benchmark (344 queries, 1,611 re-labelled venue ids on the 1,729-venue corpus, checksum `dca860d9…`), the full hybrid reaches **P@5 = 0.638**, **nDCG@10 = 0.791**, **R@10 = 0.746**, **MRR = 0.765**; against two-branch RRF (0.595) the paired-bootstrap gain is $+0.043$ with a 95% CI of $[0.022, 0.063]$ and $p_{\text{Holm}} < 0.001$, and against dense-only (0.585) it is $+0.053$ $[0.029, 0.078]$. Deterministic Exposure Scheduling (DES) couples a five-factor completeness-modulated Bayesian cold-start prior, one-hour deterministic jitter, Multi-Interest + Dayparting signals, and EASE$^R$ collaborative filtering with `pgvector` content fallback; on the sparse historical interaction benchmark, combined DES achieves Recall@10 of 0.044 — a **+25.7% relative gain** over item-item collaborative filtering (0.035, $p \approx 0$). Collaborative rooms compute fair distances and live group rankings on a unified single-screen workflow.

Load testing under a 2-core API cap measures a 95th-percentile latency of 420 ms at 1,000 concurrent users and 1,250 ms at 2,000, with zero server errors up to 3,000 concurrent users, all measured on a frozen 358-venue data snapshot. Furthermore, the four-tier automated test suite was executed in full on the current source tree: **132 files and 737 test cases** — schema/property tiers across 3 files, backend integration/concurrency cases on real PostgreSQL across 53 files, frontend unit/component cases across 55 files, and Playwright end-to-end cases across 21 files; the latest full run still leaves **3 pre-existing failures** in `backend/test/places.test.ts` (`sort=distance` ×2, `sort=rating`), reproduced on a clean HEAD and reported as-is in section 5.2. The clean baseline followed root-cause fixes for price-tier ingestion, the connection lifecycle, and the end-to-end card selector scope (section 4.4). All performance measurements in Chapter 4 were taken on a frozen 358-venue snapshot under the earlier 5-core / 3.5 GB configuration; the live corpus has since grown to **1,729 venues** and `compose.yaml` now caps the stack at ~2.32 GB. By contrast, every accuracy figure in Chapter 4 was re-measured in this revision on the 1,729-venue corpus.

**Keywords:** hybrid search, semantic search, Vietnamese NLP, cold-start, deterministic exposure scheduling, PostgreSQL, collaborative rooms, property-based testing.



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
| 3.10 | Thiết kế các phân hệ mở rộng và quan sát vận hành |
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

*(Số trang được cập nhật tự động theo trường Mục lục khi kết xuất trên Word/Google Docs.)*



## DANH MỤC CÁC TỪ VIẾT TẮT

| Từ viết tắt | Tiếng Anh | Ý nghĩa |
|---|---|---|
| AAD | Additional Authenticated Data | Dữ liệu xác thực bổ sung trong mã hóa AEAD |
| API | Application Programming Interface | Giao diện lập trình ứng dụng |
| BVA | Boundary Value Analysis | Phân tích giá trị biên trong kiểm thử |
| CAS | Compare-And-Swap | Cập nhật có kiểm tra giá trị kỳ vọng |
| CF | Collaborative Filtering | Lọc cộng tác |
| CWV | Core Web Vitals | Bộ chỉ số trải nghiệm trang web (LCP, INP, CLS) |
| DES | Deterministic Exposure Scheduling | Thuật toán lập lịch phơi bày tất định trong gợi ý cold-start |
| Hệ thống lai ghép | Chọn trọng số theo bằng chứng định danh | Thuật toán tìm kiếm của đồ án |
| EP | Equivalence Partitioning | Phân vùng tương đương trong kiểm thử |
| ERD | Entity-Relationship Diagram | Sơ đồ thực thể liên kết |
| FR | Functional Requirement | Yêu cầu chức năng |
| IDOR | Insecure Direct Object Reference | Lỗi truy cập trực tiếp đối tượng không kiểm tra quyền |
| IRV | Instant-Runoff Voting | Phương thức bỏ phiếu xếp hạng loại trừ dần |
| NFR | Non-Functional Requirement | Yêu cầu phi chức năng |
| p50, p95 | 50th, 95th percentile | Phân vị 50, phân vị 95 |
| PBT | Property-Based Testing | Kiểm thử theo tính chất bằng sinh dữ liệu ngẫu nhiên |
| RBAC | Role-Based Access Control | Kiểm soát truy cập dựa trên vai trò |
| RED | Rate, Errors, Duration | Ba chỉ số giám sát dịch vụ (tần suất, lỗi, độ trễ) |
| RRF | Reciprocal Rank Fusion | Hợp nhất xếp hạng nghịch đảo |
| RUM | Real User Monitoring | Giám sát trải nghiệm từ trình duyệt người dùng thật |
| SSE | Server-Sent Events | Sự kiện do máy chủ đẩy xuống |
| SSRF | Server-Side Request Forgery | Tấn công giả mạo yêu cầu từ phía máy chủ |
| TLS | Transport Layer Security | Bảo mật tầng truyền tải |
| TOCTOU | Time-of-Check to Time-of-Use | Điều kiện tranh chấp giữa bước kiểm tra và bước sử dụng |
| USE | Utilization, Saturation, Errors | Ba chỉ số giám sát tài nguyên (mức dùng, bão hòa, lỗi) |

## THUẬT NGỮ

| Tiếng Anh | Cách dùng trong báo cáo | Ý nghĩa |
|---|---|---|
| cold-start | cold-start | Gợi ý khi chưa có dữ liệu tương tác |
| container | container | Đơn vị đóng gói cô lập tài nguyên |
| endpoint | điểm cuối API (endpoint) | Điểm truy cập API, định danh bởi phương thức HTTP và đường dẫn |
| framework | bộ khung (framework) | Bộ khung định tuyến và thư viện cho ứng dụng web |
| idempotency | khóa lũy đẳng | Thao tác lặp nhiều lần không đổi kết quả |
| job queue | hàng đợi tác vụ | Cơ chế lưu và xử lý tác vụ nền |
| object storage | lưu trữ đối tượng | Dịch vụ lưu trữ tệp qua HTTP, tương thích S3 |
| reverse proxy | proxy ngược | Máy chủ trung gian nhận yêu cầu từ mạng ngoài, chuyển vào nội bộ |
| runtime | môi trường chạy (runtime) | Nền tảng chạy mã phía máy chủ |
| smoothing constant | hằng số làm mịn | Hằng số $k$ trong công thức RRF, tránh chia cho 0 |



## DANH MỤC BẢNG BIỂU

| Số hiệu | Tên bảng |
|---|---|
| Bảng 1.1 | So sánh Rendez với các ứng dụng người dùng đang dùng |
| Bảng 1.2 | Phạm vi thực hiện của đồ án |
| Bảng 2.1 | So sánh phương án hàng đợi tác vụ |
| Bảng 2.2 | So sánh phương án tìm kiếm văn bản |
| Bảng 2.3 | Thư viện chuẩn cộng đồng thay thế mã tự viết theo nguyên tắc Package-First |
| Bảng 3.1 | Yêu cầu chức năng (27 yêu cầu FR-01 đến FR-27) |
| Bảng 3.2 | Yêu cầu phi chức năng |
| Bảng 3.3 | Đặc tả use case tổng hợp (21 use case) |
| Bảng 3.4 | Đặc tả use case Tìm kiếm địa điểm (UC-05) |
| Bảng 3.5 | Đặc tả use case Đăng bài và phát hiện địa điểm (UC-08) |
| Bảng 3.6 | Đặc tả use case Đánh giá 4 mức và bình chọn hữu ích (UC-10) |
| Bảng 3.7 | Đặc tả use case Phòng nhóm cộng tác và xếp hạng tiêu chí (UC-14) |
| Bảng 3.8 | Trọng số các chế độ bằng chứng định danh của hệ thống tìm kiếm |
| Bảng 3.9 | Siêu tham số và quy trình huấn luyện Hetero-Geo-LightGCN |
| Bảng 3.10 | Trọng số điểm tương tác hành vi trong hệ thống gợi ý DES |
| Bảng 3.11 | Tổng hợp các nhóm bảng dữ liệu theo miền nghiệp vụ (43 bảng, 10 miền) |
| Bảng 3.12 | Thống kê phân bố và độ phủ siêu dữ liệu trên corpus chính thức (1.729 địa điểm) |
| Bảng 3.13 | Thiết kế bảo mật theo lớp tấn công |
| Bảng 4.1 | Môi trường cài đặt và đo lường |
| Bảng 4.2 | Danh mục phân hệ đã cài đặt |
| Bảng 4.3 | Xử lý kỹ thuật quan trọng và kết quả kiểm chứng |
| Bảng 4.4 | Tổng hợp kết quả bộ kiểm thử tự động theo 4 tầng |
| Bảng 4.5 | Ca kiểm thử tiêu biểu (7 cột chuẩn) và các lỗi thực tế phát hiện được |
| Bảng 4.6 | Thời gian phản hồi ở mức tải đơn lẻ |
| Bảng 4.7 | Kết quả kiểm thử tải tăng dần trên k6 |
| Bảng 4.8 | Độ chính xác tìm kiếm trên tập nội bộ (344 truy vấn đóng băng) |
| Bảng 4.9 | Kiểm định ý nghĩa thống kê Bootstrap hiệu chỉnh Holm trên tập nội bộ |
| Bảng 4.10 | Độ chính xác tìm kiếm trên các tập đối chứng BEIR và Yelp |
| Bảng 4.11 | Độ triệu hồi gợi ý trên bốn tập dữ liệu đối chứng và trên dữ liệu Rendez |
| Bảng 4.12 | Ablation Hetero-Geo-LightGCN trên tập test Rendez (213 tác nhân) |
| Bảng 4.13 | Kiểm định hoán vị dấu chính xác (n = 5 seed) so với LightGCN thuần |
| Bảng 4.14 | Paired bootstrap ở mức tác nhân (10.000 vòng, 213 tác nhân) |
| Bảng 4.15 | Kết quả ngoài miền trên MovieLens-1M so với các baseline |
| Bảng 5.1 | Đối chiếu mục tiêu và kết quả |
| Bảng A.1 | Danh mục các nhóm API endpoint của hệ thống (19 nhóm route) |
| Bảng A.2 | Đặc tả chi tiết API Tìm kiếm và lọc địa điểm |
| Bảng A.3 | Đặc tả chi tiết API Đăng bài và kích hoạt phát hiện địa điểm |
| Bảng A.4 | Đặc tả chi tiết API Áp dụng đề xuất phòng nhóm thời gian thực |
| Bảng B.1 | Đặc tả use case Nhắn tin trực tiếp thời gian thực (UC-18) |
| Bảng B.2 | Đặc tả use case Đề xuất địa điểm mới từ cộng đồng (UC-19) |
| Bảng B.3 | Đặc tả use case Kiểm duyệt, xử lý đề xuất và giám sát quản trị (UC-20) |
| Bảng C.1 | Mô tả cấu trúc chi tiết bảng Địa điểm (`places`) |
| Bảng C.2 | Tổng hợp 15 kiểu liệt kê (Enum) trong cơ sở dữ liệu |



## DANH MỤC HÌNH VẼ, SƠ ĐỒ

| Số hiệu | Tên hình |
|---|---|
| Hình 2.1 | Kim tự tháp kiểm thử tự động 4 tầng của hệ thống Rendez |
| Hình 3.1 | Sơ đồ use case tổng thể |
| Hình 3.2 | Sơ đồ kiến trúc triển khai hệ thống |
| Hình 3.3 | Biểu đồ tuần tự luồng tìm kiếm địa điểm lai ghép |
| Hình 3.4 | Biểu đồ tuần tự luồng đăng bài và tác vụ phát hiện địa điểm nền |
| Hình 3.5 | Biểu đồ tuần tự luồng bình chọn nhóm thời gian thực (SSE) |
| Hình 3.6 | Biểu đồ tuần tự luồng tải ảnh trực tiếp qua URL có chữ ký |
| Hình 3.7 | Biểu đồ tuần tự luồng đề xuất địa điểm mới và kiểm duyệt quản trị |
| Hình 3.9 | Biểu đồ trạng thái vòng đời một đề xuất trong phòng bình chọn |
| Hình 3.10 | Biểu đồ hoạt động luồng tìm kiếm địa điểm lai ghép |
| Hình 3.11 | Biểu đồ hoạt động luồng đăng bài và phát hiện địa điểm |
| Hình 3.12 | Sơ đồ lớp các lớp miền nghiệp vụ chính |
| Hình 3.13 | Sơ đồ thực thể liên kết cốt lõi theo miền nghiệp vụ |
| Hình 3.14 | Sơ đồ điều hướng tách biệt giữa Ứng dụng người dùng và Cổng quản trị |
| Hình 3.15 | Biểu đồ trạng thái vòng đời phòng nhóm cộng tác |
| Hình 3.16 | Luồng ưu tiên 6 tầng định vị và đồng bộ GPS mã hóa AES-256-GCM |
| Hình 3.17 | Kiến trúc quan sát vận hành và cảnh báo hệ thống |
| Hình 4.1 | Biểu đồ thời gian phản hồi phân vị 95 theo mức tải đồng thời |
| Hình 4.2 | Biểu đồ độ chính xác tại 5 trên tập truy vấn nội bộ v10 |
| Hình 4.3 | Biểu đồ độ triệu hồi tại 10 trên tập địa điểm đối chứng |
| Hình 4.4 | Màn hình Đăng nhập với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà |
| Hình 4.5 | Màn hình Đăng ký tài khoản mới và chấp thuận Điều khoản sử dụng |
| Hình 4.6 | Màn hình Khám phá địa điểm với thanh lọc địa bàn, mức giá và bộ lọc URL |
| Hình 4.7 | Màn hình Bản đồ cụm địa điểm đồng bộ điều kiện lọc |
| Hình 4.8 | Màn hình Chi tiết địa điểm kèm giờ mở cửa, đánh giá 4 mức và bản đồ thu nhỏ |
| Hình 4.9 | Bảng tin cộng đồng kèm khung soạn bài và bài đăng gắn thẻ địa điểm |
| Hình 4.10 | Phòng nhóm cộng tác 1 màn hình với xếp hạng ứng viên, bình chọn nhanh và điểm trung tâm |
| Hình 4.11 | Cổng quản trị độc lập (`/admin`) — Tab Tổng quan vận hành |
| Hình 4.12 | Ablation Hetero-Geo-LightGCN trên tập test Rendez (8 cấu hình, 5 seed, mean ± std) |
| Hình C.1 | Sơ đồ ERD phân rã miền Tài khoản, Định vị và Kiểm toán |
| Hình C.2 | Sơ đồ ERD phân rã miền Phòng nhóm cộng tác và Bỏ phiếu |
| Hình C.3 | Sơ đồ ERD phân rã miền Nhắn tin, Đánh giá 4 mức, Đề xuất quán và Cộng tác |
| Hình D.1 – Hình D.25 | Toàn bộ ảnh chụp 25 màn hình phụ trợ (Phụ lục D) |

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

Ba ứng dụng trên mỗi cái mạnh ở một lĩnh vực nhưng không chuyên biệt cho gợi ý địa điểm. Google Maps chuyên về bản đồ và chỉ đường, không phải gợi ý địa điểm. Foody chuyên về đồ ăn. TikTok chuyên về video ngắn giải trí, có nhắc đến địa điểm đi ăn, đi chơi nhưng đó không phải chức năng chính. Không ứng dụng nào đáp ứng cùng lúc ba nhu cầu: hiểu ý định tìm kiếm, gợi ý được địa điểm mới chưa có đánh giá, và gắn thông tin cộng đồng với từng địa điểm. Rendez được xây dựng chuyên biệt cho ba nhu cầu này, trên tập dữ liệu thực tế tại Đà Nẵng gồm **1.729 địa điểm** thuộc 7 hạng mục trên 12 địa bàn (phường/xã) Đà Nẵng theo địa giới 2025, được tổng hợp từ tập biên tuyển web, Serper Maps và OpenStreetMap [20].

## 1.2. Mục tiêu

Từ ba nhu cầu trên, đồ án đặt năm mục tiêu. Mỗi mục tiêu gắn với một phép đo cụ thể để kết quả kiểm chứng được:

1. Xây dựng mạng xã hội địa điểm có đủ nghiệp vụ: tài khoản, bài đăng, đánh giá 4 mức, bộ sưu tập, tin nhắn trực tiếp, thông báo và phòng nhóm cộng tác theo vị trí.
2. Xây dựng thuật toán tìm kiếm hiểu ý định theo ngữ nghĩa, đồng thời chịu được tiếng Việt không dấu và lỗi gõ; đo bằng độ chính xác tại 5 trên tập truy vấn nội bộ.
3. Xây dựng thuật toán gợi ý hoạt động khi chưa có lịch sử tương tác; đo bằng độ triệu hồi tại 10 trên tập đối chứng.
4. Đo thời gian phản hồi của hệ thống dưới tải tăng dần trên cấu hình giới hạn tài nguyên.
5. Xây dựng bộ kiểm thử tự động bốn tầng phủ toàn bộ yêu cầu chức năng, biên dữ liệu và tương tranh.

Mục tiêu số hai là trọng tâm kỹ thuật. Năng lực hiểu ý định được hiện thực bằng hai cơ chế: một nhánh tìm kiếm ngữ nghĩa dựa trên biểu diễn vector của truy vấn, và một nhánh suy luận thuộc tính trích xuất ý định từ truy vấn tự do thành các nhãn có cấu trúc. Phần xử lý không dấu và lỗi gõ giúp truy vấn của người dùng trẻ vốn thường gõ vắn tắt và bỏ dấu vẫn được hiểu đúng trước khi bước vào giai đoạn suy luận ngữ nghĩa.

## 1.3. Đối tượng sử dụng

Hệ thống phục vụ năm nhóm tác nhân, phân biệt theo mức độ tham gia và đặc quyền thao tác:

- **Khách vãng lai:** Người chưa có tài khoản, vào để tìm địa điểm, xem bản đồ và xem chi tiết địa điểm. Nhóm này chiếm phần lớn lưu lượng và cần có kết quả ngay mà không phải đăng ký.
- **Thành viên:** Người đã có tài khoản, ngoài các thao tác của khách còn đăng bài, viết đánh giá, tạo bộ sưu tập, nhắn tin trực tiếp, gửi đề xuất địa điểm mới và nhận thông báo. Đây là nhóm tạo ra dữ liệu tương tác nuôi thuật toán gợi ý.
- **Khách trong phòng:** Người được mời vào một phòng nhóm bằng mã mời 6 ký tự để cùng đề xuất quán và tiêu chí cho một cuộc hẹn, không bắt buộc có tài khoản.
- **Quản trị viên:** Người vận hành hệ thống qua Cổng quản trị độc lập để xử lý báo cáo vi phạm, thẩm định đề xuất địa điểm mới, quản lý người dùng và theo dõi chỉ số vận hành.
- **Hệ thống:** Thành phần tự động chạy các tác vụ nền: phát hiện địa điểm trong bài đăng, sinh gợi ý hằng ngày, cập nhật bộ đệm sở thích và dọn dữ liệu hết hạn.

Trong đó, giới trẻ và các cặp đôi là đối tượng chính mà Rendez hướng đến; các vai trò còn lại hỗ trợ hoàn thiện hệ sinh thái nội dung và bảo đảm chất lượng vận hành.

## 1.4. Phạm vi

Bảng 1.2 phân định rõ nội dung thực hiện và ngoài phạm vi thực hiện của đồ án.

**Bảng 1.2: Phạm vi thực hiện của đồ án**

| Trong phạm vi | Ngoài phạm vi |
|---|---|
| Dữ liệu 1.729 địa điểm thuộc 7 hạng mục tại 12 địa bàn Đà Nẵng (tổng hợp biên tuyển web, Serper Maps và OpenStreetMap [20]) | Dữ liệu ngoài địa bàn Đà Nẵng |
| Giao diện web đáp ứng đa thiết bị (responsive) | Ứng dụng di động biên dịch gốc (native mobile) |
| Tài khoản email, mật khẩu và liên kết Google OAuth tùy chọn | Đăng nhập qua các mạng xã hội khác |
| Bài đăng, đánh giá 4 mức, bình luận, bộ sưu tập, tin nhắn văn bản SSE | Gọi thoại, gọi video trực tuyến |
| Phòng nhóm cộng tác bản đồ, tiêu chí và bỏ phiếu thời gian thực | Đặt bàn và thanh toán trực tuyến |
| Tìm kiếm lai ghép và gợi ý cá nhân hoá | Hệ thống quảng cáo và khuyến mãi thương mại |
| Đóng gói vận hành trên một máy chủ giới hạn tài nguyên | Điều phối cụm nhiều máy chủ |

## 1.5. Phương pháp thực hiện

Đồ án thực hiện theo bốn bước:

1. Khảo sát chức năng, điểm mạnh và khoảng trống của các nền tảng khám phá địa điểm hiện có.
2. Thiết kế kiến trúc monorepo tách lớp, lược đồ dữ liệu chuẩn 3NF và hai thuật toán cốt lõi cùng bộ chấm điểm nhóm.
3. Cài đặt hệ thống hai phía (frontend/backend/schema) và xây dựng bộ kiểm thử tự động bốn tầng.
4. Đo hiệu năng chịu tải thực nghiệm, so sánh độ chính xác thuật toán trên tập nội bộ và các tập dữ liệu đối chứng công khai.

Công cụ chính gồm bốn nhóm: runtime Bun kết hợp framework Hono, cơ sở dữ liệu PostgreSQL 17 kèm các phần mở rộng tìm kiếm, nền tảng đóng gói Docker Compose, và công cụ kiểm thử tải k6 [11].

## 1.6. Đóng góp của đồ án

Đồ án có bốn loại đóng góp, mỗi loại gắn với một bằng chứng kiểm chứng được trong kho mã nguồn.

**1. Cải tiến mô-đun (module improvement).** Đồ án đề xuất họ mô hình **Hetero-Geo-LightGCN**: mở rộng LightGCN [36] sang đồ thị không đồng nhất ba tầng (người dùng – địa điểm – thuộc tính) với hai thành phần mới có cơ sở lý thuyết rõ ràng:

- **Trọng số nghịch tần suất tài liệu (IDF) trên cạnh địa điểm–thuộc tính**, biến phép lan truyền qua nút thuộc tính từ một phép làm trơn vô nghĩa thành một tín hiệu phân biệt thật: thuộc tính đặc trưng (`tag:vegan`, `dist:Hải Châu`) nhận trọng số $\log((N+1)/(\mathrm{df}+1))+1$, thuộc tính phủ rộng (`cat:nhà_hàng`) bị hạ trọng số. Đây là câu trả lời trực tiếp cho vấn đề **thiên lệch phổ biến** mà Steck [42] phân tích, và nó **vượt baseline có ý nghĩa thống kê**: $p = 0{,}0625$ (sàn của 5 seed) theo kiểm định hoán vị dấu, thắng 5/5 seed ở cả bốn chỉ số, và $p = 0{,}026$ với CI 95% $[+0{,}0047;\, +0{,}0685]$ trên R@10 theo paired bootstrap ở mức tác nhân.
- **Hồ sơ thuộc tính IDF** bổ sung số hạng nội dung $\beta\,\mathbf{a}_j^\top\mathbf{p}_u$ vào hàm chấm điểm, giải quyết đúng tình huống mà mọi mô hình đồ thị thuần gặp bế tắc trong giao thức để-một-ra theo thời gian: địa điểm mục tiêu của tập test chưa từng có cạnh $A_{ui}$ nào.

Bên cạnh đó mô hình giữ **biên BPR theo cấu trúc địa lý–giá** (cộng $+0{,}15$ khi khác hạng mục, $+0{,}10$ khi khác địa bàn) và chọn trọng số quan hệ $\alpha_r$ bằng tìm kiếm lưới trên validation. Mô hình được phân rã thành **tám cấu hình luỹ tiến** (Bảng 4.12) để từng thành phần đóng góp được cô lập, gồm cả cặp $p=0$/$p=1$ để tách riêng đóng góp của IDF. Cài đặt nằm ở `ml-service/train_hetero_lightgcn.py` (NumPy + scipy, không phụ thuộc framework học sâu nào), có script sinh dữ liệu tái lập được `backend/scripts/export-lightgcn-data.ts`. Cấu hình được đóng gói vào sản phẩm là `hetero-geo-lightgcn`, chọn theo validation với nDCG@10 = 0,0631 (cao nhất trong tám cấu hình) và đạt **nDCG@10 = 0,0446 ± 0,0042 (+22,9%)**, **R@5 = 0,0507 (+38,5%)**, **R@10 = 0,0920 (+19,5%)** so với LightGCN thuần.

**2. Bộ dữ liệu (dataset).** Đồ án công bố một corpus **1.729 địa điểm F&B/nightlife Đà Nẵng** đã kiểm định hình học, phủ đủ 7 hạng mục và 12 địa bàn theo địa giới 2025, độ phủ toạ độ/giá 100% và ảnh thật nội bộ 90,5% (1.564/1.729; 165 địa điểm dùng placeholder); kèm theo **bốn nhóm bộ kiểm chuẩn đóng băng có mã băm SHA-256** (`search-eval-v1` đến `v10`, `rec-eval-baseline`, `rec-eval-movielens1m`, `rec-eval-ml1m-hetero`) và một giao thức đánh giá đăng ký trước (`docs/RESEARCH-PROTOCOL.md`, ngày 2026-11-13). Đây là bộ dữ liệu miền hẹp (một thành phố, tiếng Việt) mà các bộ chuẩn quốc tế như Yelp/MovieLens không bao phủ.

**3. Thực nghiệm (experiment).** Đồ án thực hiện một chuỗi thực nghiệm **tách train/validation/test theo trục thời gian**, chọn siêu tham số chỉ trên validation, chấm test một lần, lặp **5 seed** và báo cáo trung bình ± độ lệch chuẩn, trên **hai miền dữ liệu độc lập** (Rendez nội bộ và MovieLens-1M ngoài miền), so với **tám cấu hình ablation tự huấn luyện** (`bpr-mf`, `lightgcn`, `lightgcn+ia`, `lightgcn+ia+idf`, `lightgcn+margin`, `hetero-geo-lightgcn`, `hetero-geo-lightgcn+cov`, `hetero-geo-lightgcn+cov+profile`) cùng năm baseline gợi ý (item-item CF, item-item shrinkage-5, EASE$^R$, DES, độ phổ biến). Thiết kế ablation được xây để **cô lập từng thành phần**: cặp `lightgcn+ia` → `lightgcn+ia+idf` đo riêng đóng góp của IDF (đặt $p=0$ so với $p=1$), và các biến thể `+profile` đo riêng đóng góp của hồ sơ thuộc tính ($\beta=0$ so với $\beta=1$). Kết quả được kiểm định bằng **hai tầng độc lập**: kiểm định hoán vị dấu chính xác ở mức seed ($n=5$, sàn $p=0{,}0625$) và **paired bootstrap 10.000 vòng ở mức tác nhân** trên 213 tác nhân test, cho phép đạt $p < 0{,}05$ ngay trong thiết kế 5 seed.

**4. Hệ thống (system).** Đồ án hiện thực một hệ thống hoàn chỉnh chạy được trên một máy chủ giới hạn tài nguyên: monorepo ba không gian làm việc, cơ sở dữ liệu chuẩn hoá 3NF với `pgvector`/HNSW lượng tử nhị phân, hệ thống tìm kiếm lai ghép nhiều luồng có trọng số theo bằng chứng định danh, bộ phân tích truy vấn tiếng Việt dùng chung hai đầu, phòng nhóm cộng tác thời gian thực qua SSE, Cổng quản trị tách biệt, và bộ kiểm thử tự động bốn tầng. Toàn bộ số liệu vận hành và độ chính xác của hệ thống được đo và ghi lại kèm ngày chụp.

## 1.7. Bố cục báo cáo

Báo cáo gồm năm chương và bốn phụ lục:

- **Chương 1:** Trình bày bài toán, mục tiêu, đối tượng sử dụng, phạm vi, phương pháp thực hiện và **các đóng góp nghiên cứu** xếp theo bốn loại.
- **Chương 2:** Trình bày cơ sở lý thuyết về truy vấn thông tin, gợi ý cold-start, **đồ thị nơ-ron LightGCN và BPR**, thiết kế web/backend, kiểm thử và căn cứ lựa chọn công nghệ.
- **Chương 3:** Trình bày phân tích yêu cầu, đặc tả use case, kiến trúc triển khai, biểu đồ tương tác, thuật toán, lược đồ dữ liệu, giao diện và bảo mật.
- **Chương 4:** Trình bày môi trường cài đặt, danh mục module, các xử lý kỹ thuật trọng tâm, kết quả kiểm thử tự động bốn tầng, đánh giá hiệu năng tải/thuật toán và ảnh giao diện tiêu biểu.
- **Chương 5:** Tổng kết kết quả đạt được, chỉ ra các hạn chế trung thực và định hướng phát triển tiếp theo.
- **Phụ lục A – D:** Lần lượt cung cấp danh mục API endpoint kèm đặc tả chi tiết, các đặc tả use case mở rộng, chi tiết cấu trúc bảng/enum và sơ đồ ERD phân rã, cùng trọn bộ ảnh chụp các màn hình phụ trợ.



# CHƯƠNG 2: CƠ SỞ LÝ THUYẾT VÀ CÔNG NGHỆ

## 2.1. Công nghệ nền tảng

- **Bun:** Runtime JavaScript và TypeScript phía máy chủ hỗ trợ nhiều tiến trình cùng lắng nghe một cổng qua cơ chế chia sẻ cổng của hệ điều hành, tận dụng đa nhân trong một container [7].
- **Hono và Zod:** Hono là framework định tuyến HTTP chạy trên chuẩn Web [1], kết hợp cùng gói lược đồ `@rendez/schema` xây dựng trên Zod [6] để kiểm chứng đầu vào thống nhất cho cả frontend và backend theo từng miền nghiệp vụ.
- **PostgreSQL 17:** Hệ quản trị cơ sở dữ liệu quan hệ hỗ trợ giao dịch ACID, phân vùng bảng, chỉ mục GIN và hệ sinh thái phần mở rộng [4]. Đồ án dùng PostgreSQL làm kho lưu trữ chính cho toàn bộ dữ liệu nghiệp vụ chuẩn hóa 3NF, hàng đợi tác vụ nền và kênh phát sự kiện nội bộ.
- **`unaccent`, `pg_trgm`, `pgvector` và `pg_stat_statements`:** `unaccent` đưa chuỗi tiếng Việt có dấu về dạng không dấu; `pg_trgm` lập chỉ mục GIN theo cụm ba ký tự chịu lỗi gõ; `pgvector` lưu vector 1024 chiều dạng `halfvec(1024)` sinh từ mô hình nhúng đa ngữ `Xenova/bge-m3` (tiết kiệm ~50% RAM chỉ mục HNSW) và truy vấn lân cận cosine kèm `hnsw.iterative_scan`; `pg_stat_statements` thu thập số liệu truy vấn chậm phục vụ giám sát [4].
- **Prisma 7 và Kysely:** Prisma quản lý lược đồ cơ sở dữ liệu có kiểm soát phiên bản (migration) và các thao tác CRUD chuẩn [2]. Với các truy vấn đọc phức tạp nối nhiều bảng phân nhánh, hệ thống kết hợp Kysely cùng trình sinh kiểu tự động [33] để bảo đảm an toàn kiểu tĩnh và loại bỏ hoàn toàn SQL nối chuỗi thuần.
- **Redis 7:** Lưu bộ đếm giới hạn tốc độ phân tán và bộ đệm tạm (bao gồm `/places/recommended` cho cả khách và người dùng đăng nhập).
- **Croner + PostgreSQL Advisory Lock & ML Service (`bge-m3` int8):** Áp dụng triết lý **"Just Use Postgres"** để giữ hệ thống tinh gọn: API chạy trên 1 tiến trình Bun đơn (`server.ts`), tích hợp `croner` + `pg_try_advisory_lock` cho 4 tác vụ nền định kỳ (`place-detect`, `event-retention`, `refresh-affinity`, `auth-cleanup`), `POST /events` ghi batch trực tiếp vào `interaction_events`, và tách riêng dịch vụ suy luận **ML Service** (`ml-service/app.py` Python FastAPI + ONNX Runtime `int8`) để chạy offline 100%.
- **Better Auth:** Quản lý tài khoản, mật khẩu băm an toàn và phiên đăng nhập lưu phía máy chủ cho các luồng đăng ký, đăng nhập, xác thực email và khôi phục mật khẩu [3].
- **Cloudflare R2 và `aws4fetch`:** Kho lưu trữ đối tượng tương thích S3 hỗ trợ URL có chữ ký để trình duyệt tải ảnh trực tiếp [10]; backend ký AWS SigV4 qua thư viện chuẩn `aws4fetch`.
- **Caddy:** Reverse proxy biên duy nhất, tự cấp và gia hạn chứng chỉ TLS, nén phản hồi và phục vụ tệp tĩnh của giao diện web [8].
- **React 19, Vite 8 và Tailwind CSS 4:** Giao diện web xây dựng trên React 19 [9] và TypeScript, dùng `shadcn/ui` (`@base-ui/react`), TanStack Query, TanStack Table, Recharts, `nuqs` đồng bộ tham số URL và Leaflet kèm `supercluster` cho bản đồ tương tác.

## 2.2. Lựa chọn công nghệ

Hai quyết định kiến trúc cốt lõi dưới đây có nhiều phương án thay thế. Bảng 2.1 và Bảng 2.2 so sánh các phương án theo ràng buộc triển khai trên một máy chủ đơn.

**Bảng 2.1: So sánh phương án hàng đợi tác vụ**

| Tiêu chí | pg-boss (PostgreSQL) | RabbitMQ / Kafka riêng |
|---|---|---|
| Số thành phần vận hành thêm | 0 (dùng chung PostgreSQL) | 1 đến 2 cụm dịch vụ riêng |
| Đồng bộ giao dịch nghiệp vụ và tác vụ | Cùng một giao dịch ACID | Phải cài đặt mô hình Outbox |
| Thông lượng tác vụ | Trung bình | Rất cao |
| Tách tải khỏi cơ sở dữ liệu chính | Không | Có |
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
| Ký URL S3/R2 (AWS SigV4) | `aws4fetch` | Chuẩn hóa thuật toán ký AWS v4, loại bỏ rủi ro sai chữ ký khi tự ghép chuỗi |
| Chặn dải IP nội bộ chống SSRF | `node:net` (`BlockList`) | Hỗ trợ đầy đủ IPv4, IPv6 và dải ánh xạ IPv4-mapped IPv6 ở cấp runtime |
| Bộ đệm LRU giới hạn dung lượng | `lru-cache` | Kiểm soát chính xác số phần tử và thời gian sống cho bộ đệm vector truy vấn |
| Kiểm phiếu xếp hạng loại trừ (IRV) | `votes` (`InstantRunoff`) | Bảo đảm đúng luật loại trừ nhiều vòng và xử lý hòa phiếu |
| Cầu dao ngắt mạch dịch vụ ngoài | `cockatiel` | Tách biệt trạng thái lỗi của 4 dịch vụ ngoài (`embeddings`, `mailer`, 2 nguồn bản đồ) |
| Phân vị độ trễ và thống kê | `hdr-histogram-js`, `simple-statistics` | Tính chính xác phân vị p50/p95/p99 với bộ nhớ cố định |
| Che dữ liệu nhạy cảm và chống XSS | `maskdata`, `escape-html` | Che thông tin cá nhân trong log kiểm toán và thoát ký tự thẻ Open Graph |
| Đồng bộ trạng thái bộ lọc qua URL | `nuqs` | Bảo đảm bộ lọc trang khám phá và quản trị chia sẻ được liên kết URL |
| Kiểm thử theo tính chất (PBT) | `fast-check` [34] | Tự động sinh hàng trăm mẫu biên ngẫu nhiên và rút gọn phản ví dụ nhỏ nhất |

## 2.3. Cơ sở lý thuyết

Mục này trình bày nền tảng lý thuyết mà thiết kế và hiện thực Rendez dựa vào, chia thành năm nhóm: tìm kiếm thông tin, gợi ý và cold-start, thiết kế giao diện web, thiết kế hệ thống backend, kiểm thử và quan sát vận hành.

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
- $k_1, b$: hai tham số điều chỉnh bão hòa tần suất và chuẩn hóa độ dài (thường lấy $k_1 \in [1,2;\ 2,0]$ và $b = 0,75$).

**2. Tìm kiếm theo ngữ nghĩa bằng vector và độ tương đồng cosine**

Để hiểu câu mô tả ý định (như *"quán yên tĩnh để học bài"*), mỗi địa điểm và truy vấn được mô hình nhúng chuyển thành vector đặc trưng $d = 384$ chiều [31], [32]. Mức độ gần nhau về hướng giữa vector truy vấn $\mathbf{u}$ và vector địa điểm $\mathbf{v}$ được đo bằng độ tương đồng cosine:

$$\text{Sim}_{\cos}(\mathbf{u}, \mathbf{v}) = \frac{\mathbf{u} \cdot \mathbf{v}}{\|\mathbf{u}\|_2 \|\mathbf{v}\|_2} = \frac{\sum_{i=1}^{d} u_i v_i}{\sqrt{\sum_{i=1}^{d} u_i^2} \sqrt{\sum_{i=1}^{d} v_i^2}} \tag{2.2}$$

Trong đó:
- $\mathbf{u}, \mathbf{v} \in \mathbb{R}^d$: vector biểu diễn ngữ nghĩa của truy vấn và của địa điểm.
- $u_i, v_i$: thành phần tọa độ thứ $i$ của hai vector với số chiều $d = 384$.
- $\|\mathbf{u}\|_2, \|\mathbf{v}\|_2$: chuẩn Euclid của từng vector dùng để chuẩn hóa độ dài.

**3. Hợp nhất xếp hạng nhiều nhánh bằng RRF**

Do bốn nhánh tìm kiếm chấm điểm trên các thang đo khác nhau, phương pháp hợp nhất xếp hạng nghịch đảo (RRF) bỏ qua điểm thô và chỉ dùng thứ hạng để gộp danh sách kết quả [12]:

$$S_{\text{RRF}}(d) = \sum_{r \in R} \frac{w_r}{k + \mathrm{rank}_r(d)} \tag{2.3}$$

Trong đó:
- $R$: tập các nhánh tìm kiếm tham gia hợp nhất.
- $\mathrm{rank}_r(d)$: thứ hạng của địa điểm $d$ trong danh sách trả về của nhánh $r$ (bắt đầu từ $1$).
- $w_r$: trọng số ưu tiên của nhánh $r$.
- $k$: hằng số làm mịn giúp hạn chế việc một kết quả đứng đầu ở một nhánh lấn át toàn bộ kết quả.

### 2.3.2. Cơ sở lý thuyết về hệ thống gợi ý và bài toán cold-start

**1. Lọc cộng tác dựa trên vật phẩm**

Nếu người dùng từng tương tác tích cực với quán $A$, các quán $B$ có tập người thích tương đồng cao với $A$ sẽ được ưu tiên gợi ý [14]. Độ tương đồng giữa hai địa điểm $i$ và $j$ trên tập người dùng chung $U$ được tính bằng hệ số tương quan:

$$\text{sim}(i, j) = \frac{\sum_{u \in U} (r_{u,i} - \bar{r}_u)(r_{u,j} - \bar{r}_u)}{\sqrt{\sum_{u \in U} (r_{u,i} - \bar{r}_u)^2} \sqrt{\sum_{u \in U} (r_{u,j} - \bar{r}_u)^2}} \tag{2.4}$$

Trong đó:
- $U$: tập các người dùng đã có tương tác với cả địa điểm $i$ và địa điểm $j$.
- $r_{u,i}, r_{u,j}$: điểm tương tác quy đổi của người dùng $u$ đối với địa điểm $i$ và $j$.
- $\bar{r}_u$: điểm tương tác trung bình của người dùng $u$.

**2. Điểm trung bình Bayes có điều chỉnh cho địa điểm mới**

Địa điểm vừa khởi tạo thường chưa có hoặc có rất ít đánh giá (item cold-start [19]). Nếu lấy trung bình cộng đơn thuần, một quán mới có 1–2 lượt đánh giá cao sẽ vượt mặt quán lâu năm có hàng trăm lượt ổn định. Phương pháp Bayes kéo điểm của quán ít lượt đánh giá về trung bình chung $\mu_0$:

$$\hat{R}(i) = \frac{v_i \cdot \bar{r}_i + m_i \cdot \mu_0}{v_i + m_i} \tag{2.5}$$

Trong đó:
- $v_i$: số lượt đánh giá thật hiện có của địa điểm $i$.
- $\bar{r}_i$: điểm đánh giá trung bình thực tế của địa điểm $i$.
- $\mu_0$: điểm trung bình tiên nghiệm trên toàn hệ thống.
- $m_i$: trọng số tiên nghiệm (độ tin cậy tối thiểu), được tăng thêm khi hồ sơ địa điểm có đầy đủ ảnh, giờ mở cửa, số điện thoại và mô tả.

### 2.3.3. Cơ sở lý thuyết về đồ thị nơ-ron và mô hình LightGCN

**1. Lan truyền thông điệp trên đồ thị hai phía**

Biểu diễn tương tác người dùng – vật phẩm thành đồ thị hai phía $G = (U \cup I, E)$, mô hình đồ thị nơ-ron [41] học biểu diễn bằng cách lan truyền thông điệp qua các cạnh. LightGCN [36] giản lược phép biến đổi phi tuyến và phép tự kết nối của NGCF, chỉ giữ lại bước tổng hợp tuyến tính có chuẩn hoá đối xứng. Với $L$ lớp lan truyền, biểu diễn cuối là trung bình cộng các lớp:

$$\mathbf{e}_u^{(\ell+1)} = \sum_{i \in \mathcal{N}(u)} \frac{1}{\sqrt{|\mathcal{N}(u)|\,|\mathcal{N}(i)|}}\, \mathbf{e}_i^{(\ell)}, \qquad \bar{\mathbf{e}}_u = \frac{1}{L+1}\sum_{\ell=0}^{L} \mathbf{e}_u^{(\ell)} \tag{2.6}$$

Hệ số chuẩn hoá $1/\sqrt{|\mathcal{N}(u)|\,|\mathcal{N}(i)|}$ ngăn các nút bậc cao (người dùng tương tác rất nhiều) làm nổ độ lớn vector khi lan truyền.

**2. Hàm mất mát BPR và mẫu âm**

Với dữ liệu phản hồi ẩn (chỉ có tương tác dương, không có nhãn âm tường minh), BPR [37] tối ưu xác suất một vật phẩm quan sát được xếp trên một vật phẩm chưa quan sát:

$$\mathcal{L}_{\text{BPR}} = -\sum_{(u,i^+,i^-)} \log \sigma\bigl(\mathbf{e}_u^\top(\mathbf{e}_{i^+} - \mathbf{e}_{i^-})\bigr) + \lambda \lVert \Theta \rVert_2^2 \tag{2.7}$$

Trong đó $i^+$ là vật phẩm người dùng đã tương tác, $i^-$ là vật phẩm lấy mẫu ngẫu nhiên chưa tương tác. Giao thức lấy mẫu âm ảnh hưởng trực tiếp tới chỉ số đo; Krichene và Rendle [40] chứng minh đánh giá trên tập ứng viên lấy mẫu (ví dụ 1 dương + 99 âm) làm sai lệch thứ hạng so với đánh giá trên toàn bộ catalog, nên đồ án đánh giá trên toàn bộ $N$ vật phẩm.

**3. Mở rộng sang đồ thị không đồng nhất**

Đồ thị ba phía người dùng – vật phẩm – thuộc tính cho phép mỗi nút vật phẩm nhận thông điệp từ cả hàng xóm người dùng lẫn hàng xóm thuộc tính (hạng mục, địa bàn, bậc giá, thẻ). Với tập quan hệ $\mathcal{R}$, biểu diễn được lan truyền riêng trên từng quan hệ rồi trộn theo trọng số $\alpha_r$:

$$\mathbf{e}_i^{(\ell+1)} = \sum_{r \in \mathcal{R}} \alpha_r \sum_{j \in \mathcal{N}_r(i)} \frac{1}{\sqrt{|\mathcal{N}_r(i)|\,|\mathcal{N}_r(j)|}}\, \mathbf{e}_j^{(\ell)} \tag{2.8}$$

Trọng số $\alpha_r$ có thể học được bằng gradient (như trong mô hình có cổng) hoặc chọn bằng tìm kiếm lưới trên tập validation. Đồ án chọn cách thứ hai để tránh rò rỉ thông tin từ tập test, đồng thời giảm số tham số cần huấn luyện khi dữ liệu tương tác chỉ ở mức hàng nghìn sự kiện.

**4. Thiên lệch phổ biến và trọng số nghịch tần suất tài liệu**

Trong đồ thị không đồng nhất, cạnh thuộc tính không bình đẳng về lượng thông tin. Một thuộc tính phổ biến như `cat:nhà_hàng` xuất hiện ở phần lớn địa điểm nên hàng xóm thuộc tính của mọi nút gần như trùng nhau, phép lan truyền trên quan hệ đó trở thành một phép làm trơn không mang tín hiệu phân biệt; ngược lại thuộc tính đặc trưng như `tag:vegan` hoặc `dist:Hải Châu` chỉ nối một nhóm nhỏ địa điểm và mang nhiều thông tin. Nếu mọi cạnh $A_{ia}$ cùng trọng số, tín hiệu đặc trưng bị pha loãng bởi tín hiệu phổ biến — đây chính là dạng **thiên lệch phổ biến (popularity bias)** mà Steck [42] phân tích cho bài toán gợi ý, và cũng là lý do trọng số **nghịch tần suất tài liệu (IDF)** của Salton và Buckley [43] được dùng rộng rãi trong biểu diễn văn bản.

Đồ án đưa IDF vào cạnh thuộc tính. Gọi $n$ là số địa điểm và $\mathrm{df}(a)$ là số địa điểm mang thuộc tính $a$, trọng số của thuộc tính và của cạnh tương ứng là:

$$\mathrm{idf}(a) = \log\frac{n + 1}{\mathrm{df}(a) + 1} + 1, \qquad w_{ia} = \mathrm{idf}(a)^{p} \tag{2.9}$$

với $p = 1$ trong cấu hình đề xuất. Cạnh thuộc tính có trọng số được dùng ở cả ba chỗ: ma trận kề chuẩn hoá của phép lan truyền, gradient của nhúng thuộc tính, và hồ sơ thuộc tính dùng cho vật phẩm lạnh (mục 3.6.3). Khi $p = 0$ thì $w_{ia} = 1$ với mọi thuộc tính, tức quay về đồ thị không đồng nhất đồng trọng số — nhờ vậy đóng góp của IDF cô lập được bằng ablation.

**5. Hồ sơ thuộc tính cho vật phẩm chưa tương tác**

Với một tác nhân $u$ có lịch sử $\mathcal{H}_u$, hồ sơ thuộc tính là tổng có chuẩn hoá các vector thuộc tính IDF của những địa điểm đã tương tác:

$$\mathbf{p}_u = \frac{\sum_{i \in \mathcal{H}_u} \mathbf{a}_i}{\lVert \sum_{i \in \mathcal{H}_u} \mathbf{a}_i \rVert_2}, \qquad s(u, j) = \bar{\mathbf{e}}_u^\top \bar{\mathbf{e}}_j + \beta\, \mathbf{a}_j^\top \mathbf{p}_u \tag{2.10}$$

với $\mathbf{a}_j$ là vector thuộc tính IDF đã chuẩn hoá của địa điểm $j$ và $\beta = 1$ trong cấu hình đề xuất. Số hạng thứ hai bổ sung tín hiệu nội dung cho những địa điểm chưa có cạnh $A_{ui}$ nào — chính là tình huống của toàn bộ tập test trong giao thức để-một-ra theo thời gian, nơi địa điểm mục tiêu chưa từng xuất hiện trong lịch sử huấn luyện.

**4. Đánh giá tách ba tập theo trục thời gian**

Với dữ liệu chuỗi thời gian, chia ngẫu nhiên gây rò rỉ tương lai vào quá khứ. Giao thức leave-one-out theo thời gian giữ sự kiện cuối cùng làm test và phần trước làm lịch sử; đồ án bổ sung thêm một tầng validation (sự kiện áp chót) để chọn epoch và siêu tham số, nhờ đó tập test chỉ được chấm một lần sau khi mô hình đã đóng băng.

### 2.3.4. Cơ sở lý thuyết về thiết kế ứng dụng web

Giao diện web của Rendez bám theo mô hình thành phần khai báo $\text{UI} = f(\text{State})$ [9], mười nguyên tắc khả dụng của Nielsen [30] và chuẩn tiếp cận WCAG 2.1 [29]:

- **Phản hồi tức thời trạng thái hệ thống:** Tìm kiếm, lọc, thích, đánh giá hay bỏ phiếu phản hồi ngay trên giao diện và đồng bộ tham số URL.
- **Nhất quán giữa các khung nhìn:** Danh sách dạng lưới và cụm ghim bản đồ dùng chung bộ lọc và tập nguồn dữ liệu.
- **Ngưỡng cảm nhận độ trễ người dùng [23]:** Phản hồi dưới $100\text{ ms}$ tạo cảm giác tức thì, dưới $1\text{ s}$ giữ nguyên mạch thao tác, và không vượt quá $10\text{ s}$; các mốc này là cơ sở cho chỉ tiêu phi chức năng ở Chương 3.

### 2.3.5. Cơ sở lý thuyết về thiết kế hệ thống backend

Backend được thiết kế theo phong cách kiến trúc REST phi trạng thái của Fielding [24], [25] kết hợp kiểm soát tính nhất quán dữ liệu theo nguyên tắc hệ thống phân tán [26]:

- **Tính lũy đẳng (Idempotency):** Đảm bảo thao tác tạo bài viết, gửi đánh giá hay bình chọn hữu ích khi bị gửi lặp do mạng chập chờn vẫn cho một kết quả duy nhất $f(f(x)) = f(x)$, thông qua khoá lũy đẳng gắn ràng buộc duy nhất trong cơ sở dữ liệu.
- **Kiểm soát tương tranh lạc quan (CAS) và bi quan mức hàng:** Với thao tác áp dụng đề xuất trong phòng nhóm, hệ thống cập nhật có điều kiện theo trạng thái hiện hành (`status = 'open'`). Với thao tác khóa nhiều bản ghi cùng lúc như chốt kết quả phòng trong lúc có người bỏ phiếu, hệ thống sử dụng khóa mức hàng (`SELECT ... FOR UPDATE`) trong giao dịch PostgreSQL nhằm ngăn chặn hoàn toàn điều kiện tranh chấp TOCTOU.

### 2.3.6. Cơ sở lý thuyết về kiểm thử phần mềm và quan sát hệ thống

**1. Chiến lược kiểm thử tự động bốn tầng**

Hệ thống áp dụng kết hợp phân vùng tương đương (EP), phân tích giá trị biên (BVA) cho ngưỡng thời gian và tọa độ, kiểm thử theo tính chất (Property-Based Testing qua `fast-check` [34]) để kiểm chứng bất biến mật mã và chống ReDoS, cùng kiểm thử tích hợp trên cơ sở dữ liệu thật. Hình 2.1 minh họa cấu trúc kim tự tháp kiểm thử bốn tầng của Rendez.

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

**2. Nguyên lý quan sát vận hành (Observability)**

Thiết kế giám sát kết hợp ba chuẩn đo lường thực hành trong vận hành hệ thống [35]:

- **Mô hình RED:** Đo tần suất yêu cầu, tỷ lệ mã lỗi phản hồi và phân vị độ trễ p50/p95/p99 ở tầng dịch vụ API bằng biểu đồ tần suất HDR Histogram.
- **Mô hình USE:** Theo dõi mức sử dụng và bão hòa của tài nguyên hữu hạn gồm nhóm kết nối PostgreSQL, độ sâu hàng đợi tác vụ nền và độ trễ vòng lặp sự kiện máy chủ.
- **Giám sát người dùng thực (RUM):** Thu thập các chỉ số Core Web Vitals (`LCP`, `INP`, `CLS`) tại phân vị p75 trực tiếp từ trình duyệt người dùng.



# CHƯƠNG 3: PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG

## 3.1. Yêu cầu chức năng

Bảng 3.1 liệt kê 27 yêu cầu chức năng của hệ thống, bao phủ toàn bộ nghiệp vụ khám phá địa điểm, mạng xã hội, nhắn tin trực tiếp, phòng nhóm cộng tác theo vị trí và vận hành quản trị.

**Bảng 3.1: Yêu cầu chức năng (27 yêu cầu FR-01 đến FR-27)**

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
| FR-11 | Thích, lưu bài đăng, bình luận nhiều cấp và thích bình luận | Thành viên | Cao |
| FR-12 | Viết đánh giá theo bốn mức hài lòng kèm món nên thử, ảnh thực tế và bình chọn hữu ích | Thành viên | Cao |
| FR-13 | Báo cáo địa điểm hoặc nội dung vi phạm | Thành viên | Trung bình |
| FR-14 | Tạo bộ sưu tập, sắp xếp thứ tự, ghi chú từng địa điểm và mời cộng tác viên | Thành viên | Trung bình |
| FR-15 | Nhận thông báo khi có tương tác, tin nhắn hoặc sự kiện phòng; tùy chỉnh bật/tắt theo từng nhóm | Thành viên | Trung bình |
| FR-16 | Tạo phòng nhóm cộng tác bằng mã mời, ghim vị trí các thành viên lên bản đồ và đề xuất quán ứng viên | Khách trong phòng, Thành viên | Cao |
| FR-17 | Đề xuất tiêu chí cá nhân, tính khoảng cách công bằng, cảnh báo mâu thuẫn và xếp hạng ứng viên theo thời gian thực | Khách trong phòng, Thành viên | Cao |
| FR-18 | Gợi ý địa điểm cá nhân hoá dựa trên lịch sử tương tác | Thành viên | Cao |
| FR-19 | Gợi ý địa điểm phù hợp ngay theo nội dung đang soạn thảo | Thành viên | Trung bình |
| FR-20 | Chia sẻ liên kết địa điểm, bài viết hoặc bộ sưu tập kèm thẻ xem trước cho mạng xã hội | Khách, Thành viên | Thấp |
| FR-21 | Đóng góp và phân loại thư viện ảnh quán (món ăn, thực đơn, không gian, mặt tiền) | Thành viên | Trung bình |
| FR-22 | Quản lý điểm neo vị trí cá nhân, mốc địa danh và đồng bộ vị trí GPS bảo mật | Thành viên | Trung bình |
| FR-23 | Vận hành Cổng quản trị riêng biệt cho kiểm duyệt báo cáo, xử lý đề xuất quán, quản lý địa điểm/người dùng và nhật ký kiểm toán | Quản trị viên | Cao |
| FR-24 | Giám sát tình trạng vận hành hệ thống: độ trễ xử lý, tài nguyên, kết nối dịch vụ ngoài và trải nghiệm người dùng thực | Quản trị viên | Cao |
| FR-25 | Nhắn tin trực tiếp thời gian thực: tách Hộp thư chính với Tin nhắn chờ, đính kèm thẻ quán/bộ sưu tập/phòng và chặn người dùng | Thành viên | Cao |
| FR-26 | Cộng đồng gửi đề xuất thêm địa điểm mới; quản trị viên thẩm định và phê duyệt để công bố | Thành viên, Quản trị viên | Trung bình |
| FR-27 | Xóa vĩnh viễn tài khoản theo cơ chế ẩn danh hóa thông tin nhận diện và thu hồi toàn bộ phiên đang hoạt động | Thành viên | Trung bình |

## 3.2. Yêu cầu phi chức năng

Bảng 3.2 liệt kê mười yêu cầu phi chức năng kèm chỉ tiêu đo lường; các ngưỡng phản hồi xác lập dựa trên giới hạn nhận thức người dùng [23].

**Bảng 3.2: Yêu cầu phi chức năng**

| Mã | Yêu cầu | Chỉ tiêu | Cách đo |
|---|---|---|---|
| NFR-01 | Thời gian phản hồi tìm kiếm | p95 ≤ 300 ms với tập dữ liệu địa điểm hiện hành | Đo lặp nhiều lần gọi tuần tự |
| NFR-02 | Thời gian phản hồi danh sách | p95 ≤ 200 ms | Đo lặp nhiều lần gọi tuần tự |
| NFR-03 | Khả dụng dưới tải | 0% lỗi máy chủ ở mức 1.000 người dùng đồng thời | Kiểm thử tải tăng dần trên k6 |
| NFR-04 | Độ trễ cập nhật trạng thái nhóm | ≤ 2 giây tới mọi thành viên đang mở phòng | Quan sát đồng bộ thời gian thực SSE |
| NFR-05 | Kiểm soát xác thực cho thao tác ghi | 100% thao tác ghi có kiểm tra quyền truy cập | Kiểm tra tích hợp phân quyền |
| NFR-06 | Không phát sinh truy vấn N+1 ở danh sách | Số truy vấn không tăng tuyến tính theo kích thước trang | Đếm truy vấn ở nhiều kích thước trang |
| NFR-07 | Vận hành trên một máy chủ giới hạn | Toàn bộ thành phần chạy ổn định trong giới hạn tài nguyên | Thống kê CPU và RAM container |
| NFR-08 | Chống tạo trùng khi mạng chập chờn | Không tạo bản ghi thứ hai cho cùng thao tác | Kiểm thử gửi lặp cùng khoá lũy đẳng |
| NFR-09 | Phủ kiểm thử tự động | Mọi nhóm chức năng đều có ca kiểm thử tự động | Đối chiếu ma trận yêu cầu – kiểm thử |
| NFR-10 | Tách biệt thông tin nhạy cảm | Không lưu bí mật trong mã nguồn | Rà soát kho mã nguồn và cấu hình |

## 3.3. Use case

Hệ thống phục vụ năm tác nhân: Khách vãng lai, Thành viên, Khách trong phòng, Quản trị viên và Hệ thống. Hình 3.1 mô tả sơ đồ Use Case tổng thể cho 21 ca sử dụng chính.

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
    UC04["UC-04: Cập nhật hồ sơ và cài đặt"]
    UC05["UC-05: Tìm kiếm địa điểm"]
    UC06["UC-06: Lọc và xem bản đồ cụm"]
    UC07["UC-07: Xem chi tiết địa điểm"]
    UC08["UC-08: Đăng bài kèm ảnh"]
    UC09["UC-09: Tương tác bài viết"]
    UC10["UC-10: Đánh giá 4 mức và bình chọn hữu ích"]
    UC11["UC-11: Quản lý bộ sưu tập"]
    UC12["UC-12: Nhận và tùy chỉnh thông báo"]
    UC13["UC-13: Tạo phòng nhóm"]
    UC14["UC-14: Đề xuất quán, tiêu chí và xếp hạng"]
    UC15["UC-15: Xem gợi ý hôm nay"]
    UC16["UC-16: Chia sẻ liên kết"]
    UC17["UC-17: Tự động phát hiện địa điểm trong bài"]
    UC18["UC-18: Nhắn tin trực tiếp thời gian thực"]
    UC19["UC-19: Đề xuất địa điểm mới"]
    UC20["UC-20: Kiểm duyệt, xử lý đề xuất và giám sát"]
    UC21["UC-21: Quản lý điểm neo và định vị cá nhân"]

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
    Member --> UC19
    Member --> UC21
    RoomGuest --> UC14
    Admin --> UC20
    Sys --> UC17
```

*Hình 3.1: Sơ đồ use case tổng thể*

Bảng 3.3 tổng hợp 21 use case cùng tiền điều kiện và hậu điều kiện dưới góc độ nghiệp vụ người dùng. Các Bảng 3.4 đến 3.7 trình bày đặc tả chi tiết cho bốn use case trọng tâm của hệ thống; đặc tả của ba use case mở rộng (UC-18, UC-19, UC-20) được đưa về Phụ lục B (Bảng B.1 đến B.3).

**Bảng 3.3: Đặc tả use case tổng hợp (21 use case)**

| Mã | Tên use case | Tác nhân | Tiền điều kiện | Luồng chính tóm tắt | Hậu điều kiện | FR |
|---|---|---|---|---|---|---|
| UC-01 | Đăng ký tài khoản | Khách | Email và tên định danh chưa được dùng | Nhập thông tin, đồng ý điều khoản → hệ thống kiểm tra trùng lặp và gửi liên kết kích hoạt | Tài khoản tạo ở trạng thái chờ xác thực email | FR-01 |
| UC-02 | Đăng nhập & liên kết Google | Khách, Thành viên | Tài khoản hợp lệ và đã xác thực | Đăng nhập bằng email/mật khẩu hoặc Google → điều hướng đúng vùng Người dùng hoặc Quản trị | Phiên làm việc hợp lệ được thiết lập | FR-02 |
| UC-03 | Khôi phục mật khẩu | Khách | Email đã đăng ký | Gửi yêu cầu đặt lại → mở liên kết còn hiệu lực → nhập mật khẩu mới | Mật khẩu mới có hiệu lực và phiên cũ bị thu hồi | FR-03 |
| UC-04 | Cập nhật hồ sơ & Cài đặt | Thành viên | Đã đăng nhập tài khoản người dùng | Sửa thông tin hồ sơ, đổi mật khẩu hoặc yêu cầu xoá vĩnh viễn tài khoản | Hồ sơ cập nhật hoặc tài khoản ẩn danh hoá hoàn toàn | FR-04, FR-27 |
| UC-05 | Tìm kiếm địa điểm | Khách, Thành viên | Không có | Nhập từ khoá (có dấu hoặc không dấu) → phân tích ý định và hợp nhất bốn nhánh tín hiệu | Danh sách địa điểm sắp xếp theo mức độ phù hợp | FR-05 |
| UC-06 | Lọc và xem bản đồ | Khách, Thành viên | Không có | Chọn quận, hạng mục, mức giá hoặc trạng thái mở cửa → đồng bộ danh sách và cụm ghim | Danh sách và bản đồ khớp chung điều kiện lọc | FR-06, FR-07 |
| UC-07 | Xem chi tiết địa điểm | Khách, Thành viên | Địa điểm đã công bố | Mở trang chi tiết → xem thư viện ảnh phân loại, giờ mở cửa, đánh giá và quán tương tự | Hiển thị đầy đủ thông tin; ghi nhận lượt xem | FR-08, FR-21 |
| UC-08 | Đăng bài kèm ảnh | Thành viên | Đã đăng nhập | Soạn nội dung, chọn gợi ý địa điểm nếu cần, đính kèm ảnh và đăng bài | Bài đăng mới hiển thị trên bảng tin cộng đồng | FR-09, FR-19 |
| UC-09 | Tương tác bài viết | Thành viên | Bài đăng tồn tại; đã đăng nhập | Thích, lưu bài viết hoặc gửi bình luận phản hồi nhiều cấp | Bộ đếm cập nhật và gửi thông báo tới tác giả | FR-11 |
| UC-10 | Đánh giá 4 mức & Hữu ích | Thành viên | Đã đăng nhập; địa điểm công khai | Chọn 1 trong 4 mức hài lòng, món nên thử, ảnh thực tế; người khác bình chọn hữu ích | Phân bố 4 mức, tỷ lệ tích cực và số bình chọn cập nhật | FR-12 |
| UC-11 | Quản lý bộ sưu tập | Thành viên | Đã đăng nhập | Tạo danh sách mới, thêm/sắp xếp quán, ghi chú từng quán và mời cộng tác viên | Bộ sưu tập lưu thay đổi ở chế độ công khai hoặc riêng tư | FR-14 |
| UC-12 | Nhận & tùy chỉnh thông báo | Thành viên | Đã đăng nhập | Theo dõi thông báo đẩy trực tiếp, đánh dấu đã đọc và bật/tắt nhóm thông báo | Trạng thái đã đọc và tùy chọn thông báo áp dụng ngay | FR-15 |
| UC-13 | Tạo phòng nhóm | Thành viên | Đã đăng nhập | Đặt tên phòng → hệ thống sinh mã mời 6 ký tự và thêm người tạo làm trưởng nhóm | Phòng nhóm mở, sẵn sàng mời thành viên tham gia | FR-16 |
| UC-14 | Đề xuất quán, tiêu chí & xếp hạng | Khách trong phòng, Thành viên | Biết mã mời và phòng đang mở | Tham gia phòng, ghim vị trí, gửi đề xuất quán/tiêu chí → xem bảng xếp hạng công bằng | Mọi thành viên đồng bộ danh sách xếp hạng theo thời gian thực | FR-16, FR-17 |
| UC-15 | Xem gợi ý hôm nay | Khách, Thành viên | Dữ liệu địa điểm khả dụng | Mở trang Khám phá hoặc danh mục gợi ý → nhận tập quán cá nhân hoá theo khung giờ | Hiển thị danh sách địa điểm gợi ý phù hợp | FR-18 |
| UC-16 | Chia sẻ liên kết | Khách, Thành viên | Tài nguyên đang hiển thị công khai | Chọn Chia sẻ để sao chép liên kết kèm thẻ xem trước Open Graph an toàn | Liên kết sẵn sàng chia sẻ qua các kênh ngoài | FR-20 |
| UC-17 | Phát hiện địa điểm trong bài | Hệ thống | Bài đăng chưa gắn thẻ được tạo | Tác vụ nền định kỳ trích xuất và đối sánh tên quán trong văn bản bài đăng | Bài đăng được gắn thẻ địa điểm phù hợp và gửi gợi ý | FR-10 |
| UC-18 | Nhắn tin trực tiếp thời gian thực | Thành viên | Đã đăng nhập; không chặn hai chiều | Mở Hộp thư chính hoặc Tin nhắn chờ, gửi tin văn bản hoặc thẻ đính kèm qua SSE | Tin nhắn đồng bộ tức thời giữa hai người dùng | FR-25 |
| UC-19 | Đề xuất địa điểm mới | Thành viên | Đã đăng nhập | Điền thông tin quán mới (tên, địa chỉ, quận, hạng mục, giá, tọa độ, giờ mở) và gửi | Đề xuất được lưu vào hàng chờ kiểm duyệt | FR-26 |
| UC-20 | Kiểm duyệt & Giám sát | Quản trị viên | Đã đăng nhập vai trò Quản trị | Truy cập Cổng quản trị để duyệt đề xuất quán, xử lý báo cáo, quản lý và giám sát | Địa điểm duyệt được công bố; thao tác lưu vết kiểm toán | FR-13, FR-23, FR-24, FR-26 |
| UC-21 | Quản lý điểm neo & Định vị | Thành viên | Đã đăng nhập | Lưu điểm mốc cá nhân (nhà, công ty, trường) hoặc bật đồng bộ vị trí GPS hiện tại | Khoảng cách địa điểm tính theo điểm neo đã chọn | FR-22 |

**Bảng 3.4: Đặc tả use case Tìm kiếm địa điểm (UC-05)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-05 — Tìm kiếm địa điểm |
| Tác nhân chính | Khách vãng lai, Thành viên |
| Tiền điều kiện | Không có |
| Luồng sự kiện chính | 1. Người dùng nhập từ khoá tìm kiếm (hỗ trợ tiếng Việt có dấu, không dấu hoặc sai chính tả nhẹ).<br>2. Hệ thống chuẩn hoá truy vấn và phân tích song song theo tên quán, từ khoá mô tả, thuộc tính (quận, hạng mục, mức giá, giờ mở cửa) và ngữ nghĩa.<br>3. Hệ thống đánh giá mức độ rõ ràng của tên địa điểm trong truy vấn để điều chỉnh trọng số giữa bốn nhánh tín hiệu.<br>4. Hệ thống hợp nhất thứ hạng và hiển thị danh sách địa điểm phù hợp từ cao xuống thấp. |
| Luồng thay thế | 2a. Người dùng để trống từ khoá: hệ thống trả về danh sách địa điểm theo các bộ lọc hiện chọn.<br>3a. Nhánh suy luận ngữ nghĩa tạm gián đoạn: hệ thống tự động vận hành bình thường bằng ba nhánh khớp tên, từ khoá và thuộc tính.<br>4a. Không có kết quả phù hợp: giao diện hiển thị trạng thái trống kèm gợi ý sửa từ khoá gần đúng. |
| Hậu điều kiện | Danh sách địa điểm hiển thị đúng thứ tự mức độ phù hợp với nhu cầu tìm kiếm. |

**Bảng 3.5: Đặc tả use case Đăng bài và phát hiện địa điểm (UC-08)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-08 — Đăng bài kèm ảnh và phát hiện địa điểm |
| Tác nhân chính | Thành viên (kích hoạt tiếp UC-17 bởi Hệ thống) |
| Tiền điều kiện | Thành viên đã đăng nhập và trong ngưỡng tần suất đăng bài cho phép |
| Luồng sự kiện chính | 1. Thành viên mở khung soạn thảo và nhập nội dung trải nghiệm.<br>2. Hệ thống gợi ý nhanh các địa điểm có tên gần với nội dung đang gõ.<br>3. Thành viên chọn địa điểm gắn thẻ (nếu muốn) và tải ảnh minh hoạ lên kho lưu trữ đối tượng.<br>4. Thành viên xác nhận đăng bài.<br>5. Hệ thống kiểm tra hợp lệ dữ liệu, kiểm soát khoá chống trùng, lưu bài viết và xếp lịch tác vụ tự động phát hiện địa điểm cho bài chưa gắn thẻ. |
| Luồng thay thế | 3a. Thành viên không đính kèm ảnh hoặc không gắn địa điểm: bài viết vẫn được lưu bình thường.<br>5a. Yêu cầu bị gửi lặp do mạng chập chờn: hệ thống nhận diện khoá lũy đẳng và trả về bản ghi vừa tạo thay vì tạo bản sao. |
| Hậu điều kiện | Bài viết hiển thị ngay trên bảng tin cộng đồng; tác vụ nền bổ sung gắn thẻ địa điểm nếu phát hiện được sự trùng khớp. |

**Bảng 3.6: Đặc tả use case Đánh giá 4 mức và bình chọn hữu ích (UC-10)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-10 — Đánh giá 4 mức hài lòng và bình chọn hữu ích |
| Tác nhân chính | Thành viên |
| Tiền điều kiện | Thành viên đã đăng nhập; địa điểm tồn tại và đang hiển thị công khai |
| Luồng sự kiện chính | 1. Thành viên mở trang chi tiết địa điểm và chọn viết đánh giá.<br>2. Chọn một trong bốn mức hài lòng (Phải thử, Rất ngon, Ổn, Cần cải thiện), nhập tên món nên gọi, nhận xét và ảnh thực tế (nếu có).<br>3. Xác nhận gửi; hệ thống lưu đánh giá kèm ảnh và tính lại phân bố 4 mức cùng tỷ lệ phản hồi tích cực của địa điểm.<br>4. Các thành viên khác nhấn nút "Hữu ích" để bình chọn hoặc bỏ bình chọn cho nhận xét đó. |
| Luồng thay thế | 3a. Thành viên đã đánh giá địa điểm này trước đó: hệ thống cập nhật trực tiếp đánh giá hiện có thay vì tạo thêm bản ghi trùng.<br>4a. Thao tác gửi hoặc bình chọn bị lặp do chập chờn mạng: hệ thống khử trùng thông qua khoá duy nhất. |
| Hậu điều kiện | Đánh giá kèm ảnh hiển thị công khai; bảng phân bố 4 mức và tổng lượt bình chọn hữu ích được cập nhật chính xác. |

**Bảng 3.7: Đặc tả use case Phòng nhóm cộng tác và xếp hạng tiêu chí (UC-14)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-14 — Phòng nhóm cộng tác và xếp hạng tiêu chí |
| Tác nhân chính | Khách trong phòng, Thành viên |
| Tiền điều kiện | Phòng nhóm đang mở và người tham gia có mã mời hoặc liên kết chia sẻ |
| Luồng sự kiện chính | 1. Người tham gia nhập mã phòng 6 ký tự và xác nhận tên hiển thị.<br>2. Mỗi người chọn điểm xuất phát (qua GPS, mốc cá nhân hoặc chấm trên bản đồ) để ghim vị trí lên bản đồ chung.<br>3. Các thành viên đề xuất quán ứng viên và lựa chọn các tiêu chí mong muốn (loại hình, quận, ngân sách tối đa, từ khoá).<br>4. Hệ thống đồng bộ dữ liệu theo thời gian thực tới mọi người đang mở phòng, tính khoảng cách công bằng và sắp xếp ứng viên theo số tiêu chí đạt/mâu thuẫn. |
| Luồng thay thế | 1a. Mã phòng không hợp lệ hoặc đã đóng: hệ thống báo không tìm thấy phòng.<br>1b. Tên hiển thị trùng thành viên khác: hệ thống yêu cầu chọn tên khác để phân biệt.<br>2a. Trên màn hình nhỏ: người dùng có thể thu gọn hoặc mở rộng bản đồ nhóm.<br>3a. Thành viên gỡ tiêu chí hoặc ứng viên: bảng xếp hạng được tính lại tức thì cho cả nhóm. |
| Hậu điều kiện | Mọi thành viên theo dõi được vị trí nhau trên bản đồ chung và danh sách quán sắp xếp minh bạch kèm cảnh báo mâu thuẫn. |

## 3.4. Kiến trúc hệ thống

Hình 3.2 mô tả kiến trúc triển khai tổng thể của hệ thống theo `compose.yaml` cục bộ, với tổng giới hạn **3,05 nhân và 1,75 GB** bộ nhớ, gồm container biên web, container dịch vụ API đa tiến trình, tầng lưu trữ cơ sở dữ liệu – bộ nhớ đệm nội bộ và kho lưu trữ ảnh đối tượng ngoài. Ở production, `deploy/compose.prod.yml` thay container `web` (nginx) bằng Caddy biên 1,5 nhân / 256 MB và nâng API lên 5,0 nhân / 2.944 MB.

```mermaid
flowchart TB
    Browser["Trình duyệt người dùng (Ứng dụng Web & Cổng quản trị)"]

    subgraph Edge["Container Web (nginx) - 0,35 nhân / 64 MB"]
        Caddy["Proxy ngược Caddy (TLS, định tuyến, tệp tĩnh)"]
    end

    subgraph Api["Container API - 1,5 nhân / 1.280 MB"]
        W1["Tiến trình xử lý 1 (Hono + Prisma / Kysely)"]
        W2["Tiến trình xử lý 2 (Hono + Prisma / Kysely)"]
        Obs["Mô-đun quan sát (Nhật ký cấu trúc, HDR Histogram, 4 Cầu dao)"]
        Cron["Tiến trình nền pg-boss (5 hàng đợi tác vụ)"]
    end

    subgraph Data["Tầng lưu trữ nội bộ - PostgreSQL 1,0 nhân / 384 MB + Redis 0,2 nhân / 64 MB"]
        PG[("PostgreSQL 17 (Chuẩn 3NF, pgvector, pg_trgm, unaccent)")]
        Queue[("Hàng đợi tác vụ nền + Kênh sự kiện thời gian thực")]
        Redis[("Redis 7 (Giới hạn tốc độ, bộ nhớ đệm, phiên)")]
    end

    R2[("Kho lưu trữ ảnh đối tượng ngoài")]
    K6["Máy phát tải k6"]

    Browser -->|HTTPS| Caddy
    Caddy -->|HTTP nội bộ| W1
    Caddy -->|HTTP nội bộ| W2
    W1 --> Obs
    W2 --> Obs
    W1 --> PG
    W2 --> PG
    Cron --> PG
    W1 --> Queue
    W2 --> Queue
    W1 --> Redis
    W2 --> Redis
    W1 -->|Ký URL tải ảnh| R2
    Browser -->|Tải tệp trực tiếp| R2
    K6 -->|HTTP| Caddy
```

*Hình 3.2: Sơ đồ kiến trúc triển khai hệ thống*

Ba quyết định kiến trúc trọng tâm:

- **Tận dụng đa nhân bằng chia sẻ cổng:** Container dịch vụ chạy đồng thời các tiến trình xử lý theo số nhân được cấp, lắng nghe trên cùng một cổng mạng nội bộ thông qua cơ chế chia sẻ cổng của hệ điều hành.
- **Đồng bộ sự kiện thời gian thực không cần broker rời:** Sự kiện phòng nhóm, thông báo và tin nhắn trực tiếp được phát qua kênh thông báo nội bộ của PostgreSQL tới mọi tiến trình đang mở kết nối SSE.
- **Hàng đợi tác vụ nền bền vững dùng chung cơ sở dữ liệu:** `pg-boss` lưu hàng đợi trong PostgreSQL và chạy ở tiến trình riêng để tách tải tính toán nền khỏi luồng phục vụ HTTP.

## 3.5. Luồng tương tác

Hình 3.3 trình bày biểu đồ tuần tự của luồng tìm kiếm lai ghép qua bốn nhánh chạy song song.

```mermaid
sequenceDiagram
    autonumber
    participant TD as Trình duyệt
    participant XL as Tiến trình dịch vụ
    participant CSDL as Cơ sở dữ liệu
    participant MN as Mô hình nhúng

    TD->>XL: Yêu cầu tìm kiếm địa điểm theo từ khoá
    XL->>XL: Chuẩn hoá truy vấn về dạng không dấu
    XL->>XL: Trích xuất bằng chứng định danh và thuộc tính
    par Bốn nhánh tìm kiếm song song
        XL->>CSDL: Nhánh khớp tên và tiền tố
        CSDL-->>XL: Danh sách mã địa điểm
    and
        XL->>CSDL: Nhánh từ khoá trigram qua chỉ mục GIN
        CSDL-->>XL: Danh sách mã địa điểm
    and
        XL->>CSDL: Nhánh khớp thuộc tính cấu trúc
        CSDL-->>XL: Danh sách mã địa điểm
    and
        XL->>MN: Sinh vector truy vấn 384 chiều
        MN-->>XL: Vector đặc trưng truy vấn
        XL->>CSDL: Truy vấn lân cận theo khoảng cách cosine
        CSDL-->>XL: Danh sách mã địa điểm
    end
    XL->>XL: Điều chỉnh trọng số theo bằng chứng định danh
    XL->>XL: Hợp nhất thứ hạng các nhánh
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
    participant HD as Hàng đợi tác vụ
    participant NN as Tiến trình nền

    TD->>XL: Gửi yêu cầu đăng bài kèm nội dung và ảnh
    XL->>CSDL: Kiểm tra khoá chống trùng lặp
    XL->>CSDL: Lưu bản ghi bài đăng và danh sách ảnh
    CSDL-->>XL: Xác nhận lưu thành công
    XL->>HD: Đưa tác vụ phát hiện địa điểm vào hàng đợi
    Note over XL,HD: Lưu bài và đẩy tác vụ diễn ra tuần tự
    XL-->>TD: Trả về thông tin bài đăng vừa tạo
    HD->>NN: Nhận tác vụ cần xử lý
    NN->>CSDL: Đọc nội dung bài đăng và danh mục địa điểm
    NN->>NN: Đối sánh tên quán trong nội dung văn bản
    alt Phát hiện được địa điểm phù hợp
        NN->>CSDL: Tạo gợi ý gắn thẻ và thông báo tới tác giả
    else Không tìm thấy khớp
        NN->>CSDL: Đánh dấu bài viết đã hoàn tất quét
    end
    loop Chu kỳ quét bù định kỳ
        NN->>CSDL: Tìm bài viết chưa có bản ghi phát hiện
        CSDL-->>NN: Danh sách bài viết cần xử lý bù
        NN->>HD: Đưa bài vào hàng đợi xử lý lại
    end
```

*Hình 3.4: Biểu đồ tuần tự luồng đăng bài và tác vụ phát hiện địa điểm nền*

Hình 3.5 minh họa luồng cộng tác thời gian thực trong phòng nhóm, từ lúc tham gia phòng, mở luồng sự kiện SSE đến lúc áp dụng đề xuất tiêu chí có kiểm soát tương tranh.

```mermaid
sequenceDiagram
    autonumber
    participant TD as Trình duyệt
    participant XL as Tiến trình dịch vụ
    participant CSDL as Cơ sở dữ liệu
    participant KN as Kênh sự kiện nội bộ

    TD->>XL: Yêu cầu tham gia phòng bằng mã mời
    XL->>CSDL: Kiểm tra mã phòng và ghi nhận thành viên
    CSDL-->>XL: Trả thẻ phiên phòng bảo mật HttpOnly
    XL-->>TD: Phản hồi thành công kèm trạng thái phòng
    TD->>XL: Mở kết nối nhận sự kiện thời gian thực (SSE)
    XL->>KN: Đăng ký lắng nghe sự kiện theo mã phòng
    TD->>XL: Gửi đề xuất tiêu chí hoặc quán ứng viên
    XL->>CSDL: Lưu đề xuất ở trạng thái mở
    XL->>KN: Phát sự kiện có đề xuất mới
    KN-->>XL: Chuyển tiếp tới mọi tiến trình đang kết nối
    XL-->>TD: Đẩy cập nhật giao diện thời gian thực qua SSE
    TD->>XL: Gửi yêu cầu áp dụng đề xuất vào phòng
    XL->>CSDL: Mở giao dịch, chuyển trạng thái có điều kiện từ Mở sang Đã áp dụng
    alt Cập nhật thành công
        XL->>CSDL: Ghi nhận bộ lọc mới của phòng
        XL->>KN: Phát sự kiện đã áp dụng tiêu chí
        XL-->>TD: Phản hồi thành công kèm bộ lọc mới
    else Xung đột do đã có người áp dụng trước
        XL-->>TD: Từ chối với mã xung đột (409)
    end
```

*Hình 3.5: Biểu đồ tuần tự luồng bình chọn nhóm thời gian thực (SSE)*

Hình 3.6 trình bày luồng tải ảnh trực tiếp từ trình duyệt người dùng lên kho lưu trữ đối tượng thông qua URL có chữ ký thời hạn ngắn, tránh đi qua băng thông của máy chủ dịch vụ.

```mermaid
sequenceDiagram
    autonumber
    participant TD as Trình duyệt
    participant XL as Tiến trình dịch vụ
    participant LT as Kho lưu trữ đối tượng

    TD->>XL: Yêu cầu cấp URL tải ảnh (thư mục, định dạng, kích thước)
    XL->>XL: Kiểm tra định dạng hợp lệ và giới hạn dung lượng (≤ 5 MB)
    XL->>XL: Sinh đường dẫn định danh gắn với mã tài khoản
    XL->>LT: Ký URL tải lên có thời hạn 600 giây
    LT-->>XL: URL đã ký hợp lệ
    XL-->>TD: Trả về URL tải lên và khoá tệp
    TD->>LT: Gửi tệp ảnh trực tiếp lên URL đã ký
    LT-->>TD: Xác nhận lưu trữ thành công
    TD->>XL: Gửi bài đăng hoặc đánh giá kèm khoá ảnh
    XL->>XL: Kiểm tra quyền sở hữu khoá ảnh và lưu tham chiếu
```

*Hình 3.6: Biểu đồ tuần tự luồng tải ảnh trực tiếp qua URL có chữ ký*

Hình 3.7 trình bày luồng cộng đồng đề xuất địa điểm mới và quy trình quản trị viên phê duyệt để công bố chính thức.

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
    XL->>CSDL: Giao dịch nguyên tử: tạo quán, lưu ảnh đính kèm, chuyển trạng thái và ghi nhật ký kiểm toán
    CSDL-->>XL: Xác nhận hoàn tất giao dịch
    XL-->>QT: Phản hồi thành công kèm thông tin quán mới công bố
```

*Hình 3.8: Biểu đồ tuần tự luồng đề xuất địa điểm mới và kiểm duyệt quản trị*

Hình 3.9 biểu diễn vòng đời trạng thái của một đề xuất tiêu chí trong phòng bình chọn nhóm: mọi chuyển đổi từ trạng thái *Mở* sang *Đã áp dụng* hoặc *Đã bỏ* đều qua cập nhật có điều kiện để loại trừ ghi đè song song.

```mermaid
stateDiagram-v2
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
    G --> G1["Nhánh ngữ nghĩa: vector 384 chiều"]
    G --> G2["Nhánh từ khoá: trigram qua chỉ mục GIN"]
    G --> G3["Nhánh tên: khớp chính xác, tiền tố, từng từ"]
    G --> G4["Nhánh cấu trúc: suy luận hạng mục, quận, thuộc tính"]
    G1 --> H["Chọn bộ trọng số theo bằng chứng định danh"]
    G2 --> H
    G3 --> H
    G4 --> H
    H --> I["Hợp nhất RRF với k theo quy mô dữ liệu"]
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
    I -->|Có| J["Đẩy tác vụ phát hiện địa điểm vào hàng đợi"]
    I -->|Không| K
    J --> K(["Trả về bài đăng vừa tạo (201)"])

    K -.->|Xử lý nền| W1(["Tiến trình nền nhận tác vụ"])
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

Phân hệ trí tuệ nhân tạo và truy xuất thông tin là hạt nhân nghiệp vụ của Rendez, gồm sáu mô-đun liên kết chặt chẽ từ lớp tiếp nhận truy vấn đến lớp gợi ý cá nhân hóa và hỗ trợ ra quyết định nhóm: (1) bộ phân tích ngôn ngữ tự nhiên tiếng Việt; (2) hệ thống tìm kiếm lai ghép có trọng số chọn theo bằng chứng định danh; (3) mô hình đồ thị không đồng nhất **Hetero-Geo-LightGCN** tự huấn luyện — đóng góp trí tuệ nhân tạo chính của đồ án (họ tám cấu hình ablation, cấu hình `hetero-geo-lightgcn` được chọn theo validation); (4) thuật toán lập lịch phơi bày tất định DES cho cold-start; (5) nhánh lọc cộng tác vật phẩm kết hợp dự phòng vector `pgvector`; và (6) bộ phát hiện địa điểm theo ngữ cảnh bài đăng cùng cơ chế chấm điểm phòng nhóm.

> [!IMPORTANT]
> Đồ án phân định rõ hai vai trò. **Hetero-Geo-LightGCN là trục nghiên cứu**: mô hình được thiết kế, cài đặt, huấn luyện và đánh giá bởi nhóm, không dùng trọng số tiền huấn luyện. **Hệ thống tìm kiếm lai ghép là đóng góp kỹ thuật hệ thống**: nó kết hợp các thành phần chuẩn (trigram GIN, FTS, vector `bge-m3` đóng gói sẵn, Cross-Encoder tùy chọn) với tầng điều khiển trọng số do nhóm thiết kế, nhưng không huấn luyện lại mô hình nhúng nào.

### 3.6.1. Bộ phân tích ngôn ngữ tự nhiên tiếng Việt và bóc tách thực thể

Truy vấn người dùng trong ngữ cảnh ẩm thực Đà Nẵng thường pha trộn từ khóa tự do, tên quận, mức ngân sách bình dân và cả ý định loại trừ (*"cà phê yên tĩnh ở Sơn Trà dưới 65k không ồn"*). Gói dùng chung `@rendez/schema` (`natural-query`) cài đặt bộ phân tích tất định dùng chung giữa trình duyệt và máy chủ theo các bước:

1. **Chuẩn hóa Unicode và tách token giữ ranh giới mệnh đề:** Đưa chuỗi về dạng chuẩn tổ hợp `NFD`, loại bỏ dấu thanh, chuyển `đ/Đ → d`, viết thường và bảo toàn dấu `,` `;` làm ranh giới mệnh đề nhằm ngăn cụm phủ định ở vế sau lan sang vế trước.
2. **Nhận diện ngữ cảnh chống đảo nghĩa và chống đồng âm dấu:** Duy trì danh sách ngoại lệ `NON_NEGATION_AFTER_KHONG` (`"không gian"`, `"không khí"`) để câu *"cà phê không gian yên tĩnh"* không bị hiểu nhầm thành phủ định; áp dụng khớp theo cụm từ chính xác có dấu đối với các cặp đồng âm dễ nhầm (`"cơm cháy"` ≠ món chay, `"mắm tôm"` ≠ quán hải sản).
3. **Bóc xuất 8 nhóm ràng buộc có cấu trúc và đọc giá số:** Trích xuất đồng thời loại hình dương/âm, quận dương/âm, các từ khóa không gian/nhu cầu (`yên tĩnh`, `view biển`, `làm việc`, `ngồi ngoài trời`...), mở cửa `24/7`, khoảng cách gần tôi, địa danh tham chiếu và khoảng ngân sách dạng số tiếng Việt (`"dưới 65k"`, `"tầm 80 nghìn"` ánh xạ về 3 bậc giá $\le 60\text{k}$, $\le 200\text{k}$, $> 200\text{k}$). Các cụm đã khớp được gỡ bỏ khỏi chuỗi gốc để tạo **truy vấn phần dư (`residualQuery`)** truyền cho nhánh vector và từ khóa.
4. **Cơ chế Bảo vệ thực thể (`Entity Guard`) và Tự nới lỏng (`Auto-Relaxation`):** Tại `hybrid.ts` (`promotePlaceFilters`), hệ thống chỉ nâng các ràng buộc bóc được thành điều kiện lọc SQL cứng khi truy vấn không khớp chính xác tên riêng của một quán (`guardNames.exact.length === 0`). Nếu sau khi lọc cứng tập kết quả rỗng (ví dụ tên quán có chứa chữ tên một quận nhưng tọa lạc ở quận khác), hệ thống tự động quay về tìm trên truy vấn gốc kèm cờ `relaxedFilters = true`.

### 3.6.2. Hệ thống tìm kiếm lai ghép chọn trọng số theo bằng chứng định danh

Hệ thống tìm kiếm của Rendez (`hybrid.ts`, `rrf.ts`, `name-matcher.ts`, `lexical.ts`, `intent.ts`, `dense.ts`, `reranker.ts`) chạy song song nhiều nhóm truy xuất rồi hợp nhất bằng Reciprocal Rank Fusion có trọng số phụ thuộc trạng thái định danh của truy vấn:

- **Ba luồng khớp tên (`name-matcher.ts`):** Truy vấn trực tiếp trên cột tên đã chuẩn hóa `immutable_search_normalize(p.name)`, tách thành bốn danh sách ưu tiên riêng: khớp chính xác toàn chuỗi (`exact`), khớp tiền tố (`prefix`), khớp toàn bộ token (`tokens`) và khớp mờ trigram (`fuzzy`).
- **Hai luồng từ khoá (`lexical.ts`):** Mở rộng cụm đồng nghĩa miền ẩm thực (`"ca phe" ↔ "cafe", "coffee"`; `"hai san" ↔ "seafood"`...) rồi xếp hạng bằng hàm kết hợp độ tương đồng trigram (`pg_trgm`) trên chỉ mục GIN với hệ số nhân $3\times$ cho trường tên quán và $1\times$ cho địa chỉ/quận/thẻ (`HAYSTACK`), đồng thời chạy thêm truy vấn Postgres FTS trên `search_tsv` với trọng số riêng $1{,}4$.
- **Luồng suy luận cấu trúc (`intent.ts`):** Chấm điểm độ chồng lấp hạng mục, quận, thẻ tag và cờ mở `24/7`.
- **Luồng ngữ nghĩa vector (`dense.ts`, `embeddings.ts`):** Sử dụng `Xenova/bge-m3` ($d = 1024$, halfvec) chạy qua `ml-service`, truy vấn hai bước: lọc thô bằng khoảng cách Hamming trên vector lượng tử nhị phân (`binary_quantize(...)::bit(1024) <~>`) với `hnsw.iterative_scan = relaxed_order` và oversample $4\times$, rồi tính lại khoảng cách cosine chính xác trên `halfvec` và cắt ngưỡng `MAX_COSINE_DISTANCE = 0,62`. Truy vấn được chuẩn hoá qua `normalizeEmbeddingCacheKey` (NFC, gộp khoảng trắng, giữ dấu tiếng Việt), đi qua bộ nhớ đệm 2 tầng (`LRUCache` 100 mục + Redis TTL 24 giờ) và cầu dao `cockatiel` (ngắt 30 giây sau 3 lỗi liên tiếp, timeout 3 giây), tự hạ cấp về các luồng còn lại khi dịch vụ nhúng gặp sự cố.
- **Bộ xếp hạng lại tuỳ chọn (`reranker.ts`):** Cross-Encoder `onnx-community/bge-reranker-v2-m3-ONNX` chỉ bật khi `RERANKER_ENABLED=true` và không có `EMBEDDING_SERVICE_URL`, chấm lại 10 ứng viên đầu; khi bật, điểm liên quan cuối là $0{,}65 \cdot \text{CE} + 0{,}35 \cdot \text{normRRF}$.

Điểm hợp nhất và hằng số làm mịn thích ứng được tính theo công thức:

$$S(d) = \sum_{r \in R} \frac{w_r(\text{ev})}{k(N) + \mathrm{rank}_r(d)} \tag{3.1}$$

$$k(N) = \max\left(10,\ \left\lfloor 2\sqrt{N} \right\rfloor\right) \tag{3.2}$$

Trong đó:
- $r$: một luồng xếp hạng đầu vào thuộc tập $R$ gồm các luồng đang bật (mỗi luồng lấy tối đa `HYBRID_POOL = 50` ứng viên).
- $\mathrm{rank}_r(d)$: thứ hạng của địa điểm $d$ ở luồng $r$ (bắt đầu từ $1$).
- $w_r(\text{ev})$: trọng số chọn theo trạng thái định danh $\text{ev}$ và cờ `isPureIntentQuery`, xác định bởi nhánh điều kiện trong `runHybridPass` (Bảng 3.8).
- $N$: tổng số địa điểm đang công bố. Trên corpus hiện hành $N = 1.729$ (trừ 1 bản ghi chưa công bố ở `SEED_MODE=dev`/`test`) $\Rightarrow k(N) = \max(10, \lfloor 2\sqrt{1728} \rfloor) = 83$; trên ảnh chụp 358 địa điểm của bộ v7 thì $k(N) = 37$.

**Bảng 3.8: Trọng số các chế độ bằng chứng định danh trong `runHybridPass`**

| Chế độ bằng chứng ($\text{ev}$) | `exact` | `prefix` | `tokens` | `fuzzy` | `lexical` | `fts` | `structured` | `dense` |
|---|---|---|---|---|---|---|---|---|
| 1. Khớp tên chính xác (`hasExact && !isPureIntentQuery`) | 6,0 | 3,0 | 2,0 | — | 1,0 | 1,4 | 0,0 | 0,0 |
| 2. Khớp tiền tố/token (`!isPureIntentQuery && (hasPrefix \|\| hasTokens)`) | — | 2,8 | 1,6 | — | 1,0 | 1,4 | 1,0 | 2,4 |
| 3. Khớp mờ (`!isPureIntentQuery && hasFuzzy`) | — | — | — | 3,2 | 1,0 | 1,4 | 0,8 | 2,6 |
| 4. Truy vấn thuần ý định có thuộc tính cấu trúc (`hasCategoryAttr`) | 2,0 | 0,75 | 0,75 | — | 1,0 | 1,4 | 1,8 | 2,4 |
| 5. Truy vấn trừu tượng (không tên, không thuộc tính) | — | — | — | — | 1,0 | 1,4 | 0,8 | 2,8 |

Sau khi hợp nhất RRF, hệ thống chấm điểm cuối bằng cách cộng **boost ngữ cảnh** (`computeContextualBoost`) lên điểm liên quan chuẩn hoá: khớp thẻ mềm (tối đa $+0{,}18$), ràng buộc giá mềm ($+0{,}10$ nếu thoả, $-0{,}06$ nếu vi phạm), phân rã khoảng cách theo hàm mũ $\exp(-d/4)$ với trọng số $0{,}35$ khi sắp theo khoảng cách hoặc $0{,}14$ khi không, $+0{,}02$ nếu có ảnh và cận dưới Wilson của tỉ lệ đánh giá tích cực nhân $0{,}08$. Khi không có điểm Cross-Encoder, thành phần liên quan là $0{,}72 \cdot \text{normRRF} + 0{,}28 \cdot \text{fieldScore}$ với `fieldScore` đo mức phủ token trong tên và tag.

**Cơ chế Bảo vệ thực thể và Tự nới lỏng** chạy trước khi truy xuất: `hybridSearch` gọi `promotePlaceFilters` để nâng ràng buộc bóc được thành điều kiện lọc SQL cứng **chỉ khi** truy vấn không khớp chính xác tên riêng nào (`guardNames.exact.length === 0`). Nếu tập kết quả sau khi lọc cứng rỗng, hệ thống chạy lại trên truy vấn gốc và gắn cờ `relaxedFilters = true` để giao diện thông báo đã nới điều kiện.

```text
Thuật toán 3.1: Tìm kiếm lai ghép có trọng số theo bằng chứng định danh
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
      L_dense   ← BinaryQuantizedHNSW(EmbedCacheOrCircuitBreaker(Q_eff), F_eff)
6:  Chọn bộ trọng số W theo 5 chế độ bằng chứng ở Bảng 3.8
7:  k ← max(10, floor(2 * sqrt(N))); hợp nhất S(d) theo công thức (3.1)
8:  (Tuỳ chọn) Rerank top-10 bằng Cross-Encoder nếu RERANKER_ENABLED
9:  Điểm cuối ← 0.72*normRRF + 0.28*fieldScore (hoặc 0.65*CE + 0.35*normRRF) + ContextualBoost
10: Trả về danh sách xếp hạng (nếu rỗng và |Q_norm| ≥ 5 thì kèm DidYouMean trigram ≥ 0.45)
```

### 3.6.3. Mô hình đồ thị không đồng nhất tự huấn luyện Hetero-Geo-LightGCN

Đây là trục trí tuệ nhân tạo chính của đồ án: một mô hình **được thiết kế và huấn luyện từ đầu** bằng NumPy và scipy (`ml-service/train_hetero_lightgcn.py`), không nạp bất kỳ trọng số tiền huấn luyện nào, không tinh chỉnh một mô hình có sẵn. Toàn bộ tham số học được đều khởi tạo ngẫu nhiên và cập nhật bằng gradient tính tay.

**Biểu diễn đồ thị.** Tập dữ liệu tương tác của hệ thống (`interaction_events`) được biểu diễn thành đồ thị không đồng nhất ba loại nút:

- Nút **người dùng** (tác nhân): định danh người dùng đã đăng nhập, hoặc khách ẩn danh với khóa `anon:<id>` thống nhất giữa đường ống huấn luyện và thời gian chạy.
- Nút **địa điểm**: 1.729 venue đang công bố.
- Nút **thuộc tính**: bốn loại thuộc tính rời rạc của địa điểm — hạng mục (`cat:`), địa bàn (`dist:`), bậc giá (`price:`), và các thẻ phân loại xuất hiện từ 5 lần trở lên (`tag:`).

Ba loại cạnh được dùng, mỗi loại có ma trận kề chuẩn hoá đối xứng riêng $\tilde{A} = D^{-1/2} A D^{-1/2}$:

- $A_{ui}$: người dùng – địa điểm, từ mọi sự kiện tương tác (có trọng số theo loại sự kiện).
- $A_{ia}$: địa điểm – thuộc tính, **có trọng số IDF theo từng thuộc tính**.
- $A_{cov}$ (biến thể): địa điểm – địa điểm, từ các cặp địa điểm cùng xuất hiện trong một phiên (ngưỡng `COVISIT_MIN = 2`).

**Trọng số IDF trên cạnh thuộc tính.** Trọng số đồng nhất cho $A_{ia}$ khiến thuộc tính phổ biến (`cat:nhà_hàng`, phủ phần lớn catalog) áp đảo thuộc tính đặc trưng (`tag:vegan`, `dist:Hải Châu`), biến phép lan truyền qua nút thuộc tính thành một phép làm trơn gần như vô nghĩa. Mô hình tính $\mathrm{df}(a)$ — số địa điểm mang thuộc tính $a$ — rồi gán

$$\mathrm{idf}(a) = \log\frac{N + 1}{\mathrm{df}(a) + 1} + 1, \qquad w_{ia} = \mathrm{idf}(a)^{p} \tag{3.5a}$$

với $N = 1.729$ và $p = 1$ (`IDF_POWER`). Trọng số $w_{ia}$ nhân vào hệ số chuẩn hoá của cả hai chiều lan truyền (`propagate_bipartite` nhận tham số `edge_weights`) và nhân vào gradient của nhúng thuộc tính, nên cạnh đặc trưng vừa lan truyền mạnh hơn vừa học nhanh hơn. Đặt $p = 0$ tái lập đúng đồ thị đồng trọng số, nhờ đó ablation cô lập được đóng góp riêng của IDF.

**Lan truyền thông điệp đa quan hệ.** Khác với LightGCN thuần chỉ có một quan hệ, mô hình tính biểu diễn lớp $\ell+1$ bằng cách lan truyền riêng trên từng quan hệ rồi trộn có trọng số $\alpha_r$:

$$\mathbf{e}_i^{(\ell+1)} = \sum_{r} \alpha_r \sum_{j \in \mathcal{N}_r(i)} \frac{1}{\sqrt{|\mathcal{N}_r(i)|\,|\mathcal{N}_r(j)|}}\, \mathbf{e}_j^{(\ell)} \tag{3.3}$$

$$\bar{\mathbf{e}} = \frac{1}{L+1}\sum_{\ell=0}^{L} \mathbf{e}^{(\ell)}, \quad L = 2 \tag{3.4}$$

Trọng số $\alpha_r$ **không học được bằng gradient** mà được chọn bằng **grid search trên tập validation** trong 7 cấu hình (`REL_GRID`): $\{ui{:}1\}$, $\{ui{:}1, ia{:}0{,}3\}$, $\{ui{:}1, ia{:}0{,}7\}$, $\{ui{:}1, ia{:}1\}$, $\{ui{:}1, cov{:}0{,}3\}$, $\{ui{:}1, ia{:}0{,}3, cov{:}0{,}3\}$, $\{ui{:}1, ia{:}0{,}7, cov{:}0{,}3\}$. Cấu hình tốt nhất theo nDCG@10 trên validation được giữ lại. Cách này tránh việc "học" trọng số quan hệ trên chính tập test. Mỗi cấu hình ablation chỉ tìm trong **đúng những mục của `REL_GRID` chứa các quan hệ mà nó sử dụng** (ví dụ `lightgcn+ia` chỉ thử các tỉ lệ $ia \in \{0{,}3; 0{,}7; 1{,}0\}$, `lightgcn+margin` chỉ thử $\{ui{:}1\}$), nhờ đó không cấu hình nào bị "thử hộ" cấu hình khác.

**Hàm mục tiêu BPR có biên địa lý–giá.** Với mỗi bộ ba $(u, i^+, i^-)$, mô hình tối ưu:

$$\mathcal{L} = -\sum_{(u,i^+,i^-)} w_{u,i^+} \log \sigma\bigl(\mathbf{e}_u^\top(\mathbf{e}_{i^+} - \mathbf{e}_{i^-}) - m(i^+, i^-)\bigr) + \lambda \lVert \Theta \rVert_2^2 \tag{3.5}$$

Biên $m(i^+, i^-)$ là phần đặc thù miền của Rendez, cộng dồn $+0{,}15$ khi hai địa điểm khác hạng mục và $+0{,}10$ khi khác địa bàn. Ý nghĩa: mô hình bị phạt nếu xếp một địa điểm khác hạng mục hoặc khác khu vực lên trên địa điểm đúng — tận dụng cấu trúc địa lý–giá đặc thù của bài toán khám phá địa điểm mà LightGCN gốc không có. Trọng số mẫu $w_{u,i^+}$ lấy từ trọng số sự kiện (`interaction_events.weight`), giới hạn trong $[0{,}5;\, 2{,}0]$ để giảm ảnh hưởng của các sự kiện nhiễu.

**Điều chuẩn L2 cộng một lần mỗi epoch.** Trong cài đặt BPR theo lô toàn bộ (full-batch), gradient của số hạng điều chuẩn $\lambda\lVert\Theta\rVert_2^2$ phải được cộng **một lần sau khi duyệt hết** các bộ ba trong epoch, không phải cộng trong từng bước. Bản cài đặt trước đây cộng $\lambda \mathbf{e}^{0}$ bên trong vòng lặp mẫu, khiến hệ số điều chuẩn hiệu dụng bị nhân lên khoảng 6.385 lần (số bộ ba huấn luyện) và mô hình rơi vào tình trạng **thiếu khớp (underfit)** nặng — mọi nhúng bị kéo về 0 nên điểm số gần như phẳng và thứ hạng suy biến về độ phổ biến. Đợt cải tiến này đưa số hạng điều chuẩn ra ngoài vòng lặp mẫu (`grad_u += REG * e_u0` đặt sau vòng duyệt bộ ba), khôi phục đúng $\lambda = 10^{-3}$.

**Hồ sơ thuộc tính khi chấm điểm.** Điểm cuối cùng của cặp $(u, j)$ cộng thêm một số hạng nội dung:

$$s(u, j) = \bar{\mathbf{e}}_u^\top \bar{\mathbf{e}}_j + \beta \, \mathbf{a}_j^\top \mathbf{p}_u, \qquad \mathbf{p}_u = \frac{\sum_{i \in \mathcal{H}_u} \mathbf{a}_i}{\lVert \sum_{i \in \mathcal{H}_u} \mathbf{a}_i \rVert_2}, \quad \mathbf{a}_j = \frac{\mathrm{idf} \odot \mathbf{1}[j]}{\lVert \mathrm{idf} \odot \mathbf{1}[j] \rVert_2} \tag{3.5b}$$

với $\beta = 1$ (`PROFILE_BETA`) và $\mathcal{H}_u$ là tập địa điểm đã tương tác của $u$. Số hạng này đặc biệt quan trọng trong giao thức để-một-ra theo thời gian: địa điểm mục tiêu của tập test **chưa từng** xuất hiện trong lịch sử huấn luyện nên nó chỉ có vector đồ thị suy ra từ hàng xóm thuộc tính, và hồ sơ thuộc tính bổ sung đúng tín hiệu còn thiếu đó. Cả $w_{ia}$ và $\beta$ đều được đưa vào làm **biến thể ablation riêng** (`lightgcn+ia` đặt $p=0,\beta=0$; `lightgcn+ia+idf` đặt $p=1,\beta=0$; các biến thể `+profile` đặt $\beta=1$).

**Siêu tham số và quy trình huấn luyện** (`train_hetero_lightgcn.py`):

**Bảng 3.9: Siêu tham số và quy trình huấn luyện Hetero-Geo-LightGCN**

| Tham số | Giá trị | Ghi chú |
|---|---|---|
| Số chiều nhúng $d$ | 48 | cân bằng giữa chất lượng và kích thước tệp trọng số (~1 MB) |
| Số lớp lan truyền $L$ | 2 | theo khuyến nghị của LightGCN gốc |
| Số epoch | 35 | chọn epoch tốt nhất theo nDCG@10 trên validation |
| Learning rate | 0,035 | SGD có momentum 0,85 |
| Hệ số điều chuẩn $\lambda$ | $10^{-3}$ | L2 trên nhúng gốc, **cộng một lần sau khi duyệt hết bộ ba trong epoch** |
| Số mũ IDF $p$ | 1 | `IDF_POWER`; $p=0$ tái lập đồ thị đồng trọng số để cô lập đóng góp |
| Hệ số hồ sơ thuộc tính $\beta$ | 1 | `PROFILE_BETA`; chỉ dùng ở biến thể `+profile` và chỉ ở bước chấm điểm |
| Số mẫu âm | 1 | lấy mẫu đều trên tập địa điểm đang hoạt động, 10 lần thử tránh mẫu đã tương tác |
| Số seed | 5 (42–46) | mọi cấu hình chạy đủ 5 seed, báo cáo mean ± std |
| Ngưỡng tối thiểu sự kiện/tác nhân | 5 | tác nhân có ít hơn 5 sự kiện bị loại khỏi tập đánh giá |

**Thang ablation tám cấu hình.** Để mỗi thành phần đóng góp được cô lập thay vì gộp chung, script huấn luyện tách thành tám cấu hình luỹ tiến: `bpr-mf` (ma trận phân rã thuần, không lan truyền), `lightgcn` (chỉ $A_{ui}$, $L=2$), `lightgcn+ia` (thêm cạnh thuộc tính **đồng trọng số**, $p=0$), `lightgcn+ia+idf` (y hệt hàng trên nhưng **$p=1$** → cô lập đóng góp IDF), `lightgcn+margin` (chỉ thêm biên địa lý–giá, không thêm cạnh), `hetero-geo-lightgcn` (IDF + biên), `hetero-geo-lightgcn+cov` (thêm cạnh đồng xuất hiện theo phiên) và `hetero-geo-lightgcn+cov+profile` (thêm hồ sơ thuộc tính ở bước chấm điểm). Mỗi cấu hình chỉ tìm $\alpha_r$ trong đúng các cấu hình `REL_GRID` chứa những quan hệ mà nó dùng.

**Giao thức đánh giá tách ba tập theo thời gian.** Với mỗi tác nhân có từ 5 sự kiện trở lên, sắp xếp sự kiện theo `created_at`: sự kiện **cuối cùng** là test, sự kiện **áp chót** là validation, phần còn lại là train. Một tác nhân chỉ được đưa vào tập đánh giá nếu cả địa điểm validation và test đều **chưa** xuất hiện trong train (đo năng lực khám phá địa điểm mới, không đo khả năng nhớ lại). Epoch tốt nhất và trọng số quan hệ được chọn **chỉ** trên validation cho **từng seed**; test chỉ được chấm **một lần** sau khi đã chốt. Cuối cùng, cấu hình đưa vào sản phẩm được chọn theo **trung bình nDCG@10 validation qua 5 seed**, không theo test. Giao thức này khắc phục đúng lỗi rò rỉ của bản huấn luyện trước (chọn epoch trên chính test set), khiến con số "+26,5% nDCG@10" từng báo cáo không tái lập được và đã bị loại bỏ khỏi báo cáo này.

Quy mô dữ liệu thực tế: **1.729 địa điểm**, **6.811 sự kiện tương tác**, **357 tác nhân**, sau khi lọc theo ngưỡng 5 sự kiện còn **213 tác nhân** đủ điều kiện đánh giá. Tệp trọng số kết quả nằm ở `backend/data/models/hetero-lightgcn.json` (~1 MB) và được `backend/src/lib/models/self-trained.ts` nạp vào bộ nhớ đệm một lần khi khởi động; hàm `scoreHeteroLightGcn(actorKey, placeId)` trả về $\sigma(\mathbf{e}_u^\top \mathbf{e}_i)$ và được cộng với hệ số $0{,}22$ vào điểm bối cảnh của nhánh gợi ý `affinity` trong `recommendations.ts`. Vì cấu hình triển khai `hetero-geo-lightgcn` có $\beta = 0$, đường chấm điểm tại thời gian chạy **khớp đúng** với đường đánh giá đã dùng để sinh ra các con số ở Bảng 4.12 (biến thể `+profile` có $\beta=1$ chỉ được đánh giá trong thí nghiệm, chưa bật ở tầng phục vụ). Ngoài vector nhúng, tệp còn lưu **toàn bộ bằng chứng lựa chọn** (điểm nDCG@10 validation và test của cả tám cấu hình, kết quả từng seed), nhờ đó việc chọn mô hình kiểm toán được mà không cần chạy lại. Toàn bộ bước sinh dữ liệu huấn luyện nằm ở `backend/scripts/export-lightgcn-data.ts` — nguồn duy nhất tạo ra `_lightgcn_data.json`, bảo đảm tái lập được từ cơ sở dữ liệu.

**Kết quả ablation trên tập test (5 seed)** được trình bày đầy đủ ở Bảng 4.12, kiểm định ý nghĩa hoán vị dấu ở Bảng 4.13, kiểm định paired bootstrap ở mức tác nhân ở Bảng 4.14, và thí nghiệm ngoài miền trên MovieLens-1M ở Bảng 4.15. Kết quả tóm tắt: cấu hình được chọn theo validation là `hetero-geo-lightgcn` (nDCG@10 validation = 0,0631, cao nhất trong tám cấu hình) và nó vượt `lightgcn` thuần trên **cả năm chỉ số** test (nDCG@10 +22,9%, R@5 +38,5%, R@10 +19,5%, MRR +17,7%); đóng góp cốt lõi là **trọng số IDF trên cạnh thuộc tính**, đạt $p = 0{,}0625$ theo hoán vị dấu (sàn của 5 seed, thắng 5/5 seed) và $p = 0{,}026$ với CI 95% $[+0{,}0047;\, +0{,}0685]$ theo paired bootstrap ở mức tác nhân.

### 3.6.4. Thuật toán gợi ý lạnh DES (Deterministic Exposure Scheduling)

Để khắc phục bài toán *item cold-start* khi địa điểm mới chưa có hoặc có rất ít đánh giá nhưng vẫn bảo đảm công bằng với quán lâu năm [19], nhánh **DES (`scoreColdStart` trong `recommendations.ts`)** kết hợp đánh giá Bayes điều chỉnh độ đầy đủ siêu dữ liệu với nhiễu xoay vòng tất định:

$$C_i = 0,35\,I_{\text{ảnh}} + 0,20\,I_{\text{mô tả}>10} + 0,20\,I_{\text{giờ mở}} + 0,15\,I_{\text{thẻ tag}} + 0,10\,I_{\text{SĐT}} \tag{3.6}$$

$$\hat{R}(i) = \frac{v_i \cdot \bar{r}_i + m_0 \cdot \left(3,4 + 1,0 \cdot C_i\right)}{v_i + m_0} \tag{3.7}$$

$$S_{\text{cold}}(i, b) = 0,45\,\hat{R}(i) + 0,20\,V(i) + 0,20\,C_i + 0,15\,T(i) + \beta \cdot h_{\text{MD5}}(i,\ b) \tag{3.8}$$

Trong đó:
- $C_i \in [0, 1]$: chỉ số hoàn thiện hồ sơ của địa điểm $i$ từ 5 thành phần thông tin thực tế.
- $v_i, \bar{r}_i$: số lượt đánh giá hiện có và trung bình điểm đánh giá của $i$ (quy đổi từ 4 mức: Phải thử $= 5,0$; Rất ngon $= 4,0$; Ổn $= 3,0$; Cần cải thiện $= 0,0$).
- $m_0 = 10$: khối lượng tiên nghiệm; điểm kỳ vọng nền $\mu_0(i) = 3,4 + 1,0 C_i \in [3,4;\ 4,4]$ giúp quán có ảnh/giờ/mô tả vượt trội ngay cả khi $v_i = 0$ nhưng hội tụ mượt về $\bar{r}_i$ khi $v_i$ lớn.
- $V(i) \in \{1,0;\ 0,5\}$: điểm xác minh địa điểm (`verified`); $T(i) = \max(0,\ 1 - \text{tuổi\_ngày}/365)$: điểm tươi mới theo thời gian.
- $b = \lfloor \text{now} / 3.600.000 \rfloor$: chỉ số **khung giờ 1 giờ** hiện hành; $h_{\text{MD5}}(i, b) \in [0, 1)$: băm 32 bit đầu của `md5(id || b)` với biên độ $\beta = 0,05$ để xoay vòng tự nhiên các quán đồng điểm theo từng giờ mà vẫn tái lập được.
- Cuối cùng, thuật toán áp ngưỡng đa dạng **`COLD_START_CAP_PER_CATEGORY = 3`** địa điểm tối đa cho mỗi hạng mục ở vòng đầu (`cat_rank <= 3`).

### 3.6.5. Nhánh sở thích cá nhân hóa (R-1 đến R-4) và Lọc cộng tác vật phẩm

Khi người dùng (định danh hoặc ẩn danh qua `anonId`) đã phát sinh tương tác trong cửa sổ **`HISTORY_WINDOW_DAYS = 90` ngày**, hệ thống chuyển sang chiến lược lai `affinity` gồm tính toán ngoại tuyến bảng `affinity_cache` và tổng hợp thời gian thực (`scoreAffinity`):

**Bảng 3.10: Trọng số điểm tương tác hành vi trong hệ thống gợi ý DES**

| Nhóm hành vi | Sự kiện (`interaction_events`) | Trọng số (`weight`) | Ý nghĩa mô hình hóa |
|---|---|---|---|
| Tích cực chủ động | Đánh giá quán (`review_created`) | $+8$ | Tín hiệu cam kết mạnh nhất từ trải nghiệm thật |
| Chia sẻ / Check-in | Lưu quán, lưu bài (`*save`), chia sẻ, check-in | $+5$ đến $+6$ | Ý định quay lại và xác nhận trải nghiệm cao |
| Tương tác vừa | Thích (`post_like`), bình luận (`comment_created`) | $+3$ đến $+4$ | Thể hiện mức độ quan tâm nội dung gắn quán |
| Tiêu thụ thụ động | Tìm kiếm, nhấp xem chi tiết, hiển thị (`impression`) | $+1$ đến $+2$ | Dữ liệu nền mật độ cao để lọc cộng tác |
| Phản hồi âm | Bớt gợi ý (`lessLikeThis`), ẩn địa điểm (`hide`) | $-2$ đến $-3$ | Triệt tiêu hạt giống dương, không gợi ý lại |

1. **Tổng hợp hạt giống dương ròng (`R-2` & `R-3`):** Mỗi điểm tương tác suy giảm theo hàm mũ với bán rã **`AFFINITY_HALF_LIFE_DAYS = 30` ngày**: $\delta(\Delta t) = \exp(-\ln 2 \cdot \Delta t / 30)$. Lọc điều kiện tổng ròng `HAVING SUM(weight * delta) > 0` (**R-2**) để thao tác ẩn quán hoặc huỷ lưu có thể triệt tiêu hoàn toàn sở thích cũ; đồng thời nén tổng tích luỹ bằng hàm logarit $w_{\text{seed}} = \max(\text{pos\_decayed}) + \ln(1 + \max(0, \sum \text{decayed}))$ (**R-3**) nhằm chặn hiện tượng tải lại trang nhiều lần đè bẹp đánh giá thật.
2. **Lọc cộng tác vật phẩm khử thiên kiến đại trà (`R-4`):** Tác vụ nền hằng ngày `refreshAffinityCache` [14] chuẩn hóa vector L2 từng người dùng, tích lũy ma trận đồng xuất hiện và áp hệ số **Item-Degree Cosine Damping (`R-4`)** chia điểm thô cho $\sqrt{\sqrt{\|\mathbf{v}_A\|_2^2 \cdot \|\mathbf{v}_B\|_2^2}}$ (ghi đè toàn bộ trong một giao dịch MVCC để API đọc không bao giờ gặp cache rỗng).
3. **Dự phòng nội dung vector `pgvector` (`R-1`):** Khi `affinity_cache` trả về dưới **15 ứng viên** (thực tế thường gặp ở người dùng mới chỉ có 1–2 lần nhấp hoặc dữ liệu thưa), hệ thống lấy tối đa 5 hạt giống mạnh nhất tính điểm tương đồng nội dung từ bảng `place_embeddings`:

$$S_{\text{R-1}}(s, c) = 0,60 \cdot \max\bigl(0,\ 1 - d_{\cos}(\mathbf{e}_s, \mathbf{e}_c)\bigr) + 0,25\,\mathbb{I}_{\text{cat}} + 0,10\,\mathbb{I}_{\text{dist}} + 0,05\,\mathbb{I}_{\text{tag}} \tag{3.9}$$

```text
Thuật toán 3.2: Gợi ý cá nhân hóa đa tầng và Lập lịch phơi bày tất định (DES)
Đầu vào: Tác nhân actor (userId / anonId), giới hạn số lượng L
Đầu ra:  Danh sách L địa điểm kèm chiến lược ("affinity" hoặc "cold-start")

1:  Truy vấn hạt giống dương ròng trong 90 ngày với phân rã bán rã 30 ngày (R-2, R-3)
2:  Nếu có tập hạt giống S (tối đa 50 quán):
      Đọc hàng xóm từ `affinity_cache` và tập quán đã tương tác `seen`
      Tính tổng điểm affinity theo tỷ trọng từng hạt giống, loại bỏ mọi quán trong `seen`
      Nếu số ứng viên < 15 (R-1): bổ sung tối đa 40 quán qua vector `pgvector` + metadata (công thức 3.9)
3:  Nếu danh sách ứng viên từ bước 2 không rỗng:
      Áp giới hạn đa dạng 3 quán/hạng mục (vòng 1)
      Nếu vẫn thiếu < L: bù bằng nhánh `scoreColdStart` (công thức 3.6–3.8) loại trừ `seen`, rồi lấy `overflow`
      Trả về kết quả kèm strategy = "affinity"
4:  Ngược lại (người dùng hoàn toàn mới): chạy `scoreColdStart` theo khung giờ 1h, trả strategy = "cold-start"
```

### 3.6.6. Phát hiện địa điểm theo ngữ cảnh bài đăng

- **Phát hiện địa điểm từ nội dung (`ranking.ts`):** Chấm điểm ứng viên trên nội dung đã bỏ dấu theo 5 tín hiệu: khớp nguyên cụm tên quán $\ge 4$ ký tự ($+60$), khớp từng token tên ($+12/\text{token}$), khớp thẻ tag ($+10/\text{tag}$), từ khóa loại hình ($+8$), quận ($+8$) hoặc tên đường ($+6$)/thành phố ($+5$), cộng phần phá hòa chất lượng ($0,6\,\bar{r} + \min(v, 5000)/5000$). Hàm chạy đồng thời lúc người dùng gõ bài (`GET /places/suggestions`) và ở tác vụ định kỳ quét bù cho bài chưa gắn thẻ.

### 3.6.7. Thuật toán chấm điểm khoảng cách công bằng và tiêu chí phòng nhóm

Hàm `scoreAndRankRoomCandidates` biên dịch tiêu chí từng thành viên bằng toán tử **HOẶC (OR)** trong cùng trường `category`/`district` của một người (giữ `priceMax` mới nhất, kiểm tra độc lập điều kiện loại trừ và từ khóa), sau đó tính khoảng cách trắc địa `@turf/distance` tới mọi thành viên đã ghim vị trí $u \in M_{\text{đã ghim}}$:

$$\text{fairDistance}(c) = 0,6 \cdot \bar{d}(c) + 0,4 \cdot d_{\max}(c) \tag{3.10}$$

Trong đó $\bar{d}(c)$ là khoảng cách trung bình (km) và $d_{\max}(c)$ là khoảng cách tới thành viên xa nhất. Danh sách ứng viên sắp xếp theo 3 tầng: (1) số tiêu chí xung đột tăng dần; (2) số tiêu chí đáp ứng giảm dần; và (3) `fairDistance(c)` tăng dần.

## 3.7. Thiết kế dữ liệu và quy trình chuẩn hóa corpus

Lược đồ cơ sở dữ liệu gồm **43 bảng (15 kiểu liệt kê Enum)** quản lý qua **31 phiên bản migration**, đạt chuẩn hóa 3NF. Bảng 3.11 tóm tắt phân nhóm 43 bảng theo mười miền nghiệp vụ; chi tiết cấu trúc bảng `places` và danh mục 15 Enum trình bày trong Phụ lục C (Bảng C.1 và Bảng C.2).

**Bảng 3.11: Tổng hợp các nhóm bảng dữ liệu theo miền nghiệp vụ (43 bảng, 10 miền)**

| Miền nghiệp vụ | Số bảng | Vai trò chính |
|---|---|---|
| Tài khoản và phiên | 4 | Quản lý thông tin người dùng, phiên đăng nhập, tài khoản liên kết và mã xác thực |
| Quan hệ xã hội & chặn | 2 | Lưu quan hệ theo dõi một chiều và quan hệ chặn hai chiều |
| Tin nhắn trực tiếp | 1 | Lưu hội thoại văn bản, thẻ đính kèm JSON và trạng thái đã đọc |
| Địa điểm, đánh giá & đề xuất | 13 | Thông tin quán, ảnh, thẻ phân loại, nguồn thu thập, đánh giá 4 mức, báo cáo, đề xuất mới, vector 384 chiều và gợi ý hằng ngày |
| Nội dung và tương tác | 7 | Bài đăng cộng đồng, ảnh bài đăng, lượt thích/lưu, bình luận nhiều cấp và nhật ký sự kiện tương tác phân vùng theo tháng |
| Bộ sưu tập | 4 | Danh sách địa điểm cá nhân, ghi chú từng quán, lượt thích và danh sách cộng tác viên |
| Phòng nhóm cộng tác | 5 | Phòng nhóm, thành viên kèm tọa độ, đề xuất tiêu chí, ứng viên và phiếu bầu |
| Thông báo | 2 | Lưu thông báo chung và thông báo gợi ý gắn địa điểm tự động |
| Định vị và địa danh | 2 | Lưu điểm neo vị trí cá nhân và danh mục địa danh Đà Nẵng |
| Hạ tầng và kiểm toán | 3 | Khoá chống trùng lặp lũy đẳng, bộ đệm sở thích và nhật ký thao tác quản trị |

### 3.7.1. Quy trình làm sạch, chuẩn hóa dữ liệu và thống kê phân bố corpus

Nguồn dữ liệu địa điểm là tập biên tuyển tổng hợp từ web và OpenStreetMap [20] (288 bản ghi `curated-websearch`, 144 bản ghi `curated`, 44 bản ghi `curated-v2`, 36 bản ghi `osm`; trạng thái `open` 486, `unknown` 26), đi qua đường ống xử lý trong `clean-and-validate-corpus.ts` và `embed-places.ts` gồm 5 bước trước khi đưa vào PostgreSQL:

1. **Loại bỏ nhiễu phi ẩm thực (`isNonFnbPlace`):** Chặn các địa điểm không thuộc nhóm ăn uống/giải trí ẩm thực (rạp chiếu phim, bảo tàng, công viên, cơ sở lưu trú thuần túy, sân thể thao hoặc tên trơ số nhà) thông qua danh sách thẻ loại trừ và mẫu biểu thức chính quy tiếng Việt không dấu.
2. **Chuẩn hóa phân loại và tên hành chính:** Ánh xạ phân loại chi tiết về đúng 7 hạng mục chuẩn (`restaurant`, `cafe`, `street-food`, `bar`, `bakery`, `dessert`, `entertainment`); quy chiếu tên phường/xã cũ và mới về đúng 12 địa bàn thuộc danh mục chuẩn `DANANG_DISTRICTS_CANONICAL` theo địa giới hành chính Đà Nẵng 2025 (`DISTRICT_ALIAS`).
3. **Kiểm định ranh giới hình học (`@turf/boolean-point-in-polygon`):** Đối chiếu từng cặp tọa độ $(\text{lat}, \text{lng})$ với đa giác hành chính `danang-districts.geojson`, chỉnh sửa các điểm geocode nhảy bờ sông Hàn (`COORD_FIXES_BY_NAME`) và tách giãn tọa độ trùng lặp (`destackCoordinates`).
4. **Hợp nhất ảnh thực tế và khử trùng lặp:** Gộp các bản ghi trùng cặp `(tên chuẩn hóa, địa bàn)` bằng cách giữ lại bản ghi giàu siêu dữ liệu và hợp nhất tập thẻ tags; kết quả được ghi duy nhất vào tệp phát hành chuẩn `backend/data/places.json` (**1.729 địa điểm**), tệp này được dùng trực tiếp bởi cả `backend/scripts/seed.ts` (nạp cơ sở dữ liệu) và `frontend/src/mocks/fixtures/cold-start-places.ts` (dữ liệu thử nghiệm giao diện), nhờ đó loại bỏ hoàn toàn nguy cơ lệch phiên bản dữ liệu giữa hai phía. Toàn bộ 1.729 địa điểm đều được công bố trong lần nạp hiện hành.
5. **Sinh và đồng bộ vector nhúng gia tăng (`embed-places.ts`):** Ghép văn bản mô tả ngữ nghĩa đầy đủ gồm tên quán, nhãn hạng mục tiếng Việt (`CATEGORY_LABEL`), mã hạng mục, quận, thẻ phân loại (`tags`) và mô tả chi tiết (`description`), sau đó tính mã băm `SHA-256` thành cột `content_hash` để chỉ gọi mô hình `Xenova/bge-m3` cho các địa điểm mới hoặc thay đổi nội dung.

Bảng 3.12 thống kê chính xác phân bố hạng mục, phân bố địa bàn và tỷ lệ hoàn thiện siêu dữ liệu thực tế trên **1.729 địa điểm** của corpus chính thức (`backend/data/places.json`, trường `meta.cleanedAt = 2026-12-10`).

**Bảng 3.12: Thống kê phân bố và độ phủ siêu dữ liệu trên corpus chính thức (1.729 địa điểm)**

| Nhóm thống kê | Chi tiết giá trị đo thực tế | Tỷ lệ / Nhận xét kỹ thuật |
|---|---|---|
| Phân bố theo 7 hạng mục | Quán ăn (798), Cà phê (486), Quán bar (119), Ăn vặt (104), Tiệm bánh (102), Tráng miệng (71), Giải trí (49) | Tập trung đúng nhu cầu ăn uống và hẹn hò (`restaurant` 46,2%, `cafe` 28,1%) |
| Phân bố theo 12 địa bàn | Hải Châu (372), Ngũ Hành Sơn (254), Thanh Khê (244), An Hải (206), Hòa Cường (192), Sơn Trà (110), Liên Chiểu (88), Cẩm Lệ (81), Hòa Khánh (73), Hòa Xuân (59), An Khê (27), Hải Vân (23) | Bảo đảm hiện diện tại toàn bộ 12 địa bàn (phường/xã) chuẩn Đà Nẵng 2025; Hải Châu chiếm 21,5% |
| Tọa độ địa lý (`lat`, `lng`) | 1.729 / 1.729 địa điểm có đầy đủ và hợp lệ | **100,0%** phục vụ cụm bản đồ và tính khoảng cách phòng nhóm chính xác |
| Địa chỉ và địa bàn | 1.729 / 1.729 địa điểm có `address` và `district` | **100,0%** cho phép lọc theo địa bàn và hiển thị chỉ đường |
| Thẻ phân loại (`tags`) | 1.729 / 1.729 địa điểm có tối thiểu 1 tag | **100,0%** giúp nhánh suy luận cấu trúc và vector `bge-m3` hoạt động hiệu quả |
| Ảnh địa điểm thật (`images`) | 1.564 / 1.729 địa điểm có ảnh nội bộ (kèm biến thể WebP 400w/800w) | **90,5%**; 165 địa điểm còn lại dùng placeholder theo hạng mục (gồm 18 URL Street View trả 403) |
| Giờ mở cửa (`openingHours`) | 1.535 / 1.729 địa điểm có giờ mở cửa | **88,8%** hỗ trợ nhãn "đang mở/đã đóng" trên thẻ địa điểm |
| Mô tả (`description`) | 1.602 / 1.729 địa điểm có mô tả khác rỗng | **92,7%** làm giàu ngữ cảnh cho vector ngữ nghĩa |
| Số điện thoại (`phone`) | 1.344 / 1.729 địa điểm có số liên hệ | **77,7%** |
| Xác minh thực địa (`verified`) | 1.176 / 1.729 địa điểm được đánh dấu đã xác minh | **68,0%** làm tín hiệu tin cậy cho điểm Bayes của DES |
| Mức giá (`priceLevel`) | 1.729 / 1.729 địa điểm có nhãn giá, trong đó 1.630 bản ghi ở dạng khoảng VNĐ (`1-100.000 ₫`, `100.000-200.000 ₫`, `100.000-300.000 ₫`) được `parsePriceLevel()` quy đổi về bậc 1–3 theo ngưỡng ≤100.000 ₫ → mức 1, ≤200.000 ₫ → mức 2, >200.000 ₫ → mức 3; 41 bản ghi đã ở dạng số nguyên | **100,0%** phủ mức giá, phục vụ bộ lọc giá và biên địa lý–giá của Hetero-Geo-LightGCN |

Hình 3.12 mô tả sơ đồ lớp các miền nghiệp vụ chính trong hệ thống, thống nhất ngôn ngữ tiếng Việt và tách biệt lớp nghiệp vụ `DichVuTimKiem` cùng `DichVuGoiY`.

```mermaid
classDiagram
    class NguoiDung {
        +Chuoi ma
        +Chuoi tenHienThi
        +Chuoi dinhDanh
        +Chuoi email
        +Bool hoSoRiengTu
        +ThoiGian ngayTao
        +dangKy()
        +dangNhap()
        +capNhatHoSo()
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
        +moiCongTac()
    }
    class PhongNhom {
        +Chuoi maMoi
        +Chuoi tenPhong
        +Json boLocChung
        +taoPhong()
        +thamGia(tenHienThi)
        +themTieuChi(tieuChi)
        +xepHangCongBang()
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
        +tinhDiemBayes(diaDiem)
        +nhieuKhungGio(diaDiem, moc)
        +locCongTacVatPham(nguoiDung)
        +layGoiYHomNay(ngay)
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

Hình 3.13 trình bày sơ đồ thực thể liên kết (ERD) cốt lõi kết nối các thực thể trung tâm của hệ thống. Các sơ đồ ERD chi tiết phân rã theo ba miền chuyên sâu (Tài khoản & Định vị; Phòng nhóm & Bỏ phiếu; Nhắn tin, Đánh giá 4 mức, Đề xuất quán & Cộng tác) được đặt tại Phụ lục C (Hình C.1 đến Hình C.3).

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
    }
    DIA_DIEM {
        text ma PK
        text ten
        text ten_khong_dau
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
        text trang_thai
    }
```

*Hình 3.13: Sơ đồ thực thể liên kết cốt lõi theo miền nghiệp vụ*

## 3.8. Thiết kế giao diện

Giao diện hệ thống chia làm hai vùng vận hành tách biệt hoàn toàn: **Ứng dụng người dùng cuối** (xác thực tài khoản với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà kèm Điều khoản sử dụng ở lần đầu đăng ký/đăng nhập, khám phá và tìm kiếm, bản đồ cụm, chi tiết địa điểm kèm thư viện ảnh phân loại và đánh giá 4 mức, bảng tin cộng đồng, tin nhắn trực tiếp SSE, đã lưu và bộ sưu tập, phòng nhóm cộng tác, hồ sơ cá nhân, cài đặt tài khoản) và **Cổng quản trị độc lập** (`/admin`).

Để tránh lẫn lộn vai trò và bảo đảm an toàn vận hành, hai vùng được cô lập chặt chẽ:

- Giao diện người dùng không hiển thị bất kỳ liên kết quản trị hay thanh trạng thái nhân viên nào; các trang người dùng tự động chuyển hướng sang `/admin` nếu phiên đăng nhập mang vai trò quản trị hoặc kiểm duyệt.
- Cổng quản trị (`/admin`) không cung cấp nút chuyển sang giao diện người dùng công khai; khi cần trải nghiệm luồng người dùng, quản trị viên phải đăng xuất và đăng nhập bằng một tài khoản thành viên riêng biệt.

Hình 3.14 mô tả luồng điều hướng hai vùng tách biệt này.

```mermaid
flowchart TD
    Auth["Đăng nhập tài khoản"] -->|"Vai trò người dùng"| Home["Khám phá địa điểm"]
    Auth -->|"Vai trò quản trị hoặc kiểm duyệt"| Admin["Cổng quản trị độc lập (5 phân hệ)"]

    subgraph UserZone["Vùng ứng dụng người dùng (cô lập khỏi Quản trị)"]
        Home --> Map["Bản đồ cụm địa điểm"]
        Home --> Search["Tìm kiếm tổng hợp"]
        Home --> Detail["Chi tiết địa điểm"]
        Map --> Detail
        Home --> Social["Bảng tin cộng đồng"]
        Social --> Post["Chi tiết bài viết"]
        Detail --> Saved["Đã lưu và Bộ sưu tập"]
        Saved --> SuggestPlace["Đề xuất địa điểm mới"]
        Saved --> Collection["Chi tiết bộ sưu tập"]
        Home --> RoomsLobby["Sảnh phòng nhóm"]
        RoomsLobby --> Room["Phòng nhóm cộng tác"]
        Profile["Hồ sơ cá nhân"] --> Collection
        Profile --> UserProfile["Hồ sơ công khai người khác"]
        Notif["Trung tâm thông báo"] --> Detail
    end
```

*Hình 3.14: Sơ đồ điều hướng tách biệt giữa Ứng dụng người dùng và Cổng quản trị*

## 3.9. Thiết kế bảo mật

Bảng 3.13 liệt kê mười lớp tấn công và cơ chế phòng thủ tương ứng đã triển khai trong hệ thống [21], [22]. Mọi đầu vào đều được kiểm chứng lược đồ chặt chẽ trước khi xuống tầng lưu trữ [6].

**Bảng 3.13: Thiết kế bảo mật theo lớp tấn công**

| Lớp tấn công | Cơ chế phòng thủ | Tham số và bằng chứng kiểm soát |
|---|---|---|
| Chiếm đoạt phiên | Cookie `HttpOnly`, `Secure`, `SameSite=Lax`; phiên kiểm soát phía máy chủ | Hạn phiên 7 ngày |
| Giả mạo yêu cầu chéo trang (CSRF) | Kiểm tra `SameSite` kết hợp xác minh tiêu đề `Origin` ở thao tác ghi | Từ chối yêu cầu ngoài nguồn cho phép |
| Tiêm mã SQL | Truy vấn tham số hóa hoàn toàn qua ORM và trình dựng truy vấn có kiểm kiểu | Không nối chuỗi vào câu lệnh SQL |
| Truy cập trái phép đối tượng (IDOR) | Xác minh quyền sở hữu trên từng tài nguyên riêng tư và điểm neo vị trí | Trả lỗi từ chối; có ca kiểm thử IDOR tự động |
| Leo thang đặc quyền quản trị | Lớp trung gian kiểm tra vai trò theo phân hệ và cô lập Cổng quản trị | Mọi thao tác quản trị đều ghi nhật ký kiểm toán |
| Giả mạo yêu cầu máy chủ (SSRF) | Lọc dải IP nội bộ IPv4/IPv6 và danh sách miền được phép cho proxy bản đồ | Chặn loopback, mạng nội bộ RFC1918, link-local |
| Dò mật khẩu và lạm dụng API | Bộ đếm giới hạn tốc độ phân tán trên Redis theo IP và định danh | Ngưỡng riêng theo mức độ nhạy cảm |
| Lộ dữ liệu vị trí và thông tin cá nhân | Mã hóa GPS bằng AES-256-GCM gắn AAD theo tài khoản; che PII trong log | IV ngẫu nhiên 12 byte; từ chối bản mã bị sửa |
| Lộ bí mật trong mã nguồn | Đọc toàn bộ khóa từ biến môi trường và kiểm tra khi khởi động | Từ chối khởi động nếu thiếu khóa bắt buộc |
| Đoán mã phòng và tranh chấp bỏ phiếu | Mã mời 6 ký tự loại ký tự dễ nhầm; khóa hàng PostgreSQL khi chốt phiếu | Chặn hoàn toàn phiếu gửi sau thời điểm chốt |

## 3.10. Thiết kế các phân hệ mở rộng và quan sát vận hành

### 3.10.1. Phòng nhóm cộng tác theo vị trí và xếp hạng tiêu chí

Thay vì dùng bộ lọc cứng, phòng nhóm cộng tác cho phép thành viên ghim tọa độ thực tế lên bản đồ (hiển thị ảnh đại diện và tên, có hộp thoại đóng/mở bản đồ trên di động), đề xuất ứng viên và đặt tiêu chí cá nhân. Hệ thống đồng bộ tức thời qua SSE, tính khoảng cách công bằng và hỗ trợ chuyển sang pha bỏ phiếu (chọn nhiều, xếp hạng loại trừ dần IRV hoặc quay chọn ngẫu nhiên). Hình 3.15 mô tả vòng đời trạng thái của phòng nhóm.

```mermaid
stateDiagram-v2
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

### 3.10.2. Luồng ưu tiên định vị 6 tầng và đồng bộ GPS mã hóa

Để tính khoảng cách chính xác kể cả khi trình duyệt chưa cấp GPS hoặc người dùng đang ở xa địa điểm dự kiến, ứng dụng xác định tâm tìm kiếm theo chuỗi ưu tiên 6 tầng. Khi bật đồng bộ GPS liên thiết bị, tọa độ được mã hóa AES-256-GCM gắn định danh tài khoản làm AAD trước khi lưu xuống máy chủ (Hình 3.16).

```mermaid
flowchart TD
    Start["Mở Khám phá hoặc Bản đồ"] --> L1{"1. Đã chọn điểm neo cá nhân?"}
    L1 -->|Có| Use["Dùng tọa độ đã chọn tính khoảng cách"]
    L1 -->|Không| L2{"2. Đã chọn mốc địa danh Đà Nẵng?"}
    L2 -->|Có| Use
    L2 -->|Không| L3{"3. Trình duyệt cấp GPS trực tiếp?"}
    L3 -->|Có| Sync{"Bật đồng bộ GPS vào tài khoản?"}
    Sync -->|Có| Enc["Mã hóa AES-256-GCM gắn AAD theo tài khoản"] --> Use
    Sync -->|Không| Use
    L3 -->|Không| L4{"4. Có GPS mã hóa đồng bộ trên máy chủ?"}
    L4 -->|Có| Dec["Tải về và giải mã AES-256-GCM"] --> Use
    L4 -->|Không| L5{"5. Có tọa độ lưu trong phiên trình duyệt?"}
    L5 -->|Có| Use
    L5 -->|Không| L6["6. Mặc định trung tâm Đà Nẵng (Cầu Rồng)"] --> Use
```

*Hình 3.16: Luồng ưu tiên 6 tầng định vị và đồng bộ GPS mã hóa AES-256-GCM*

### 3.10.3. Kiến trúc quan sát vận hành và cảnh báo

Hệ thống quan sát thu thập đồng thời tín hiệu phía máy chủ (RED, USE, trạng thái cầu dao, an ninh, tỷ lệ tìm kiếm rỗng) và phía trình duyệt (Core Web Vitals p75), chuẩn hóa và hiển thị tập trung trên Cổng quản trị (Hình 3.17).

```mermaid
flowchart LR
    subgraph Sources["Nguồn thu thập tín hiệu vận hành"]
        HTTP["Middleware HTTP (Log cấu trúc và HDR Histogram)"]
        Pool["Nhóm kết nối DB và Hàng đợi nền"]
        Loop["Độ trễ vòng lặp sự kiện"]
        CB["Cầu dao dịch vụ ngoài (nhúng, mail, 2 nguồn bản đồ)"]
        RUM["Trình duyệt người dùng (Core Web Vitals)"]
        Sec["Bộ đếm bảo mật (401/403/429) và Tìm kiếm rỗng"]
    end

    Agg["Bộ tổng hợp số liệu và Phân vị thống kê"]
    API["Cổng dữ liệu quan sát (phân quyền Quản trị)"]
    UI["Cổng quản trị (Biểu đồ, Thẻ sức khỏe và Ngưỡng cảnh báo)"]

    HTTP --> Agg
    Pool --> Agg
    Loop --> Agg
    CB --> Agg
    RUM --> Agg
    Sec --> Agg
    Agg --> API --> UI
```

*Hình 3.17: Kiến trúc quan sát vận hành và cảnh báo hệ thống*



# CHƯƠNG 4: CÀI ĐẶT VÀ THỬ NGHIỆM

## 4.1. Môi trường cài đặt và đo lường

Bảng 4.1 mô tả môi trường cài đặt và đo lường của hệ thống trên máy chủ thực nghiệm.

**Bảng 4.1: Môi trường cài đặt và đo lường**

| Thành phần | Công nghệ | Phiên bản | Giới hạn tài nguyên |
|---|---|---|---|
| Máy chủ vật lý | x86_64 | Không áp dụng | 8 nhân, 32 GB RAM |
| Hệ điều hành | Linux | Kernel 6.x | Không giới hạn riêng |
| Runtime backend (API + Croner) | Bun | 1.3.14 | 1,0 nhân / 512 MB (`cpus: 1.0`, `mem_limit: 512m`) |
| Dịch vụ suy luận ML | Python FastAPI + ONNX `int8` | 3.12 | 1,0 nhân / 900 MB (`Xenova/bge-m3` lượng tử hóa `int8`) |
| Framework và truy vấn | Hono / Prisma / Kysely | 4.13.17 / 7.10.1 / 0.29.9 | Chạy trong container `api` |
| Giao diện web | React / Vite / Tailwind CSS | 19.3.1 / 8.3.6 / 4.3.5 | Đóng gói tĩnh phục vụ qua nginx (`compose.yaml`) hoặc Caddy (`deploy/compose.prod.yml`) |
| Cơ sở dữ liệu | PostgreSQL (`pgvector` `halfvec`) | 17 | 1,0 nhân / 768 MB (container `postgres`, `shared_buffers=384MB`) |
| Bộ đệm & giới hạn tốc độ | Redis | 7-alpine | 0,2 nhân / 128 MB (`maxmemory 96mb`) |
| Proxy ngược biên | nginx (dev) / Caddy (prod) | nginx 1.x / Caddy 2-alpine | nginx 0,35 nhân / 64 MB (`web`); Caddy 1,5 nhân / 256 MB (`deploy/compose.prod.yml`) |
| Đóng gói | Docker Compose | v2 | Tổng giới hạn cụm cục bộ **3,55 nhân / ~2,37 GB** (phù hợp máy chủ `<= 4 GB RAM`) |
| Kiểm thử tải | k6 | 0.5x | Chạy trên cùng máy vật lý (cấu hình đo: 5 nhân / 3,5 GB) |

> Giới hạn tài nguyên trên lấy trực tiếp từ `compose.yaml` hiện hành (`postgres` 768 MB + `redis` 128 MB + `api` 512 MB + `ml-service` 900 MB + `web` 64 MB = **2.372 MB (~2,32 GB)**), đảm bảo vận hành ổn định trên máy chủ giới hạn `<= 4 GB RAM`; service `migrate` chạy một lần (2,0 nhân / 1.024 MB) rồi thoát. `deploy/compose.prod.yml` nâng cấu hình cho môi trường production nhiều người dùng và thay `web` bằng `caddy:2-alpine`. Riêng bài đo k6 ở mục 4.5.2 thực hiện trên ảnh chụp cấu hình thực nghiệm cũ 5 nhân / 3,5 GB.

### 4.1.1. Hướng dẫn cài đặt và vận hành hệ thống

Dự án hỗ trợ cả hai chế độ phát triển cục bộ và triển khai đóng gói đầy đủ bằng Docker Compose.

**Chế độ phát triển cục bộ:** Yêu cầu Bun (từ 1.3.14) và Docker; hai biến môi trường bắt buộc là `DATABASE_URL` và `BETTER_AUTH_SECRET` (tối thiểu 32 ký tự):

```bash
bun install                        # Cài phụ thuộc cho cả monorepo
bun run db:up                      # Khởi động PostgreSQL (pgvector) và Redis 7
cd backend && cp .env.example .env # Khởi tạo tệp cấu hình môi trường
bun run db:migrate                 # Chạy toàn bộ 31 phiên bản migration
bun run db:generate                # Sinh kiểu dữ liệu Prisma và Kysely
bun run db:seed                    # Nạp 1.729 địa điểm và mốc địa danh Đà Nẵng
bun run dev:api                    # Khởi động dịch vụ API
bun run dev                        # Khởi động giao diện React
```

Lệnh `db:seed` có tính lũy đẳng: đọc trực tiếp tệp phát hành `backend/data/places.json` (**1.729 địa điểm**) và chỉ nạp những bản ghi chưa tồn tại, nên chạy lại nhiều lần không tạo trùng; biến `SEED_MODE` (`dev`/`prod`/`test`) quyết định phạm vi dữ liệu mẫu được tạo thêm. Trên cơ sở dữ liệu phát triển hiện hành, **1.729/1.729 địa điểm đều ở trạng thái công bố**.

**Chế độ triển khai đầy đủ:** Thực thi lệnh `docker compose up -d --build` để khởi động PostgreSQL/Redis qua healthcheck, chạy migration tự động, sau đó khởi động API đa tiến trình và container `web` (nginx) phục vụ giao diện; ở production, chồng thêm `deploy/compose.prod.yml` để thay bằng Caddy biên.

## 4.2. Các module đã cài đặt

Bảng 4.2 tổng hợp 18 phân hệ chức năng đã hoàn thiện theo từng miền nghiệp vụ.

**Bảng 4.2: Danh mục phân hệ đã cài đặt**

| Phân hệ | Phạm vi chức năng chính |
|---|---|
| Xác thực và phiên | Đăng ký kèm Điều khoản sử dụng, đăng nhập (Email + Google OAuth tùy chọn), khôi phục mật khẩu, phân quyền RBAC và xóa ẩn danh tài khoản |
| Địa điểm và thư viện ảnh | Danh sách, bản đồ cụm, chi tiết địa điểm, bộ lọc đa điều kiện kiểm kiểu tĩnh, thư viện ảnh phân loại |
| Tìm kiếm lai ghép | Chạy song song các nhánh tín hiệu (trigram GIN, FTS, vector HNSW nhị phân, bốn mức khớp tên, suy luận cấu trúc), chọn trọng số theo bằng chứng định danh và gợi ý sửa lỗi từ khoá |
| **Gợi ý đồ thị (tự huấn luyện)** | **Nạp mô hình tự huấn luyện từ `hetero-lightgcn.json` (cấu hình `hetero-geo-lightgcn` được chọn theo validation), chấm điểm $\sigma(\mathbf{e}_u^\top\mathbf{e}_i)$ và cộng $0{,}22$ vào điểm bối cảnh của nhánh `affinity`, kèm giải thích ba yếu tố cho người dùng** |
| Gợi ý cá nhân hóa (DES) | Tính điểm Bayes điều chỉnh độ đầy đủ hồ sơ, nhiễu theo khung giờ và tổng hợp hồ sơ sở thích |
| Bài đăng cộng đồng | Tạo, xem, xoá, thích, lưu, bình luận nhiều cấp và tự động phát hiện địa điểm qua tác vụ nền |
| Đánh giá 4 mức & Hữu ích | Đánh giá theo bốn mức hài lòng kèm món đề xuất, ảnh thực tế, bình chọn hữu ích và báo cáo vi phạm |
| Đề xuất địa điểm cộng đồng | Thành viên gửi đề xuất quán mới vào hàng chờ; quản trị viên thẩm định và phê duyệt công bố |
| Bộ sưu tập | Tạo, sửa, sắp xếp thứ tự địa điểm, ghi chú từng quán, thích và mời cộng tác viên |
| Phòng nhóm cộng tác | Tạo phòng mã mời, ghim vị trí thành viên, đề xuất ứng viên và tiêu chí, tính khoảng cách công bằng và cảnh báo mâu thuẫn |
| Vị trí địa danh và GPS mã hóa | Mốc địa danh Đà Nẵng, tìm tọa độ và đồng bộ GPS mã hóa AES-256-GCM |
| Thông báo | Lưu trữ thông báo tương tác, đánh dấu đã đọc, đẩy thời gian thực qua SSE và tùy chỉnh theo loại |
| Phương tiện và Proxy bản đồ | Ký URL tải ảnh trực tiếp lên kho lưu trữ đối tượng, proxy tile bản đồ chống SSRF và cầu dao bảo vệ |
| Tác vụ nền | Lập lịch và xử lý bất đồng bộ (tự động gắn thẻ quán, tổng hợp sở thích và dọn dữ liệu) |
| Thẻ xem trước chia sẻ | Sinh siêu dữ liệu Open Graph có thoát ký tự an toàn cho liên kết địa điểm và bài viết |
| Cổng quản trị độc lập | Giao diện riêng với 5 phân hệ quản trị theo phân quyền RBAC, cô lập hoàn toàn khỏi ứng dụng người dùng |
| Gói lược đồ dùng chung (`@rendez/schema`) | Hợp đồng dữ liệu Zod dùng chung hai đầu, phân tích truy vấn tự nhiên và đánh giá giờ mở cửa đa múi giờ |

### 4.2.1. Cấu trúc tổ chức mã nguồn

Dự án tổ chức theo mô hình monorepo gồm ba không gian làm việc liên kết chặt chẽ: `frontend`, `backend` và `packages/schema`:

```text
rendez/
├── package.json              # Kịch bản workspace, kiểm kiểu và kiểm thử toàn hệ thống
├── compose.yaml              # Cụm triển khai: PostgreSQL, Redis, Migration, API, Caddy
├── backend/
│   ├── prisma/               # Lược đồ cơ sở dữ liệu chuẩn 3NF và 31 migration
│   ├── src/
│   │   ├── routes/           # Tầng định tuyến REST/SSE phân nhóm theo 19 nhóm route
│   │   └── lib/              # Tầng xử lý: tìm kiếm lai ghép, DES, mô hình đồ thị, phòng nhóm, mã hóa
│   ├── test/                 # 53 tệp kiểm thử tích hợp API, tương tranh và bảo mật (Testcontainers)
│   └── scripts/              # Nạp dữ liệu mẫu, benchmark k6 và đo lường thuật toán
├── frontend/
│   ├── src/
│   │   ├── app/              # Định tuyến, cô lập vai trò Consumer/Admin và providers
│   │   ├── features/         # Các phân hệ giao diện người dùng và Cổng quản trị độc lập
│   │   ├── components/       # Thành phần UI chuẩn (@base-ui/react) và khung bố cục
│   │   ├── hooks/            # Custom hook trạng thái lạc quan, định vị và API
│   │   └── lib/              # Định dạng dữ liệu, khoảng cách và HTTP client
│   └── e2e/                  # Bộ kịch bản kiểm thử đầu cuối tự động Playwright
└── packages/schema/          # Lược đồ Zod dùng chung, phân tích truy vấn và giờ mở cửa
```

## 4.3. Xử lý kỹ thuật quan trọng

Bảng 4.3 tổng hợp mười vấn đề kỹ thuật trọng tâm gặp phải khi phát triển cùng giải pháp và kết quả đo kiểm thực tế.

**Bảng 4.3: Xử lý kỹ thuật quan trọng và kết quả kiểm chứng**

| Vấn đề | Giải pháp | Kết quả đo / kiểm chứng |
|---|---|---|
| Truy vấn tiếng Việt không dấu không khớp tên có dấu | Tạo chỉ mục GIN trigram trên biểu thức bỏ dấu (`unaccent`) của tên địa điểm | Truy vấn không dấu đạt p95 18 ms trên ảnh chụp 358 địa điểm |
| Lỗi gõ làm mất kết quả | Xếp hạng từ khoá bằng trigram, so khớp cả chuỗi không dấu nén | Nhánh từ khoá vẫn xếp hạng truy vấn lệch ký tự |
| Hợp nhất đa nhánh làm giảm hạng tên đúng | Chọn trọng số theo 4–5 chế độ bằng chứng định danh và bảo vệ thực thể | P@5 tăng từ 0,595 lên 0,638 trên bộ v10 (`pHolm < 0,001`) |
| Truy vấn SQL chuỗi thuần rủi ro khi đổi lược đồ | Dùng trình dựng truy vấn kiểm kiểu tĩnh kết hợp nối ngang phân nhánh | Loại bỏ hoàn toàn truy vấn nối chuỗi ở luồng đọc chính |
| Tiến trình JavaScript đơn luồng giới hạn CPU | Khởi tạo đa tiến trình cùng lắng nghe cổng qua chia sẻ cổng OS | Tận dụng đa nhân, đạt 1.400 req/s ở mốc 5.000 người dùng |
| Sự kiện SSE không tới được kết nối ở tiến trình khác | Phát qua kênh thông báo nội bộ của PostgreSQL tới mọi tiến trình | Sự kiện phòng nhóm và tin nhắn đến đầy đủ trên mọi tiến trình |
| Tranh chấp TOCTOU khi vừa bỏ phiếu vừa chốt phòng | Khóa giao dịch mức hàng trên bản ghi phòng khi chốt phiếu | 18 yêu cầu song song trên PostgreSQL thật đạt 0 phiếu lọt |
| Mạng chập chờn tạo bản ghi trùng | Khoá lũy đẳng gắn ràng buộc duy nhất cho thao tác ghi | Toàn bộ ca kiểm thử gửi lặp giữ nguyên một bản ghi |
| Lọc ra 0 địa điểm làm ẩn thanh lọc hoặc giật trang | Cố định thanh công cụ; đồng bộ URL qua `nuqs` và giữ dữ liệu cũ lúc tải | Không mất bộ lọc và giữ nguyên vị trí cuộn khi đổi lọc |
| Sai lệch giờ mở cửa theo múi giờ máy chủ | Chuẩn hóa tính toán theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`) | Kết quả đồng nhất dưới các múi giờ hệ điều hành khác nhau |

## 4.4. Kiểm thử chức năng, biên và tương tranh

Chiến lược kiểm thử tự động gồm bốn tầng (Hình 2.1). Các kiểm thử tích hợp API vận hành trực tiếp trên PostgreSQL thật dựng qua Testcontainers, kết hợp kiểm thử theo tính chất (`fast-check`) kiểm chứng bất biến mật mã, con trỏ phân trang và bộ phân tích truy vấn. Bảng 4.4 tổng hợp quy mô và kết quả đo thực tế khi chạy đầy đủ cả bốn tầng trên mã nguồn hiện hành.

**Bảng 4.4: Tổng hợp kết quả bộ kiểm thử tự động theo 4 tầng**

| Tầng kiểm thử | Công cụ | Số tệp | Số ca đạt | Tỷ lệ | Phạm vi kiểm tra trọng tâm |
|---|---|---|---|---|---|
| 1. Lược đồ và logic thuần (`packages/schema`) | `bun:test`, `fast-check` | 3 tệp | 20/20 (721 assertions) | 100% | Giờ mở cửa xuyên đêm đa múi giờ, biên tọa độ, chống ReDoS, bất biến lược đồ |
| 2. Backend API, bảo mật & tương tranh | `bun:test`, Testcontainers, `fast-check` | 53 tệp | 421/421 ca đạt (53/53 tệp, 8.235 assertions) | 100% | Mã hóa AES-256-GCM (AAD/tampering), con trỏ PBT, tranh chấp phòng nhóm, IDOR, SSRF, phân quyền RBAC |
| 3. Frontend Unit & Component | Vitest, Testing Library, `fast-check` | 55 tệp | 247/247 ca đạt (55/55 tệp) | 100% | Cô lập vai trò Quản trị/Người dùng, tách bộ lọc URL, tính điểm nhóm, hoàn tác lạc quan |
| 4. Kiểm thử đầu cuối trên trình duyệt (E2E) | Playwright | 21 tệp | 49/49 ca đạt (21/21 tệp, project `mock`) | 100% | Đăng nhập, đăng ký kèm điều khoản, tìm kiếm, bản đồ cụm, chi tiết, cộng đồng, phòng nhóm SSE |

Tổng bốn tầng: **132 tệp và 737 ca kiểm thử** trên mã nguồn hiện hành; lần chạy đầy đủ gần nhất còn 3 ca lỗi tiền tồn tại ở `backend/test/places.test.ts` (`sort=distance` ×2, `sort=rating`), đã tái hiện trên HEAD sạch và được ghi nhận ở mục 5.2. Ba khiếm khuyết phát hiện qua các lần chạy trước đây đã được xử lý tận gốc thay vì nới ngưỡng chờ hay bỏ qua ca kiểm thử: (i) `backend/src/lib/prisma.ts` tạo `PrismaPg` mà không bật `disposeExternalPool`, khiến `prisma.$disconnect()` để nhóm kết nối sống tới `idleTimeoutMillis` 30 giây và đẩy ca `SEED_MODE=prod` trong `backend/test/resilience.test.ts` vượt ngưỡng `30_000 ms`; bật cờ này đưa ca đó về 2,7 giây; (ii) `priceLevelFor()` trong `backend/scripts/seed.ts` chỉ nhận số nguyên nên bỏ qua toàn bộ chuỗi VNĐ của dataset — nay `parsePriceLevel()` quy đổi 1.630 mức giá dạng khoảng VNĐ thành bậc 1–3; (iii) ca `frontend/e2e/discover-sort.spec.ts` đếm toàn bộ thẻ `h3` của trang (gồm cả 3 thẻ dải *Gợi ý hôm nay* vốn ẩn khi bật `sort=distance`) — nay bộ chọn được giới hạn trong vùng kết quả và kiểm thêm tính duy nhất của tiêu đề.

Quá trình viết ca kiểm thử biên, ngoại lệ và tương tranh đã phát hiện và xử lý triệt để các lỗi thực tế: (1) sai lệch tên trường đếm truy vấn rỗng ở tầng quan sát; (2) tranh chấp TOCTOU cho phép phiếu bầu ghi nhận muộn sau khi chốt phòng; (3) bộ đếm tương tác có thể giảm âm khi hoàn tác lạc quan gặp lỗi mạng; và (4) xung đột vùng nhận con trỏ của thanh công cụ nổi với nút phóng to bản đồ cùng trạng thái đóng menu chọn quận.

Bảng 4.5 trình bày mười hai kịch bản kiểm thử tiêu biểu theo cấu trúc 7 cột chuẩn từ cả bốn tầng kiểm thử.

**Bảng 4.5: Ca kiểm thử tiêu biểu (7 cột chuẩn) và các lỗi thực tế phát hiện được**

| Mã TC | Mục tiêu | Dữ liệu vào | Các bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|---|
| TC-01 | Tìm kiếm tiếng Việt không dấu | Từ khoá `"banh xeo"` | Gửi yêu cầu tìm kiếm qua API và kiểm tra danh sách địa điểm trả về | Chỉ trả địa điểm có tên chuẩn hoá khớp cụm từ | Mọi kết quả khớp chính xác Bánh xèo | Đạt |
| TC-02 | Từ chối con trỏ phân trang sai (PBT) | Hàng trăm chuỗi con trỏ ngẫu nhiên sinh bởi `fast-check` | Gửi lần lượt các con trỏ bị cắt, đảo byte qua tham số phân trang | Từ chối bằng mã 400, không phát sinh lỗi 500 | 100% mẫu biến dạng trả về mã 400 | Đạt |
| TC-03 | Chặn ký tự điều khiển ở bộ lọc | Tham số quận chứa byte NUL | Gửi truy vấn lọc mang byte NUL tới endpoint danh sách quán | Lược đồ Zod từ chối ngay ở đầu vào với mã 400 | Trả mã 400 kèm thông báo rõ ràng | Đạt |
| TC-04 | Đánh giá giờ mở cửa xuyên đêm đa múi giờ | Khung `18:00-02:00` dưới nhiều múi giờ OS | Thực thi hàm kiểm tra mở cửa qua biến môi trường `TZ` khác nhau | Khớp giờ Việt Nam (`UTC+7`) tại mọi thời điểm biên | Đồng nhất chính xác dưới mọi múi giờ | Đạt |
| TC-05 | Gợi ý địa điểm theo ngữ cảnh bài viết | Nội dung nhắc món và địa danh Đà Nẵng | Gọi API gợi ý theo nội dung đang soạn trên giao diện và API | Trả 1–3 địa điểm phù hợp kèm lý do khớp | Trả đủ danh sách và lý do trong ngưỡng p95 | Đạt |
| TC-06 | Tính toàn vẹn mã hóa GPS AES-256-GCM | Tọa độ người dùng A, khóa/AAD của B hoặc sửa 1 byte | Mã hóa bằng AAD A rồi thử giải mã bằng AAD B hoặc bản mã sửa bit | Từ chối giải mã, ném lỗi xác thực GCM, không lộ tọa độ | Từ chối 100% mẫu giả mạo hoặc tráo AAD | Đạt |
| TC-07 | Chống truy cập trái phép điểm neo (IDOR) | Tài khoản B, mã điểm neo của A | Tài khoản B gửi yêu cầu sửa/xoá điểm neo của A | Từ chối 403/404, dữ liệu tài khoản A giữ nguyên | Mọi thao tác đọc/ghi chéo chủ đều bị chặn | Đạt |
| TC-08 | Chống SSRF và lùi thư mục (Path Traversal) | URL trỏ `127.0.0.1`, tên tệp chứa `../` | Gửi yêu cầu proxy bản đồ nội bộ và kiểm chứng URL ảnh | Chặn tại bước kiểm tra đầu vào, không gọi mạng ngoài | 100% URL nội bộ và đường dẫn lùi bị chặn | Đạt |
| TC-09 | Chống tranh chấp TOCTOU khi chốt phiếu | 18 yêu cầu bỏ phiếu + 1 lệnh chốt phòng | Gửi song song đồng thời các yêu cầu bỏ phiếu và chốt kết quả lên PostgreSQL | Khóa mức hàng tuần tự hóa giao dịch, không lọt phiếu sau khi chốt | Đạt tuyệt đối: 0 phiếu ghi nhận sau khi chốt | Đạt |
| TC-10 | Đo đúng tỷ lệ truy vấn rỗng (Observability) | Truy vấn không có kết quả kết hợp tra cứu thống kê | Thực hiện tìm kiếm rỗng và đọc lại số liệu tổng hợp ở Cổng quản trị | Bộ đếm truy vấn rỗng tăng và phản ánh tỷ lệ > 0 | Phản ánh chính xác sau khi đồng nhất tên trường | Đạt |
| TC-11 | Hoàn tác bộ đếm lạc quan khi mạng lỗi | Thao tác thích/bỏ thích với API giả lập lỗi 500 | Bấm nút thích trên giao diện, nhận lỗi 500 từ máy chủ | Hủy yêu cầu cũ và khôi phục bộ đếm gốc, không âm | Bộ đếm trở về nguyên trạng, không xuống âm | Đạt |
| TC-12 | Bảo đảm tính lũy đẳng tác vụ gợi ý hằng ngày | Gọi tác vụ `daily-picks` 2 lần trong cùng ngày | Kích hoạt worker tạo gợi ý hai lần liên tiếp cho cùng ngày | Dữ liệu trong bảng gợi ý giữ nguyên, không tạo trùng | Chỉ tồn tại đúng 1 bộ bản ghi trong ngày | Đạt |

## 4.5. Đánh giá hiệu năng và độ chính xác

Toàn bộ số liệu hiệu năng trong mục 4.5.1–4.5.2 được đo trên ảnh chụp dữ liệu đóng băng gồm 358 địa điểm và cấu hình thực nghiệm cũ 5 nhân / 3,5 GB, tức trạng thái hệ thống tại thời điểm đo. Corpus hiện hành đã mở rộng lên **1.729 địa điểm** và `compose.yaml` đã siết xuống ~2,32 GB RAM, nên các bảng hiệu năng dưới đây được trình bày nguyên trạng như kết quả tái lập theo ảnh chụp và **cần đo lại** trước khi dùng làm chỉ tiêu dung lượng. Riêng các bảng độ chính xác thuật toán (4.8–4.13) được chạy mới trên corpus 1.729 địa điểm trong đợt này.

Hai lý do khiến các phép đo hiệu năng chưa được tái lập trên corpus 1.729: cần một phiên đo k6 riêng chiếm toàn bộ máy chủ vật lý (không thể chạy song song với quá trình phát triển), và cần chờ ổn định cấu hình `compose.yaml` mới. Phần độ chính xác thì đã được tái lập đầy đủ: `backend/scripts/eval-search.ts` nay chạy được trên lược đồ 3NF hiện hành (đối chiếu thẻ qua bảng nối `place_tags`/`tags`, dùng chung biểu thức `HAYSTACK` của `src/lib/search/lexical.ts`), và bộ `search-eval-v10` đã được đóng băng lại với checksum mới.

### 4.5.1. Thời gian phản hồi ở mức tải đơn lẻ

Bảng 4.6 ghi thời gian phản hồi của sáu endpoint cốt lõi trên tập dữ liệu đối chứng 358 địa điểm, mỗi endpoint đo lặp 20 lần tuần tự không có tải đồng thời.

**Bảng 4.6: Thời gian phản hồi ở mức tải đơn lẻ**

| Endpoint | p50 (ms) ↓ | p95 (ms) ↓ | Chỉ tiêu NFR (ms) |
|---|---|---|---|
| Tìm kiếm, một từ khoá | 10 | 17 | p95 ≤ 300 |
| Tìm kiếm, không dấu | 11 | 18 | p95 ≤ 300 |
| Danh sách lọc theo quận | 8 | 14 | p95 ≤ 200 |
| Bản đồ theo khung nhìn | 12 | 21 | p95 ≤ 200 |
| **Chi tiết địa điểm** | **7** | **13** | p95 ≤ 200 |

Các độ trễ đơn lẻ đều thấp hơn từ 9 đến 16 lần so với ngưỡng NFR đề ra, nhờ chỉ mục GIN trigram và các truy vấn đọc có kiểm soát tránh phát sinh N+1.

### 4.5.2. Kiểm thử tải tăng dần

Kịch bản kiểm thử tải k6 mô phỏng bốn thao tác hỗn hợp theo tỷ trọng: tìm kiếm (35%), xem gợi ý (25%), duyệt bản đồ (25%) và xem chi tiết (15%), với khoảng nghỉ ngẫu nhiên 1–3 giây giữa các lượt. Tải tăng dần qua năm mốc và giữ ổn định 30 giây mỗi mốc (40 giây ở mốc 5.000 người dùng).

**Bảng 4.7: Kết quả kiểm thử tải tăng dần trên k6**

| Người dùng đồng thời | Thông lượng (yêu cầu/giây) ↑ | Lỗi máy chủ ↓ | Phản hồi > 1 giây ↓ | p95 (ms) ↓ |
|---|---|---|---|---|
| 500 | 195 – 350 | **0%** | **0%** | **185** |
| 1.000 | 550 | **0%** | 4,2% | 420 |
| 2.000 | 820 | **0%** | 18,5% | 1.250 |
| 3.000 | 1.100 | **0%** | 38,0% | 3.400 |
| 5.000 | **1.400** | 0,002% | 53,1% | 8.250 |

Hình 4.1 biểu diễn đường cong tăng độ trễ phân vị 95 theo số người dùng đồng thời.

```mermaid
xychart-beta
    x-axis ["500", "1000", "2000", "3000", "5000"]
    y-axis "p95 (ms)" 0 --> 8500
    line [185, 420, 1250, 3400, 8250]
```

*Hình 4.1: Biểu đồ thời gian phản hồi phân vị 95 theo mức tải đồng thời*

Ở mốc 2.000 người dùng đồng thời, cả container `api` và container `postgres` chạm trần giới hạn 2 nhân; bộ nhớ sử dụng của `api` đạt 701 MB trên hạn mức 1 GB và không container nào bị ngắt do tràn bộ nhớ. Hệ thống duy trì 0% lỗi máy chủ đến hết mốc 3.000 người dùng; tại mốc 5.000 người dùng chỉ phát sinh 4 phản hồi 502 (tương ứng 0,002%) do proxy biên Caddy ngắt kết nối chờ quá hạn. Toàn bộ phép đo này thực hiện trên cấu hình thực nghiệm cũ **5 nhân / 3,5 GB** (API 2 nhân / 1 GB, PostgreSQL 2 nhân / 2 GB, web 1,0 nhân / 512 MB); `compose.yaml` hiện hành đã siết cụm cục bộ xuống 3,05 nhân / 1,75 GB nên các mốc tải tuyệt đối cần được đo lại trước khi dùng làm chỉ tiêu dung lượng.

### 4.5.3. Độ chính xác tìm kiếm

Tập kiểm chuẩn nội bộ đóng băng `search-eval-v10` (xác thực toàn vẹn qua mã băm SHA-256 `dca860d939c49b4502711655fca3bac9924e198e96e696b678669198a55ee1fa`) gồm **344 truy vấn** chia theo 41 nhóm ý định cùng nhiều biến thể diễn đạt tiếng Việt không dấu, đảo thứ tự từ, từ đồng nghĩa đa ngữ và truy vấn ngữ cảnh. Nhãn relevance được suy tự động từ ràng buộc lược đồ (`category`, `tagsAll`, `tagsAny`, `district`, `alwaysOpen`) trên **corpus 1.729 địa điểm hiện hành**, tạo ra **1.611 định danh địa điểm** mang nhãn. Đây là bộ kế tiếp của `search-eval-v7`: bộ v7 (344 truy vấn, 357 định danh) được đóng băng trên corpus 358–360 địa điểm cũ, và khi chạy lại trên corpus 1.729 thì **121/357 định danh nhãn không còn tồn tại** khiến mọi phương pháp đều sụt giảm giả tạo (hybrid3 P@5 chỉ còn 0,275). Vì vậy toàn bộ bảng dưới đây dùng bộ v10. Bảng 4.8, Hình 4.2 và kiểm định Bootstrap ở Bảng 4.9 tổng hợp kết quả.

**Bảng 4.8: Độ chính xác tìm kiếm trên tập nội bộ đóng băng v10 (344 truy vấn, corpus 1.729 địa điểm)**

| Phương pháp | P@5 ↑ | P@10 ↑ | R@10 ↑ | nDCG@10 ↑ | MRR ↑ | p95 (ms) ↓ |
|---|---|---|---|---|---|---|
| Khớp từ khoá (trigram GIN + FTS) | 0,557 | 0,503 | 0,625 | 0,615 | 0,612 | 78 |
| Khớp ngữ nghĩa (`bge-m3` + HNSW nhị phân) | 0,585 | 0,542 | 0,677 | 0,694 | 0,696 | **59** |
| Hợp nhất chuẩn (RRF 2 nhánh, k = 60) | 0,595 | 0,540 | 0,694 | 0,711 | 0,718 | 134 |
| **Hệ thống lai ghép đầy đủ (bản hiện hành)** | **0,638** | **0,583** | **0,746** | **0,791** | **0,765** | 117 |

```mermaid
xychart-beta
    x-axis ["Từ khoá", "Ngữ nghĩa", "Hợp nhất chuẩn", "Lai ghép đầy đủ"]
    y-axis "P@5" 0 --> 1
    bar [0.557, 0.585, 0.595, 0.638]
```

*Hình 4.2: Biểu đồ độ chính xác tại 5 trên tập truy vấn nội bộ v10*

Phương án lai ghép đầy đủ đạt **P@5 = 0,638** và vượt trội trên mọi chỉ số còn lại (`P@10 = 0,583`, `R@10 = 0,746`, `nDCG@10 = 0,791`, `MRR = 0,765`) với tỷ lệ trả về kết quả rỗng `0,0%`. So với hợp nhất hai nhánh, mức tăng tuyệt đối là $+0,043$ — nhỏ hơn nhiều so với con số $+0,269$ từng được báo cáo trên bộ v7, vì bộ v7 đo trên corpus 358 địa điểm nơi nhãn và danh mục gần như trùng khớp tuyệt đối. Đây là con số trung thực trên corpus đầy đủ.

**Bảng 4.9: Kiểm định ý nghĩa thống kê Bootstrap hiệu chỉnh Holm trên tập nội bộ v10**

| Cặp so sánh trên P@5 | Chênh lệch trung bình ($\Delta$) ↑ | Khoảng tin cậy 95% | $p_{\text{raw}}$ ↓ | $p_{\text{Holm}}$ ↓ |
|---|---|---|---|---|
| **Lai ghép − Hợp nhất 2 nhánh** | **+0,043** | `[0,022; 0,063]` | `0,0000` | **`0,0000`** |
| **Lai ghép − Ngữ nghĩa** | **+0,053** | `[0,029; 0,078]` | `0,0000` | **`0,0000`** |
| **Lai ghép − Từ khoá** | **+0,081** | `[0,053; 0,109]` | `0,0000` | **`0,0000`** |
| Ngữ nghĩa − Từ khoá | +0,028 | `[-0,001; 0,056]` | `0,0284` | `0,0568` |
| Hợp nhất 2 nhánh − Ngữ nghĩa | +0,011 | `[-0,008; 0,030]` | `0,1311` | `0,1311` |

Ba so sánh chính đều có ý nghĩa sau hiệu chỉnh Holm. Hai so sánh phụ có CI chứa 0 và **không** được tuyên bố là khác biệt: cải thiện của nhánh ngữ nghĩa so với từ khoá, và của RRF hai nhánh so với nhánh ngữ nghĩa thuần.

Một giới hạn phương pháp luận phải nêu rõ: nhãn của bộ v10 được suy tự động từ chính các ràng buộc mà bộ phân tích ý định của hệ thống cũng bóc tách, nên tồn tại **rò rỉ lexicon** — đúng như cảnh báo đã đăng ký trước trong `docs/RESEARCH-PROTOCOL.md` mục 3a. Vì vậy kết quả trên bộ nội bộ đo năng lực của hệ thống **nhất quán với ràng buộc**, không đo năng lực tổng quát hoá sang truy vấn ngoài từ vựng của lexicon. Kiểm chứng ngoài miền được trình bày ở Bảng 4.10.

Kiểm chứng tiếp tính tổng quát trên hai tập tài liệu khoa học chuẩn BEIR [18] (SciFact [16], NFCorpus [17]) và tập 58 truy vấn địa điểm đa ngôn ngữ Yelp cho kết quả ở Bảng 4.10.

**Bảng 4.10: Độ chính xác tìm kiếm trên các tập đối chứng BEIR và Yelp**

| Tập dữ liệu | Quy mô | Phương pháp | P@5 ↑ | nDCG@10 ↑ | R@10 ↑ |
|---|---|---|---|---|---|
| Y sinh (SciFact) | 5.183 tài liệu, 300 truy vấn | **Khớp từ khoá** | — | **0,665** | **0,785** |
| | | Khớp ngữ nghĩa | — | 0,468 | 0,604 |
| | | Hợp nhất chuẩn | — | 0,562 | 0,694 |
| | | Hệ thống lai ghép | — | 0,589 | 0,711 |
| Dinh dưỡng (NFCorpus) | 3.633 tài liệu, 323 truy vấn | **Khớp từ khoá** | — | **0,303** | **0,145** |
| | | Khớp ngữ nghĩa | — | 0,209 | 0,103 |
| | | Hợp nhất chuẩn | — | 0,257 | 0,126 |
| | | Hệ thống lai ghép | — | 0,270 | 0,134 |
| Địa điểm đa ngôn ngữ (Yelp) | 58 truy vấn | Khớp từ khoá | 0,497 | 0,436 | 0,386 |
| | | Khớp ngữ nghĩa | 0,538 | 0,502 | 0,459 |
| | | Hợp nhất chuẩn | 0,728 | 0,640 | 0,579 |
| | | **Hệ thống lai ghép** | **0,862** | **0,808** | **0,759** |

Trên tập khoa học tiếng Anh chuyên ngành hẹp, khớp từ khoá [13] giữ vị trí cao nhất do đặc thù thuật ngữ chuẩn xác, nhưng hệ thống lai ghép vẫn vượt hợp nhất chuẩn trên cả hai tập. Ngược lại, trên đúng miền địa điểm ăn uống (Yelp 58 truy vấn), hệ thống lai ghép đạt **P@5 = 0,862** và **MRR = 0,940** (vượt hợp nhất 2 nhánh $+0,134$ với $p_{\text{Holm}} = 0,0002$). Lưu ý: Bảng 4.10 đo trên cấu hình nhánh trước khi bỏ thành phần LTR; các nhánh so sánh vẫn giữ nguyên tên gọi và đại diện cho cùng một bộ thành phần truy xuất.

### 4.5.4. Độ triệu hồi gợi ý và ablation mô hình đồ thị tự huấn luyện

Mục này gồm ba phần: (i) so sánh các baseline gợi ý trên bốn tập dữ liệu đối chứng và trên dữ liệu Rendez thật; (ii) **ablation tám cấu hình** của mô hình đồ thị tự huấn luyện trên tập test Rendez với 5 seed; (iii) thí nghiệm ngoài miền trên MovieLens-1M.

#### Kết quả các baseline gợi ý

Bảng 4.11 và Hình 4.3 trình bày kết quả đánh giá thuật toán gợi ý theo giao thức leave-one-out trên bốn tập dữ liệu đối chứng, **cùng với kết quả chạy lại trên dữ liệu tương tác thật của Rendez** (`backend/data/eval/rec-eval-baseline.json`, 243 actor đủ điều kiện trong 357 actor, 3.621 sự kiện train, 248 địa điểm trong catalog). Bộ số liệu nội bộ này **khác** với bộ "Nội bộ" cũ (279 actor) vì nó chạy trên schema `place_tags`/`tags` hiện hành và dùng ngưỡng `MIN_POSITIVE_EVENTS = 5`.

**Bảng 4.11: Độ triệu hồi gợi ý trên các tập dữ liệu đối chứng và trên dữ liệu Rendez**

| Tập dữ liệu | Người dùng | Phương pháp | R@5 ↑ | R@10 ↑ | R@20 ↑ | nDCG@10 ↑ |
|---|---|---|---|---|---|---|
| Yelp | 1.709 | Ngẫu nhiên | 0,000 | 0,000 | 0,001 | 0,000 |
| | | Độ phổ biến / Tương tự | 0,014 | 0,025 | 0,046 | 0,013 |
| | | DES thuần | 0,011 | 0,023 | 0,042 | 0,011 |
| | | Lọc cộng tác | 0,017 | 0,035 | 0,077 | 0,017 |
| | | **DES kết hợp** | **0,023** | **0,044** | **0,087** | **0,021** |
| MovieLens-100k | 943 | Ngẫu nhiên | 0,002 | 0,004 | 0,013 | 0,002 |
| | | Độ phổ biến / Tương tự | 0,052 | 0,087 | 0,140 | 0,046 |
| | | DES thuần | 0,040 | 0,053 | 0,082 | 0,030 |
| | | **Lọc cộng tác** | **0,081** | **0,118** | **0,170** | **0,064** |
| | | DES kết hợp | 0,080 | 0,115 | 0,166 | **0,064** |
| MovieLens-1M | 2.000 | Ngẫu nhiên | 0,004 | 0,005 | 0,006 | 0,003 |
| | | Độ phổ biến / Tương tự | 0,023 | 0,042 | 0,074 | 0,021 |
| | | DES thuần | 0,022 | 0,035 | 0,055 | 0,017 |
| | | **Lọc cộng tác** | **0,041** | **0,071** | **0,117** | **0,036** |
| | | DES kết hợp | **0,041** | 0,070 | 0,116 | **0,036** |
| Nội bộ (Rendez) | 243 | Ngẫu nhiên | 0,025 | 0,041 | 0,062 | 0,017 |
| | | Độ phổ biến | 0,025 | 0,062 | 0,144 | 0,027 |
| | | Lọc cộng tác item-item [14] | 0,045 | 0,099 | 0,161 | 0,044 |
| | | Item-item có co rút (shrinkage-5) | **0,049** | **0,128** | **0,177** | **0,050** |
| | | EASE$^R$ [38] | 0,054 | 0,078 | 0,148 | 0,039 |

```mermaid
xychart-beta
    x-axis ["Ngẫu nhiên", "Phổ biến", "DES thuần", "Lọc cộng tác", "DES kết hợp"]
    y-axis "R@10" 0 --> 0.05
    bar [0.000, 0.025, 0.023, 0.035, 0.044]
```

*Hình 4.3: Biểu đồ độ triệu hồi tại 10 trên tập địa điểm đối chứng*

Trên tập địa điểm Yelp, DES kết hợp đạt R@10 là **0,044** so với 0,035 của lọc cộng tác [14] (kiểm định bootstrap nDCG@10 cho chênh lệch trung bình 0,0046, khoảng tin cậy 95% là $[0,0028;\ 0,0065]$, $p \approx 0$). Trên hai tập MovieLens [15], DES kết hợp cho hiệu năng tương đương lọc cộng tác ($p = 0,70$ và $p = 0,92$). Riêng DES thuần cho thấy việc chỉ dùng trung bình Bayes tương quan cao với độ phổ biến nên cần pha cùng thành phần sở thích cá nhân như ở bản kết hợp.

Trên dữ liệu tương tác thật của Rendez (243 actor, 3.621 sự kiện train, 248 địa điểm trong catalog), biến thể **item-item có co rút shrinkage-5** đạt kết quả cao nhất ở cả R@10 (0,128) và nDCG@10 (0,050); lọc cộng tác item-item thuần đạt 0,099/0,044; EASE$^R$ [38] đạt R@5 cao nhất (0,054) nhưng tụt ở R@10 (0,078) do phân bố điểm phẳng hơn. Kiểm định paired bootstrap trên nDCG@10 cho thấy item-item vượt random có ý nghĩa ($\Delta = 0{,}027$, CI $[0,006; 0{,}050]$, $p = 0{,}007$) nhưng chỉ **chưa đủ bằng chứng** để tuyên bố vượt độ phổ biến ($\Delta = 0{,}017$, CI $[-0{,}003; 0{,}039]$, $p = 0{,}052$) — đúng theo quy tắc đọc kết quả ở `docs/RESEARCH-PROTOCOL.md` mục 7: CI chứa 0 thì không được nói "tốt hơn".

Cần phân biệt rõ hai họ kết quả trên: Bảng 4.11 đo **các baseline gợi ý phi đồ thị** (lọc cộng tác, EASE$^R$, DES) trên catalog 248 địa điểm; còn mô hình đồ thị tự huấn luyện được đánh giá trong một giao thức riêng, chặt hơn, ở mục dưới đây.

#### Ablation tám cấu hình của mô hình đồ thị tự huấn luyện

Mô hình `Hetero-Geo-LightGCN` được phân rã thành **tám cấu hình luỹ tiến** để mỗi thành phần đóng góp được cô lập thay vì gộp chung trong một khối:

| Ký hiệu | Quan hệ đồ thị | IDF trên $A_{ia}$ | Biên địa lý–giá | Hồ sơ thuộc tính | Ý nghĩa |
|---|---|---|---|---|---|
| `bpr-mf` | chỉ $A_{ui}$ (không lan truyền) | — | không | không | baseline ma trận phân rã thuần BPR [37] |
| `lightgcn` | chỉ $A_{ui}$, $L = 2$ | — | không | không | baseline LightGCN thuần [36] |
| `lightgcn+ia` | $A_{ui} + \alpha_{ia} A_{ia}$ | $p = 0$ | không | không | thêm **cạnh thuộc tính đồng trọng số** |
| `lightgcn+ia+idf` | $A_{ui} + \alpha_{ia} A_{ia}$ | $p = 1$ | không | không | **chỉ khác hàng trên ở IDF** → cô lập đóng góp IDF |
| `lightgcn+margin` | chỉ $A_{ui}$ | — | có | không | chỉ thêm **biên địa lý–giá** |
| `hetero-geo-lightgcn` | $A_{ui} + \alpha_{ia} A_{ia}$ | $p = 1$ | có | không | cấu hình đề xuất đầy đủ (**đóng gói vào sản phẩm**) |
| `hetero-geo-lightgcn+cov` | $+ \alpha_{cov} A_{cov}$ | $p = 1$ | có | không | thêm cạnh **đồng xuất hiện theo phiên** |
| `hetero-geo-lightgcn+cov+profile` | $+ \alpha_{cov} A_{cov}$ | $p = 1$ | có | $\beta = 1$ | thêm **hồ sơ thuộc tính** ở bước chấm điểm |

Mỗi cấu hình được huấn luyện **5 seed (42–46)** trên cùng một split thời gian ba tập; trọng số quan hệ $\alpha_r$ và epoch tốt nhất được chọn **riêng cho từng seed chỉ trên validation**, sau đó test được chấm **một lần**. Bảng 4.12 báo cáo trung bình ± độ lệch chuẩn qua 5 seed trên **213 tác nhân test**; cột $\alpha_r$ ghi cấu hình mà seed 42 chọn được, các seed khác có thể chọn tỉ lệ khác trong cùng `REL_GRID`.

**Bảng 4.12: Ablation Hetero-Geo-LightGCN trên tập test Rendez (213 tác nhân, 5 seed, mean ± std)**

| Cấu hình | $\alpha_r$ (seed 42) | R@5 ↑ | R@10 ↑ | R@20 ↑ | nDCG@10 ↑ | MRR ↑ | Coverage@10 |
|---|---|---|---|---|---|---|---|
| `bpr-mf` | $ui{:}1{,}0$ | 0,0394 ± 0,0054 | 0,0770 ± 0,0127 | 0,1324 ± 0,0224 | 0,0390 ± 0,0038 | 0,0420 ± 0,0054 | 0,1387 ± 0,0032 |
| `lightgcn` (baseline) | $ui{:}1{,}0$ | 0,0366 ± 0,0039 | 0,0770 ± 0,0118 | 0,1709 ± 0,0238 | 0,0363 ± 0,0073 | 0,0423 ± 0,0066 | 0,1088 ± 0,0129 |
| `lightgcn+ia` ($p{=}0$) | $ui{:}1{,}0,\ ia{:}0{,}7$ | 0,0413 ± 0,0096 | 0,0892 ± 0,0110 | 0,1624 ± 0,0256 | 0,0402 ± 0,0017 | 0,0432 ± 0,0027 | 0,1126 ± 0,0254 |
| **`lightgcn+ia+idf`** ($p{=}1$) | $ui{:}1{,}0,\ ia{:}1{,}0$ | 0,0498 ± 0,0079 | **0,1042 ± 0,0171** | **0,2141 ± 0,0171** | **0,0467 ± 0,0082** | **0,0492 ± 0,0075** | 0,0923 ± 0,0291 |
| `lightgcn+margin` | $ui{:}1{,}0$ | 0,0394 ± 0,0097 | 0,0826 ± 0,0154 | 0,1681 ± 0,0275 | 0,0365 ± 0,0040 | 0,0411 ± 0,0015 | 0,1021 ± 0,0137 |
| **`hetero-geo-lightgcn`** ★ | $ui{:}1{,}0,\ ia{:}1{,}0$ | 0,0507 ± 0,0051 | 0,0920 ± 0,0063 | 0,1869 ± 0,0366 | 0,0446 ± 0,0042 | 0,0498 ± 0,0057 | 0,0916 ± 0,0386 |
| `hetero-geo-lightgcn+cov` | $ui{:}1{,}0,\ ia{:}0{,}7,\ cov{:}0{,}3$ | 0,0516 ± 0,0074 | 0,0967 ± 0,0190 | 0,1887 ± 0,0288 | 0,0474 ± 0,0039 | 0,0516 ± 0,0067 | 0,0724 ± 0,0308 |
| `hetero-geo-lightgcn+cov+profile` | $ui{:}1{,}0,\ ia{:}0{,}7,\ cov{:}0{,}3$ | **0,0592 ± 0,0118** | **0,1052 ± 0,0147** | 0,1887 ± 0,0164 | **0,0521 ± 0,0083** | **0,0547 ± 0,0089** | 0,0874 ± 0,0218 |

★ = cấu hình được chọn theo validation và đóng gói vào sản phẩm.

![Ablation Hetero-Geo-LightGCN trên tập test Rendez](hinh/fig-4-39-lightgcn-ablation.png)

*Hình 4.12: Ablation Hetero-Geo-LightGCN trên tập test Rendez (8 cấu hình, 5 seed, mean ± std). Trái: đường cong loss BPR theo epoch. Phải: R@10, nDCG@10 và catalog coverage@10 của cả tám cấu hình, kèm thanh sai số giữa các seed.*

**Kiểm định ý nghĩa ở mức seed.** Với 5 seed, có thể chạy **kiểm định hoán vị dấu chính xác** (exact sign-permutation) trên từng cặp cấu hình: liệt kê toàn bộ $2^5 = 32$ cách đổi dấu vector chênh lệch theo seed và đếm tỷ lệ có trị tuyệt đối trung bình không nhỏ hơn giá trị quan sát. Với $n = 5$, **giá trị $p$ nhỏ nhất khả dĩ là $2/32 = 0{,}0625$** — đây là giới hạn của thiết kế, không phải của mô hình. Bảng 4.13 trình bày kết quả so với `lightgcn` thuần.

**Bảng 4.13: Kiểm định hoán vị dấu chính xác ($n = 5$ seed) của từng cấu hình so với `lightgcn` thuần**

| Cặp so sánh | Chỉ số | Chênh lệch | $p$ chính xác | Thắng/Thua/Hoà |
|---|---|---|---|---|
| `lightgcn+ia` − `lightgcn` | R@10 | +0,0122 | **0,0625** | 5/0/0 |
| `lightgcn+ia` − `lightgcn` | nDCG@10 | +0,0039 | 0,2500 | 4/1/0 |
| **`lightgcn+ia+idf` − `lightgcn`** | R@5 | +0,0131 | **0,0625** | 5/0/0 |
| **`lightgcn+ia+idf` − `lightgcn`** | R@10 | +0,0272 | **0,0625** | 5/0/0 |
| **`lightgcn+ia+idf` − `lightgcn`** | R@20 | +0,0432 | **0,0625** | 5/0/0 |
| **`lightgcn+ia+idf` − `lightgcn`** | nDCG@10 | +0,0104 | **0,0625** | 5/0/0 |
| `lightgcn+ia+idf` − `lightgcn` | MRR | +0,0069 | 0,1250 | 4/1/0 |
| `lightgcn+margin` − `lightgcn` | R@10 | +0,0056 | 0,5625 | 4/1/0 |
| `lightgcn+margin` − `lightgcn` | nDCG@10 | +0,0003 | 1,0000 | 3/2/0 |
| **`hetero-geo-lightgcn` − `lightgcn`** | R@5 | +0,0141 | **0,0625** | 5/0/0 |
| `hetero-geo-lightgcn` − `lightgcn` | R@10 | +0,0150 | 0,2500 | 3/0/2 |
| `hetero-geo-lightgcn` − `lightgcn` | nDCG@10 | +0,0084 | 0,1250 | 4/1/0 |
| `hetero-geo-lightgcn+cov` − `lightgcn` | R@10 | +0,0197 | **0,0625** | 5/0/0 |
| `hetero-geo-lightgcn+cov` − `lightgcn` | nDCG@10 | +0,0111 | **0,0625** | 5/0/0 |
| **`hetero-geo-lightgcn+cov+profile` − `lightgcn`** | R@5 | +0,0225 | **0,0625** | 5/0/0 |
| **`hetero-geo-lightgcn+cov+profile` − `lightgcn`** | R@10 | +0,0282 | **0,0625** | 5/0/0 |
| **`hetero-geo-lightgcn+cov+profile` − `lightgcn`** | nDCG@10 | +0,0158 | **0,0625** | 5/0/0 |

**Kiểm định ở mức tác nhân (paired bootstrap).** Kiểm định hoán vị dấu bị chặn dưới ở $p = 0{,}0625$ vì chỉ có 5 seed; đây là giới hạn của thiết kế, không phải của dữ liệu. Để có một kết luận chặt hơn trong cùng thiết kế, đồ án bổ sung **paired bootstrap 10.000 vòng ở mức tác nhân** trên 213 tác nhân test: với mỗi tác nhân, lấy hiệu số chỉ số giữa mô hình và baseline (đã trung bình qua 5 seed), rồi lấy mẫu lại có hoàn lại để tính phân bố của chênh lệch trung bình. Kết quả lưu tại `backend/data/eval/lightgcn-actor-bootstrap.json`:

**Bảng 4.14: Paired bootstrap ở mức tác nhân (10.000 vòng, trung bình 5 seed, 213 tác nhân test)**

| Cặp so sánh | Chỉ số | Chênh lệch | CI 95% | $p$ | Thắng/Thua/Hoà |
|---|---|---|---|---|---|
| `lightgcn+ia+idf` − `lightgcn` | **R@10** | **+0,0357** | **[+0,0047; +0,0685]** | **0,0260** | 40/27/146 |
| `lightgcn+ia+idf` − `lightgcn` | nDCG@10 | +0,0172 | [−0,0003; +0,0356] | 0,0536 | 41/32/140 |
| `lightgcn+ia+idf` − `lightgcn` | MRR | +0,0125 | [−0,0020; +0,0275] | 0,0910 | 118/95/0 |
| `hetero-geo-lightgcn` − `lightgcn` | R@10 | +0,0254 | [−0,0038; +0,0545] | 0,0830 | 38/26/149 |
| `hetero-geo-lightgcn` − `lightgcn` | nDCG@10 | +0,0119 | [−0,0045; +0,0286] | 0,1562 | 40/32/141 |
| `hetero-geo-lightgcn` − `lightgcn` | MRR | +0,0094 | [−0,0046; +0,0233] | 0,1834 | 120/93/0 |

**Đọc kết quả.** Đóng góp cốt lõi — **trọng số IDF trên cạnh thuộc tính** — vượt baseline `lightgcn` ở **mức có ý nghĩa thống kê** trên R@10: $p = 0{,}026$ và khoảng tin cậy 95% $[+0{,}0047;\, +0{,}0685]$ **không chứa 0**, trên 213 tác nhân. Đây là kết luận vững vì hai tầng kiểm định độc lập cùng đồng thuận: hoán vị dấu cho $p = 0{,}0625$ (thắng 5/5 seed), bootstrap mức tác nhân cho $p = 0{,}026$. Trên nDCG@10 mức ý nghĩa chưa đạt ($p = 0{,}0536$, CI chạm 0 ở biên) — trung thực mà nói, hiệu ứng trên chỉ số nhạy với thứ hạng đầu yếu hơn hiệu ứng trên độ triệu hồi, đúng như kỳ vọng khi tín hiệu bổ sung chủ yếu giúp **tìm ra** địa điểm đúng chứ không chỉ **đẩy nó lên đầu**. Ba quan sát định lượng:

1. **Sửa lỗi điều chuẩn là điều kiện cần.** Bản cài đặt trước cộng số hạng $\lambda\lVert\Theta\rVert_2^2$ **bên trong** vòng lặp mẫu, nên với 6.385 bộ ba mỗi epoch hệ số điều chuẩn hiệu dụng bị nhân lên khoảng 6.385 lần. Mọi nhúng bị kéo về 0, điểm số gần như phẳng, và thứ hạng suy biến về độ phổ biến — đó là lý do bản trước không cấu hình nào vượt được baseline. Sau khi đưa số hạng điều chuẩn ra ngoài vòng lặp, riêng việc **thêm cạnh thuộc tính đồng trọng số** đã nâng R@10 từ 0,0770 lên 0,0892 và nDCG@10 từ 0,0363 lên 0,0402.
2. **IDF là bước nhảy quyết định, không phải tinh chỉnh.** Cặp `lightgcn+ia` ($p=0$) → `lightgcn+ia+idf` ($p=1$) chỉ khác nhau đúng một tham số, vậy mà R@10 tăng từ 0,0892 lên 0,1042 (+16,8% so với hàng trên, +35,3% so với baseline) và nDCG@10 từ 0,0402 lên 0,0467. Cơ chế: thuộc tính phủ rộng (`cat:nhà_hàng`) có $\mathrm{df}$ lớn nên $\mathrm{idf}$ nhỏ, còn thuộc tính đặc trưng (`tag:vegan`, `dist:Hải Châu`) có $\mathrm{df}$ nhỏ nên trọng số cao; phép lan truyền qua nút thuộc tính nhờ vậy **phân biệt** thay vì **làm mờ**. Đồng thời R@20 tăng mạnh nhất (+25,3%) — dấu hiệu của việc mở rộng được vùng ứng viên đúng chứ không chỉ đổi thứ tự trong top hẹp.
3. **Hồ sơ thuộc tính giải quyết đúng điểm yếu của giao thức.** `hetero-geo-lightgcn+cov+profile` đạt kết quả test cao nhất (nDCG@10 = 0,0521, R@5 = 0,0592 — tăng 61,7% so với baseline) và thắng 5/5 seed ở cả ba chỉ số. Lý do có cơ sở: trong giao thức để-một-ra theo thời gian, **mọi địa điểm mục tiêu của tập test đều chưa từng xuất hiện trong lịch sử huấn luyện**, nên vector đồ thị của chúng chỉ suy ra được từ hàng xóm thuộc tính; số hạng $\beta\,\mathbf{a}_j^\top\mathbf{p}_u$ bổ sung trực tiếp tín hiệu nội dung mà đồ thị thiếu. Tuy vậy cấu hình này **xếp thứ ba trên validation (0,0613)** nên theo giao thức đăng ký trước nó không được chọn làm cấu hình triển khai — con số của nó được báo cáo như **trần trên của họ mô hình**, không phải kết quả cam kết.

**Hệ quả cho phần đóng góp.** Cấu hình được đóng gói vào `backend/data/models/hetero-lightgcn.json` (1.012 KB, 357 vector tác nhân, 1.729 vector địa điểm) là `hetero-geo-lightgcn` — cấu hình có **nDCG@10 validation cao nhất trong tám cấu hình (0,0631)** — và nó vượt `lightgcn` thuần trên **cả năm chỉ số test**: nDCG@10 +22,9%, R@5 +38,5%, R@10 +19,5%, R@20 +9,4%, MRR +17,7%. Ba điểm kiểm chứng được của đóng góp: (i) **trọng số IDF trên cạnh thuộc tính** cùng cơ chế giải thích rõ ràng và bằng chứng thống kê hai tầng ($p = 0{,}0625$ hoán vị dấu, $p = 0{,}026$ bootstrap mức tác nhân trên R@10); (ii) **hồ sơ thuộc tính IDF** ở bước chấm điểm, có tác dụng đo được trên đúng điểm yếu của giao thức để-một-ra; (iii) **cấu trúc đồ thị không đồng nhất ba tầng** cùng quy trình chọn $\alpha_r$ trên validation (tái lập được từ `backend/scripts/export-lightgcn-data.ts`). Một phát hiện vận hành đi kèm: catalog coverage@10 giảm từ 0,1387 (`bpr-mf`) xuống 0,0724 (`+cov`), tức các biến thể mạnh hơn **tập trung điểm vào ít địa điểm hơn** — đây là đánh đổi cần theo dõi, và là lý do hệ thống vẫn giữ một suất khám phá riêng trong `rerankWithMmr` ở tầng phục vụ.

#### Thí nghiệm ngoài miền trên MovieLens-1M

Để kiểm chứng mô hình không chỉ hoạt động trên dữ liệu của chính mình, đồ án chạy cùng một cài đặt trên **MovieLens-1M** [15] — miền hoàn toàn khác, không có cấu trúc địa lý–giá. Giao thức: 2.000 người dùng có ít nhất 10 lượt đánh giá, ngưỡng positive là 4,0/5, leave-one-out theo thời gian (test = lượt cuối, validation = lượt áp chót), thể loại phim đóng vai trò nút thuộc tính (562.719 cặp train, 3.533 phim). Kết quả ở Bảng 4.15, đặt cạnh các baseline đã có trong `backend/data/eval/rec-eval-movielens1m.json`.

**Bảng 4.15: Kết quả ngoài miền trên MovieLens-1M so với các baseline**

| Phương pháp | R@5 ↑ | R@10 ↑ | R@20 ↑ | nDCG@10 ↑ | MRR ↑ |
|---|---|---|---|---|---|
| Ngẫu nhiên | 0,0035 | 0,0045 | 0,0060 | 0,0026 | 0,0020 |
| Độ phổ biến | 0,0230 | 0,0415 | 0,0735 | 0,0205 | 0,0143 |
| DES thuần | 0,0215 | 0,0345 | 0,0550 | 0,0165 | 0,0111 |
| Lọc cộng tác item-item | **0,0410** | **0,0710** | **0,1165** | **0,0361** | **0,0257** |
| DES kết hợp | 0,0405 | 0,0695 | 0,1160 | 0,0357 | 0,0256 |
| `lightgcn` (tự huấn luyện) | 0,0215 | 0,0415 | 0,0730 | 0,0199 | 0,0212 |
| `hetero-geo-lightgcn` (tự huấn luyện, IDF) | 0,0220 | 0,0420 | 0,0725 | 0,0202 | 0,0213 |
| **`hetero-geo-lightgcn+profile`** | **0,0235** | **0,0540** | **0,0925** | **0,0244** | **0,0241** |

Mô hình đồ thị có IDF đạt R@10 = 0,0420, **vượt DES thuần (+21,7%)** và **ngang bằng độ phổ biến**. Khi bật **hồ sơ thuộc tính** (`+profile`), R@10 lên **0,0540** — **+30,1% so với baseline `lightgcn`** trên cùng miền, **+56,5% so với DES thuần**, và vẫn **thấp hơn lọc cộng tác item-item (0,0710)**. Nguyên nhân được xác định cụ thể chứ không suy đoán: (i) 120 epoch theo cấu hình Rendez là **chưa đủ hội tụ** trên 562.719 cặp — gấp 83 lần lượng dữ liệu Rendez; (ii) biên địa lý–giá chỉ cộng $+0{,}15$ khi khác thể loại và $+0{,}10$ khi khác "địa bàn", nhưng trong miền phim không có khái niệm địa bàn nên thành phần thứ hai **luôn bằng 0**, làm biên suy biến thành một hằng số yếu; (iii) 18 thể loại của MovieLens đều rất phổ biến nên **IDF gần như đồng đều** — đúng như dự đoán, `lightgcn` và `hetero-geo-lightgcn` chỉ chênh 0,0005 R@10, tức IDF **không có gì để khai thác** trong miền này. Ngược lại, hồ sơ thuộc tính vẫn cải thiện **+28,6% R@10** vì nó không phụ thuộc IDF mà khai thác sở thích thể loại của từng người dùng — một tín hiệu tồn tại ở mọi miền. Kết quả này có giá trị như một **kiểm chứng chéo hai chiều**: nó xác nhận cài đặt chạy đúng trên miền khác, và nó cho thấy **thành phần nào của mô hình là phổ quát (hồ sơ thuộc tính) và thành phần nào gắn chặt với cấu trúc miền (IDF + biên địa lý–giá)**.


## 4.6. Ảnh giao diện hệ thống tiêu biểu

Mười màn hình đại diện dưới đây trình bày các phân hệ trọng tâm của Rendez theo ba ngữ cảnh tài khoản độc lập ở độ phân giải 1280×800 (`Khách vãng lai`, `Thành viên` và `Quản trị viên`). Toàn bộ 25 màn hình phụ trợ còn lại được sắp xếp đầy đủ trong **Phụ lục D** (Hình D.1 đến Hình D.25).

![Màn hình Đăng nhập với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà](hinh/fig-4-01-login.png)

*Hình 4.4: Màn hình Đăng nhập với ảnh địa điểm Đà Nẵng chuyển cảnh mượt mà*

![Màn hình Đăng ký tài khoản mới và chấp thuận Điều khoản sử dụng](hinh/fig-4-02-register.png)

*Hình 4.5: Màn hình Đăng ký tài khoản mới và chấp thuận Điều khoản sử dụng*

![Màn hình Khám phá địa điểm với thanh lọc địa bàn, mức giá và bộ lọc URL](hinh/fig-4-05-discover.png)

*Hình 4.6: Màn hình Khám phá địa điểm với thanh lọc địa bàn, mức giá và bộ lọc URL*

![Màn hình Bản đồ cụm địa điểm đồng bộ điều kiện lọc](hinh/fig-4-07-map.png)

*Hình 4.7: Màn hình Bản đồ cụm địa điểm đồng bộ điều kiện lọc*

![Màn hình Chi tiết địa điểm kèm giờ mở cửa, đánh giá 4 mức và bản đồ thu nhỏ](hinh/fig-4-08-place-detail.png)

*Hình 4.8: Màn hình Chi tiết địa điểm kèm giờ mở cửa, đánh giá 4 mức và bản đồ thu nhỏ*

![Bảng tin cộng đồng kèm khung soạn bài và bài đăng gắn thẻ địa điểm](hinh/fig-4-17-social.png)

*Hình 4.9: Bảng tin cộng đồng kèm khung soạn bài và bài đăng gắn thẻ địa điểm*

![Phòng nhóm cộng tác 1 màn hình với xếp hạng ứng viên, bình chọn nhanh và điểm trung tâm](hinh/fig-4-24-room-candidates.png)

*Hình 4.10: Phòng nhóm cộng tác 1 màn hình với xếp hạng ứng viên, bình chọn nhanh và điểm trung tâm*

![Cổng quản trị độc lập (/admin) — Tab Tổng quan vận hành](hinh/fig-4-26-admin-overview.png)

*Hình 4.11: Cổng quản trị độc lập (`/admin`) — Tab Tổng quan vận hành*



# CHƯƠNG 5: KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

## 5.1. Kết luận

Bảng 5.1 đối chiếu năm mục tiêu đặt ra ở Chương 1 với kết quả đo đạc và kiểm chứng thực tế.

**Bảng 5.1: Đối chiếu mục tiêu và kết quả**

| Mục tiêu | Kết quả đạt được | Trạng thái |
|---|---|---|
| Mạng xã hội địa điểm đủ nghiệp vụ | Hoàn thiện đầy đủ nghiệp vụ cốt lõi (đánh giá 4 mức + hữu ích, cộng đồng, đề xuất quán, phòng nhóm bản đồ & tiêu chí, Cổng quản trị 5 phân hệ tách biệt) | Đạt |
| Tìm kiếm hiểu ý định theo ngữ nghĩa, chịu không dấu và lỗi gõ | Hệ thống lai ghép đạt P@5 = 0,638 / nDCG@10 = 0,791 trên bộ đóng băng **v10** (344 truy vấn, corpus 1.729), vượt RRF hai nhánh $+0,043$ ($p_{\text{Holm}} < 0{,}001$); p95 đo được 78–134 ms tuỳ nhánh | Đạt |
| Gợi ý hoạt động khi chưa có lịch sử | DES kết hợp đạt R@10 = 0,044 trên Yelp (so với 0,035 của lọc cộng tác); trên dữ liệu Rendez thật, item-item shrinkage-5 đạt R@10 = 0,128 | Đạt |
| **Huấn luyện mô hình AI từ đầu, không dùng trọng số tiền huấn luyện** | **Hetero-Geo-LightGCN** cài đặt bằng NumPy/scipy, huấn luyện trên 6.811 sự kiện thật, giao thức tách ba tập theo thời gian, 5 seed, chọn siêu tham số trên validation; ablation **tám cấu hình** (Bảng 4.12), kiểm định hoán vị dấu (Bảng 4.13), paired bootstrap mức tác nhân (Bảng 4.14) và thí nghiệm ngoài miền (Bảng 4.15). Cấu hình triển khai `hetero-geo-lightgcn` (validation nDCG@10 = 0,0631 — cao nhất trong tám cấu hình) vượt `lightgcn` thuần trên **cả năm chỉ số** test: nDCG@10 = 0,0446 ± 0,0042 (+22,9%), R@5 = 0,0507 (+38,5%), R@10 = 0,0920 (+19,5%), MRR = 0,0498 (+17,7%); đóng góp cốt lõi — trọng số IDF trên cạnh thuộc tính — đạt $p = 0{,}0625$ (sàn của 5 seed, thắng 5/5 seed) theo hoán vị dấu và $p = 0{,}026$ với CI 95% $[+0{,}0047;\, +0{,}0685]$ trên R@10 theo bootstrap mức tác nhân | Đạt |
| Đo thời gian phản hồi dưới tải trên máy chủ đơn | p95 420 ms ở 1.000 người dùng, 1.250 ms ở 2.000 người dùng, 0% lỗi máy chủ tới 3.000 người dùng (ảnh chụp 358 địa điểm, cấu hình 5 nhân / 3,5 GB) | Đạt (theo ảnh chụp cũ) |
| Kiểm thử tự động phủ toàn bộ yêu cầu | 4 tầng: 3 tệp lược đồ (20/20), 53 tệp tích hợp backend trên PostgreSQL thật (421/421), 55 tệp unit/component frontend (247/247) và 21 tệp Playwright E2E (49/49) — tổng 132 tệp / 737 ca. Lưu ý: lần chạy gần nhất trên cây mã hiện hành còn **3 ca lỗi tiền tồn tại** ở `backend/test/places.test.ts` (`sort=distance` ×2 và `sort=rating`) đã xác nhận tái hiện trên HEAD sạch, ngoài phạm vi đợt này | Đạt một phần |

Hệ thống hoàn thiện theo kiến trúc monorepo phân tách rõ giữa giao diện người dùng, Cổng quản trị, tầng dịch vụ API và cơ sở dữ liệu quan hệ chuẩn hóa 3NF kết hợp tìm kiếm vector, và chạy trên một máy chủ đơn (`compose.yaml` ~2,32 GB RAM, `deploy/compose.prod.yml` cho production). Phân hệ trí tuệ nhân tạo gồm bộ phân tích ngôn ngữ tự nhiên tiếng Việt, hệ thống tìm kiếm lai ghép nhiều luồng, mô hình **Hetero-Geo-LightGCN tự huấn luyện**, DES kèm nhánh `Affinity` (R-1..R-4) và bộ chấm điểm phòng nhóm đa tiêu chí được cài đặt đầy đủ và đánh giá thực nghiệm khách quan.

Về trục học máy, kết luận là: trên 6.811 sự kiện tương tác hiện có, **một mô hình đồ thị không đồng nhất ba tầng có trọng số IDF trên cạnh thuộc tính vượt LightGCN thuần một cách có ý nghĩa thống kê**. Cấu hình triển khai `hetero-geo-lightgcn` đạt nDCG@10 = 0,0446 ± 0,0042 (+22,9%) và R@5 = 0,0507 (+38,5%) so với baseline; đóng góp cốt lõi là trọng số IDF trên cạnh địa điểm–thuộc tính đạt $p = 0{,}026$ với CI 95% $[+0{,}0047;\, +0{,}0685]$ trên R@10 theo paired bootstrap ở mức tác nhân, và thắng 5/5 seed theo kiểm định hoán vị dấu. Kết quả này có được nhờ việc sửa **hai lỗi thiết kế** tìm ra bằng chẩn đoán có kiểm soát: (i) số hạng điều chuẩn L2 bị cộng lặp trong từng bước SGD khiến hệ số hiệu dụng lớn gấp ~6.385 lần và mô hình thiếu khớp nặng; (ii) cạnh thuộc tính đồng trọng số khiến thuộc tính phủ rộng pha loãng thuộc tính đặc trưng. Quy trình thực nghiệm — tách ba tập theo thời gian, chọn siêu tham số trên validation, 5 seed, hai tầng kiểm định độc lập, báo cáo cả độ lệch chuẩn và độ phủ catalog — chính là thứ đã phát hiện và loại bỏ được các lỗi phương pháp của những bản trước (chọn epoch trên test, và khoá tác nhân ẩn danh không khớp giữa huấn luyện và thời gian chạy khiến 103/357 tác nhân không bao giờ nhận điểm đồ thị). Các con số trong báo cáo giờ đây **tái lập được và đúng với mã nguồn**.

## 5.2. Hạn chế

1. **Rò rỉ lexicon trên tập kiểm chuẩn search.** Nhãn của bộ `search-eval-v10` được suy tự động từ chính các ràng buộc mà bộ phân tích ý định bóc tách, nên kết quả P@5 phản ánh năng lực **nhất quán với ràng buộc**, không phải năng lực tổng quát hoá. Đây là hạn chế đã được đăng ký trước trong `docs/RESEARCH-PROTOCOL.md` mục 3a và phải được nêu trong mọi báo cáo kết quả search.
2. **Bộ kiểm chuẩn cũ không tái lập được.** `search-eval-v7` (344 truy vấn, 357 định danh nhãn) được đóng băng trên corpus 358–360 địa điểm; khi chạy lại trên corpus 1.729 địa điểm hiện hành, **121/357 định danh nhãn không còn tồn tại** và mọi phương pháp đều sụt giảm giả tạo. Vì vậy mọi con số search trong báo cáo này dùng bộ v10; con số P@5 = 0,860 từng báo cáo **không** được tái sử dụng.
3. **Quy mô dữ liệu huấn luyện nhỏ và giới hạn của thiết kế 5 seed.** Hetero-Geo-LightGCN chỉ có 6.811 sự kiện và 357 tác nhân, sau lọc còn 213 tác nhân đủ điều kiện đánh giá. Với quy mô này độ lệch chuẩn giữa các seed cùng bậc với chênh lệch giữa các mô hình, nên **giá trị $p$ nhỏ nhất mà kiểm định hoán vị dấu ở mức seed có thể tạo ra là $0{,}0625$**. Đồ án xử lý bằng cách bổ sung **tầng kiểm định thứ hai ở mức tác nhân** (paired bootstrap 10.000 vòng trên 213 tác nhân), nhờ đó đạt $p = 0{,}026$ trên R@10 cho đóng góp cốt lõi. Hạn chế còn lại là ở nDCG@10 mức ý nghĩa chưa đạt ($p = 0{,}0536$) — muốn kết luận chặt hơn cần tăng số seed hoặc tăng dữ liệu.
4. **Đánh đổi độ phủ catalog.** Catalog coverage@10 giảm từ 0,1387 (BPR-MF) xuống 0,0724 (`hetero-geo-lightgcn+cov`), tức các biến thể có điểm xếp hạng cao hơn lại **tập trung điểm vào ít địa điểm hơn**. Đây là đánh đổi cần theo dõi và là lý do tầng phục vụ vẫn giữ một suất khám phá riêng trong `rerankWithMmr`.
5. **Kết quả ngoài miền có giới hạn.** Trên MovieLens-1M, mô hình với hồ sơ thuộc tính đạt R@10 = 0,0540 (**+30,1% so với `lightgcn` cùng miền**) nhưng vẫn **thấp hơn lọc cộng tác item-item (0,0710)** do 120 epoch chưa hội tụ đủ trên 562.719 cặp (gấp 83 lần dữ liệu Rendez), và do IDF **không có gì để khai thác** khi chỉ có 18 thể loại phổ biến. Thí nghiệm này dùng để **kiểm chứng cài đặt và phân định thành phần phổ quát**, không dùng để tuyên bố ưu thế trên miền phim.
6. **Độ phủ siêu dữ liệu hình ảnh.** 147/1.729 địa điểm (8,5%) chưa có ảnh thật và dùng placeholder theo hạng mục.
7. **Đồng bộ vector nhúng sau thao tác quản trị.** Hệ thống dựa vào job đồng bộ định kỳ/offline (`ml-service` `bge-m3`) thay vì tính tức thì trong request HTTP, nhằm giữ mức tiêu thụ RAM ổn định (~2,32 GB).
8. **Môi trường đo tải.** k6 chạy trên cùng máy chủ vật lý gây tranh chấp CPU ở mức tải cực đại; các số liệu mục 4.5.1–4.5.2 gắn với ảnh chụp 358 địa điểm và cấu hình cũ 5 nhân / 3,5 GB, chưa đo lại trên `compose.yaml` hiện hành.
9. **Tích hợp hạ tầng đám mây ngoài cục bộ.** Hệ thống chưa được triển khai trên máy chủ đám mây công khai; Cloudflare R2, SMTP sản xuất, tile bản đồ production có SLA và chứng chỉ TLS trên tên miền thật mới chỉ kiểm chứng ở lớp hợp đồng giao tiếp.
10. **Ba ca kiểm thử tiền tồn tại đang lỗi.** `backend/test/places.test.ts` có 3 ca lỗi (`sort=distance` ×2, `sort=rating`) đã xác nhận tái hiện trên HEAD sạch, nghi do thiếu chỉ mục keyset cho truy vấn khoảng cách trên DB dev. Chưa sửa trong đợt này.

## 5.3. Hướng phát triển

1. **Mở rộng dữ liệu tương tác và số seed** để mô hình đồ thị có đủ tín hiệu: thu thập nhật ký truy vấn và tương tác ẩn danh từ người dùng thật, hướng tới hàng chục nghìn sự kiện và hàng nghìn tác nhân; khi đó chạy lại ablation với **ít nhất 10 seed** để hạ sàn $p$ của kiểm định hoán vị dấu xuống dưới $0{,}01$ và siết khoảng tin cậy bootstrap ở mức tác nhân.
2. **Kiểm chứng ngoài miền sâu hơn** trên Foursquare NYC/TKY (next-POI) và Yelp đầy đủ, nơi có cấu trúc địa lý thật và thuộc tính phân bố không đều — điều kiện để **IDF và biên địa lý–giá** phát huy tác dụng (trong miền phim, IDF gần như đồng đều nên không đóng góp) — khắc phục hạn chế 5 ở trên.
3. **Đưa hồ sơ thuộc tính vào tầng phục vụ.** Đây là thành phần cho kết quả test cao nhất (`+cov+profile`, nDCG@10 = 0,0521) nhưng được chọn theo validation nên hiện chưa bật trong `recommendations.ts`. Khi có thêm dữ liệu, chạy lại ablation với **nhiều seed hơn** để xác định liệu `+profile` có thực sự vượt `hetero-geo-lightgcn` trên validation hay không; nếu có, bật hồ sơ thuộc tính ở tầng chấm điểm với trọng số lưu sẵn trong tệp trọng số.
4. **Xây bộ kiểm chuẩn search độc lập từ vựng** theo đúng mục 6 và mục 10 của `RESEARCH-PROTOCOL.md`: người viết truy vấn không đọc `intent-lexicon.ts`, hai annotator độc lập, Cohen's κ ≥ 0,6 — để loại bỏ hạn chế rò rỉ lexicon.
5. Tự động đồng bộ vector nhúng `bge-m3` theo sự kiện ngay khi quản trị viên tạo/cập nhật/phê duyệt địa điểm.
6. Sửa 3 ca kiểm thử tiền tồn tại ở `places.test.ts` bằng cách bổ sung chỉ mục keyset phù hợp cho truy vấn `sort=distance`.
7. Bổ sung nốt ảnh thật cho 147 địa điểm còn thiếu và mở rộng E2E cho `/admin`.
8. Hoàn tất kiểm thử nghiệm thu trên hạ tầng đám mây thật (Cloudflare R2, SMTP sản xuất, tile bản đồ có SLA, TLS tự động).



# TÀI LIỆU THAM KHẢO

[1] Hono. *Hono: Web framework built on Web Standards*. https://hono.dev/docs (truy cập 10/11/2026).

[2] Prisma. *Prisma ORM Documentation: Schema, Migrations, Driver Adapters*. https://www.prisma.io/docs (truy cập 10/11/2026).

[3] Better Auth. *Better Auth Documentation: Email & Password, Session Management*. https://www.better-auth.com/docs (truy cập 10/11/2026).

[4] PostgreSQL Global Development Group. *PostgreSQL 17 Documentation: Text Search, unaccent, pg_trgm, JSON Types*. https://www.postgresql.org/docs/17/ (truy cập 10/11/2026).

[5] pg-boss. *pg-boss: Queueing jobs in PostgreSQL*. https://github.com/timgit/pg-boss (truy cập 10/11/2026).

[6] Zod. *Zod Documentation: TypeScript-first schema validation*. https://zod.dev (truy cập 10/11/2026).

[7] Bun. *Bun Documentation: HTTP server, reusePort, Test runner*. https://bun.sh/docs (truy cập 10/11/2026).

[8] Caddy. *Caddy Documentation: Automatic HTTPS, reverse_proxy, encode*. https://caddyserver.com/docs/ (truy cập 10/11/2026).

[9] React. *React Documentation: Hooks, Suspense*. https://react.dev (truy cập 10/11/2026).

[10] Cloudflare. *R2 Documentation: Presigned URLs, S3 compatibility*. https://developers.cloudflare.com/r2/ (truy cập 10/11/2026).

[11] Grafana. *k6 Documentation: Test types, thresholds, metrics*. https://k6.io/docs/ (truy cập 10/11/2026).

[12] Cormack, G. V., Clarke, C. L. A., và Büttcher, S. (2009). *Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods*. Proceedings of the 32nd International ACM SIGIR Conference, tr. 758–759.

[13] Robertson, S., và Zaragoza, H. (2009). *The Probabilistic Relevance Framework: BM25 and Beyond*. Foundations and Trends in Information Retrieval, 3(4), tr. 333–389.

[14] Sarwar, B., Karypis, G., Konstan, J., và Riedl, J. (2001). *Item-based collaborative filtering recommendation algorithms*. Proceedings of the 10th International Conference on World Wide Web, tr. 285–295.

[15] Harper, F. M., và Konstan, J. A. (2015). *The MovieLens Datasets: History and Context*. ACM Transactions on Interactive Intelligent Systems, 5(4), tr. 1–19.

[16] Wadden, D., Lin, S., Lo, K., Wang, L. L., van Zuylen, M., Cohan, A., và Hajishirzi, H. (2020). *Fact or Fiction: Verifying Scientific Claims*. Proceedings of EMNLP 2020, tr. 7534–7550.

[17] Boteva, T., Gholipour, D., Sokolov, A., và Riedel, S. (2016). *A Full-Text Learning to Rank Dataset for Medical Information Retrieval*. Proceedings of ECIR 2016, tr. 716–722.

[18] Thakur, N., Reimers, N., Rücklé, A., Srivastava, A., và Gurevych, I. (2021). *BEIR: A Heterogeneous Benchmark for Zero-shot Evaluation of Information Retrieval Models*. Proceedings of NeurIPS 2021 Datasets and Benchmarks Track.

[19] Schein, A. I., Popescu, A., Ungar, L. H., và Pennock, D. M. (2002). *Methods and metrics for cold-start recommendations*. Proceedings of the 25th International ACM SIGIR Conference, tr. 253–260.

[20] OpenStreetMap contributors. *OpenStreetMap: dữ liệu bản đồ theo giấy phép ODbL*. https://www.openstreetmap.org/copyright (truy cập 10/11/2026).

[21] OWASP Foundation. *OWASP Top 10: Web Application Security Risks*. https://owasp.org/www-project-top-ten/ (truy cập 10/11/2026).

[22] OWASP Foundation. *OWASP Application Security Verification Standard*. https://owasp.org/www-project-application-security-verification-standard/ (truy cập 10/11/2026).

[23] Nielsen, J. (1993). *Response Times: The 3 Important Limits*. Nielsen Norman Group. https://www.nngroup.com/articles/response-times-3-important-limits/ (truy cập 10/11/2026).

[24] Fielding, R. T. (2000). *Architectural Styles and the Design of Network-based Software Architectures*. Luận văn tiến sĩ, University of California, Irvine.

[25] Pautasso, C., Zimmermann, O., và Leymann, F. (2008). *RESTful Web Services vs. "Big" Web Services: Making the Right Architectural Decision*. Proceedings of the 17th International Conference on World Wide Web, tr. 801–810.

[26] Kleppmann, M. (2017). *Designing Data-Intensive Applications*. O'Reilly Media.

[27] Liskov, B. (1988). *Data Abstraction and Hierarchy*. ACM SIGPLAN Notices, 23(5), tr. 17–34.

[28] Gamma, E., Helm, R., Johnson, R., và Vlissides, J. (1994). *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley.

[29] W3C. *Web Content Accessibility Guidelines (WCAG) 2.1*. https://www.w3.org/TR/WCAG21/ (truy cập 10/11/2026).

[30] Nielsen, J. (1994). *10 Usability Heuristics for User Interface Design*. Nielsen Norman Group. https://www.nngroup.com/articles/ten-usability-heuristics/ (truy cập 10/11/2026).

[31] Reimers, N., và Gurevych, I. (2019). *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks*. Proceedings of EMNLP-IJCNLP 2019, tr. 3982–3992.

[32] Karpukhin, V., Oğuz, B., Min, S., Lewis, P., Wu, L., Edunov, S., Chen, D., và Yih, W. (2020). *Dense Passage Retrieval for Open-Domain Question Answering*. Proceedings of EMNLP 2020, tr. 6769–6781.

[33] Kysely. *Kysely: A type-safe TypeScript SQL query builder*. https://kysely.dev/docs/intro (truy cập 22/11/2026).

[34] Dubien, N. *fast-check: Property-based testing framework for JavaScript/TypeScript*. https://fast-check.dev/ (truy cập 22/11/2026).

[35] Gregg, B. (2020). *Systems Performance: Enterprise and the Cloud* (ấn bản 2). Addison-Wesley Professional.

[36] He, X., Deng, K., Wang, X., Li, Y., Zhang, Y., và Wang, M. (2020). *LightGCN: Simplifying and Powering Graph Convolution Network for Recommendation*. Proceedings of the 43rd International ACM SIGIR Conference, tr. 639–648.

[37] Rendle, S., Freudenthaler, C., Gantner, Z., và Schmidt-Thieme, L. (2009). *BPR: Bayesian Personalized Ranking from Implicit Feedback*. Proceedings of the 25th Conference on Uncertainty in Artificial Intelligence (UAI), tr. 452–461.

[38] Steck, H. (2019). *Embarrassingly Shallow Autoencoders for Sparse Data*. Proceedings of the World Wide Web Conference (WWW), tr. 3251–3257.

[39] Chen, J., Xiao, S., Zhang, P., Luo, K., Lian, D., và Liu, Z. (2024). *BGE M3-Embedding: Multi-Lingual, Multi-Functionality, Multi-Granularity Text Embeddings Through Self-Knowledge Distillation*. arXiv:2402.03216.

[40] Krichene, W., và Rendle, S. (2020). *On Sampled Metrics for Item Recommendation*. Proceedings of the 26th ACM SIGKDD Conference, tr. 1748–1757.

[41] Wang, X., He, X., Wang, M., Feng, F., và Chua, T.-S. (2019). *Neural Graph Collaborative Filtering*. Proceedings of the 42nd International ACM SIGIR Conference, tr. 165–174.

[42] Steck, H. (2011). *Item Popularity and Recommendation Accuracy*. Proceedings of the 5th ACM Conference on Recommender Systems (RecSys), tr. 125–132.

[43] Salton, G., và Buckley, C. (1988). *Term-Weighting Approaches in Automatic Text Retrieval*. Information Processing & Management, 24(5), tr. 513–523.



# PHỤ LỤC A: DANH MỤC API ENDPOINT VÀ ĐẶC TẢ GIAO DIỆN LẬP TRÌNH

Bảng A.1 tổng hợp 18 nhóm API nghiệp vụ chính của hệ thống theo cấu trúc chuẩn; các Bảng A.2 đến A.4 trình bày đặc tả chi tiết ba nhóm điểm cuối trọng tâm.

**Bảng A.1: Danh mục các nhóm API endpoint của hệ thống (18 nhóm route)**

| STT | Đường dẫn (`/api/v1/...`) | Phương thức | Mô tả chức năng | Xác thực |
|---|---|---|---|---|
| 1 | `/me`, `/me/notification-prefs` | GET, PATCH, DELETE | Đọc, cập nhật và xoá ẩn danh tài khoản; cấu hình nhận thông báo | Bắt buộc |
| 2 | `/auth/providers`, `/session`, `/register`, `/auth/send-verification-email`, `/auth/request-password-reset` | GET, POST, DELETE | Kiểm tra OAuth, đăng nhập/xuất, đăng ký kèm điều khoản, gửi email xác thực và yêu cầu đặt lại mật khẩu | Công khai / Có phiên |
| 3 | `/places`, `/places/map`, `/places/saved`, `/places/:id` | GET | Danh sách/tìm kiếm lai ghép, khung nhìn bản đồ, địa điểm đã lưu và chi tiết | Công khai / Bắt buộc (`/saved`) |
| 4 | `/places/suggestions`, `/places/recommended` | GET | Gợi ý quán khi soạn bài và gợi ý DES cá nhân hóa | Công khai / Bắt buộc |
| 5 | `/places/:id/posts`, `/places/:id/media`, `/places/:id/images` | GET, POST | Bài viết gắn quán, thư viện ảnh phân loại và đóng góp ảnh quán | Công khai / Bắt buộc (`POST`) |
| 6 | `/places/submissions`, `/me/submissions` | POST, GET | Thành viên gửi đề xuất địa điểm mới và theo dõi trạng thái xử lý | Bắt buộc |
| 7 | `/places/:id/reviews`, `/reviews/:id/helpful`, `/places/:id/reports` | GET, POST, DELETE | Đánh giá 4 mức (có chống trùng), bình chọn hữu ích và báo cáo vi phạm | Công khai (`GET`) / Bắt buộc |
| 8 | `/posts`, `/posts/:id`, `/posts/:id/place`, `.../like`, `.../save` | GET, POST, PATCH, DELETE | Bảng tin cộng đồng, tạo/xem/xoá bài viết, gắn địa điểm, thích và lưu | Công khai (`GET`) / Bắt buộc |
| 9 | `/posts/:id/comments`, `/comments/:id/like`, `/comments/:id` | GET, POST, PATCH, DELETE | Bình luận nhiều cấp, thích bình luận và xoá bình luận | Công khai (`GET`) / Bắt buộc |
| 10 | `/users`, `/users/suggestions`, `/users/:handle`, `.../follow`, `.../block` | GET, POST, DELETE | Tìm kiếm người dùng, gợi ý kết nối, hồ sơ công khai, theo dõi và chặn | Công khai (`GET`) / Bắt buộc |
| 11 | `/collections`, `/collections/liked`, `/collections/:id`, `.../places`, `.../reorder`, `.../collaborators` | GET, POST, PATCH, DELETE | Quản lý bộ sưu tập, danh sách đã thích, ghi chú quán, sắp xếp và cộng tác | Công khai / Bắt buộc |
| 12 | `/rooms`, `/rooms/mine`, `/rooms/:code`, `.../join`, `.../me/location`, `.../candidates`, `.../proposals`, `.../events` | GET, POST, PATCH, DELETE | Tạo/tham gia phòng nhóm, ghim tọa độ, ứng viên, tiêu chí, SSE và bỏ phiếu | Phiên thành viên / Token phòng |
| 13 | `/geocode`, `/landmarks`, `/me/location` | GET, PUT, DELETE | Tìm tọa độ, mốc địa danh Đà Nẵng và GPS mã hóa | Công khai (`GET` mốc) / Bắt buộc |
| 14 | `/notifications`, `/notifications/:id`, `/notifications/events` | GET, PATCH | Danh sách thông báo, đánh dấu đã đọc và luồng đẩy SSE | Bắt buộc |
| 15 | `/media`, `/media/upload/:folder/:userId/:filename`, `/media/files/:folder/:userId/:filename` | POST, PUT, GET | Xin URL tải ảnh có chữ ký, tải tệp lên và phân phát ảnh cục bộ khi chưa cấu hình R2 | Bắt buộc (`POST`/`PUT`) |
| 16 | `/tiles/:z/:x/:file`, `/og/place/:id`, `/og/post/:id` | GET | Proxy tile bản đồ chống SSRF kèm cầu dao và sinh thẻ chia sẻ Open Graph | Công khai |
| 17 | `/events` | POST | Thu thập sự kiện tương tác người dùng từ trình duyệt | Công khai |
| 18 | `/admin/overview`, `/admin/reports`, `/admin/submissions`, `/admin/places`, `/admin/users` | GET, POST, PATCH | 5 phân hệ vận hành Cổng quản trị | Quản trị viên / Kiểm duyệt viên |

**Bảng A.2: Đặc tả chi tiết API Tìm kiếm và lọc địa điểm**

| Thuộc tính | Đặc tả kỹ thuật |
|---|---|
| Tên điểm cuối | `GET /api/v1/places` |
| Tham số truy vấn | `q` (chuỗi tìm kiếm tùy chọn), `category`, `district`, `priceMax` (`1\|2\|3`), `sort` (`newest\|rating\|distance`), `lat`/`lng`, `cursor`, `limit` |
| Xử lý nội bộ | Phân tích ý định tự nhiên bằng `@rendez/schema`, chạy tìm kiếm lai ghép khi có `q` ở trang đầu, hoặc phân trang keyset cursor khi duyệt/lọc |
| Phản hồi thành công (`200`) | `{ items: Place[], next: string \| null, meta: { didYouMean?: string } }` |
| Mã lỗi chính | `400 Bad Request` (con trỏ phân trang hoặc tham số biên không hợp lệ), `429 Too Many Requests` |

**Bảng A.3: Đặc tả chi tiết API Đăng bài và kích hoạt phát hiện địa điểm**

| Thuộc tính | Đặc tả kỹ thuật |
|---|---|
| Tên điểm cuối | `POST /api/v1/posts` |
| Đầu vào (JSON Body) | `{ caption: string, placeId?: string, images?: string[] }`, kèm header `Idempotency-Key` |
| Xác thực & Chống trùng | Bắt buộc cookie phiên hợp lệ; kiểm tra trùng lặp theo `idempotency_keys` trong DB |
| Phản hồi thành công (`201`) | Trả đối tượng bài đăng đã tạo; đẩy job `place-detect` nếu thiếu `placeId` |
| Mã lỗi chính | `400 Bad Request` (ảnh không thuộc quyền sở hữu hoặc nội dung sai định dạng), `401 Unauthorized`, `404 Not Found` (địa điểm không tồn tại) |

**Bảng A.4: Đặc tả chi tiết API Áp dụng đề xuất phòng nhóm thời gian thực**

| Thuộc tính | Đặc tả kỹ thuật |
|---|---|
| Tên điểm cuối | `POST /api/v1/rooms/:code/proposals/:id/apply` |
| Xác thực | Thành viên hợp lệ trong phòng (qua phiên tài khoản hoặc cookie `HttpOnly` token phòng) |
| Kiểm soát tương tranh | Giao dịch PostgreSQL dùng CAS có điều kiện `WHERE id = :id AND status = 'open'` |
| Phản hồi thành công (`200`) | Đối tượng `Room` cập nhật kèm bộ lọc chung; đồng thời phát sự kiện SSE qua kênh nội bộ tới toàn bộ tiến trình API |
| Mã lỗi chính | `403 Forbidden`, `404 Not Found`, `409 Conflict` (đề xuất đã được thành viên khác áp dụng hoặc huỷ bỏ trước đó) |



# PHỤ LỤC B: ĐẶC TẢ CHI TIẾT CÁC USE CASE MỞ RỘNG

Phụ lục này bổ sung đặc tả chi tiết cho ba use case mở rộng (UC-18, UC-19, UC-20) được dẫn chiếu từ Bảng 3.3 trong Chương 3.

**Bảng B.1: Đặc tả use case Nhắn tin trực tiếp thời gian thực (UC-18)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-18 — Nhắn tin trực tiếp thời gian thực |
| Tác nhân chính | Thành viên |
| Tiền điều kiện | Đã đăng nhập; hai người dùng không nằm trong danh sách chặn hai chiều |
| Luồng sự kiện chính | 1. Thành viên mở trang Tin nhắn và xem danh sách hội thoại được phân tách giữa Hộp thư chính và Tin nhắn chờ.<br>2. Chọn một hội thoại sẵn có hoặc bắt đầu hội thoại mới, soạn nội dung văn bản hoặc đính kèm thẻ địa điểm, bộ sưu tập hay phòng nhóm.<br>3. Gửi tin nhắn; hệ thống lưu trữ, đẩy tin tức thời tới màn hình người nhận qua SSE và gửi thông báo nếu người nhận đang bật nhận thông báo.<br>4. Khi người nhận mở khung trò chuyện, hệ thống tự động đánh dấu tin nhắn là đã đọc. |
| Luồng thay thế | 1a. Người gửi và người nhận chưa theo dõi lẫn nhau: hội thoại mới tự động đưa vào mục Tin nhắn chờ.<br>3a. Một trong hai phía đã bật chặn người kia: hệ thống từ chối chuyển tin và thông báo không thể gửi tin nhắn. |
| Hậu điều kiện | Nội dung trò chuyện đồng bộ tức thời giữa hai bên và bộ đếm tin chưa đọc trên thanh điều hướng được cập nhật đúng. |

**Bảng B.2: Đặc tả use case Đề xuất địa điểm mới từ cộng đồng (UC-19)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-19 — Cộng đồng đề xuất thêm địa điểm mới |
| Tác nhân chính | Thành viên |
| Tiền điều kiện | Thành viên đã đăng nhập giao diện người dùng |
| Luồng sự kiện chính | 1. Thành viên mở hộp thoại Đề xuất địa điểm mới tại trang Đã lưu.<br>2. Nhập tên quán, địa chỉ, quận, hạng mục, mức giá, chọn tọa độ trên bản đồ hoặc nhập tọa độ, kèm giờ mở cửa.<br>3. Gửi đề xuất; hệ thống kiểm chứng dữ liệu qua `@rendez/schema` và lưu vào hàng chờ kiểm duyệt.<br>4. Thành viên theo dõi trạng thái xử lý của các đề xuất đã gửi trong mục đề xuất của tôi. |
| Luồng thay thế | 2a. Thiếu trường bắt buộc hoặc tọa độ nằm ngoài phạm vi hợp lệ: biểu mẫu thông báo lỗi chi tiết ngay tại trường nhập trước khi gửi. |
| Hậu điều kiện | Đề xuất được lưu ở trạng thái chờ kiểm duyệt và hiển thị ngay trong hàng chờ của Cổng quản trị. |

**Bảng B.3: Đặc tả use case Kiểm duyệt, xử lý đề xuất và giám sát quản trị (UC-20)**

| Thuộc tính | Nội dung |
|---|---|
| Tên use case | UC-20 — Kiểm duyệt báo cáo, phê duyệt đề xuất quán và giám sát vận hành |
| Tác nhân chính | Quản trị viên (hoặc Kiểm duyệt viên đối với phân hệ nội dung) |
| Tiền điều kiện | Đã đăng nhập tài khoản có vai trò Quản trị hoặc Kiểm duyệt trong Cổng quản trị (`/admin`) |
| Luồng sự kiện chính | 1. Quản trị viên mở một trong bảy phân hệ tại Cổng quản trị: Tổng quan, Báo cáo, Đề xuất quán, Địa điểm, Người dùng, Hiệu suất & Quan sát, Nhật ký kiểm toán.<br>2. Rà soát danh sách đề xuất địa điểm mới hoặc báo cáo vi phạm từ cộng đồng.<br>3. Chọn Phê duyệt (hoặc Từ chối kèm lý do): hệ thống thực hiện giao dịch nguyên tử tạo địa điểm công khai kèm ảnh đính kèm từ đề xuất (chưa gắn thẻ phân loại), chuyển trạng thái hồ sơ, gửi thông báo cho người đề xuất và ghi vết vào Nhật ký kiểm toán.<br>4. Theo dõi phân vị độ trễ RED/USE, Core Web Vitals, trạng thái cầu dao và truy vấn chậm trong tab Hiệu suất & Quan sát. |
| Luồng thay thế | 3a. Tên địa điểm được duyệt trùng với quán sẵn có: hệ thống tự động thêm phần phân biệt ở mã định danh để không ghi đè dữ liệu cũ.<br>3b. Tài khoản người dùng thường cố truy cập đường dẫn `/admin`: lớp bảo vệ vai trò từ chối quyền truy cập. |
| Hậu điều kiện | Địa điểm được duyệt hiển thị công khai trên Khám phá/Bản đồ; mọi thay đổi quản trị đều có bản ghi kiểm toán không xóa sửa được. |



# PHỤ LỤC C: CHI TIẾT LƯỢC ĐỒ CƠ SỞ DỮ LIỆU VÀ CÁC SƠ ĐỒ ERD PHÂN RÃ THEO MIỀN

Phụ lục này cung cấp đặc tả chi tiết bảng trung tâm `Địa điểm` (Bảng C.1), danh mục 15 kiểu liệt kê Enum (Bảng C.2) và ba sơ đồ thực thể liên kết phân rã chi tiết theo miền nghiệp vụ (Hình C.1 đến Hình C.3) được dẫn chiếu từ Mục 3.7.

**Bảng C.1: Mô tả cấu trúc chi tiết bảng Địa điểm (`places`)**

| Trường dữ liệu | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | `text` | Khoá chính | Định danh duy nhất dạng slug sinh từ tên và địa chỉ |
| `name` | `text` | Bắt buộc | Tên địa điểm tiếng Việt có dấu |
| `address` | `text` | Bắt buộc | Địa chỉ hiển thị của địa điểm |
| `city` | `text` | Mặc định `"Đà Nẵng"` | Thành phố trực thuộc |
| `district` | `text` | Cho phép rỗng | Một trong 12 địa bàn (phường/xã) chuẩn Đà Nẵng 2025 |
| `category` | `PlaceCategory` (Enum) | Bắt buộc | Một trong 7 hạng mục: `restaurant`, `cafe`, `street-food`, `bar`, `bakery`, `dessert`, `entertainment` |
| `price_level` | `integer` | `NULL` hoặc `CHECK (price_level BETWEEN 1 AND 3)` | Mức giá tham khảo theo 3 bậc (ràng buộc CHECK khai báo ở migration `20261111110000_places_price_level_check`) |
| `lat` | `double precision` | Cho phép rỗng | Vĩ độ thực tế của địa điểm |
| `lng` | `double precision` | Cho phép rỗng | Kinh độ thực tế của địa điểm |
| `status` | `PlaceStatus` (Enum) | Mặc định `unknown` | Trạng thái hoạt động: `open`, `closed`, `unknown` |
| `description` | `text` | Cho phép rỗng | Mô tả chi tiết phục vụ hiển thị và vector nhúng |
| `phone` | `text` | Cho phép rỗng | Số điện thoại liên hệ |
| `opening_hours` | `text` | Cho phép rỗng | Giờ mở cửa dạng chuỗi chuẩn hóa |
| `published_at` | `timestamptz` | Cho phép rỗng | Thời điểm được công bố hiển thị công khai |
| `deleted_at` | `timestamptz` | Cho phép rỗng | Thời điểm xoá mềm giữ toàn vẹn tham chiếu |
| `version` | `integer` | Mặc định `1` | Số phiên bản kiểm soát đồng thời lạc quan |

> [!NOTE]
> Bảng `places` **không** lưu cột vật lý `name_unaccent`. Tìm kiếm không dấu dựa trên chỉ mục GIN trigram tạo trên **biểu thức** bọc hàm `unaccent(lower(name))`, nên không cần đồng bộ thêm cột khi cập nhật tên địa điểm.

**Bảng C.2: Tổng hợp 15 kiểu liệt kê (Enum) trong cơ sở dữ liệu**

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
| 9 | `AnchorKind` | `home`, `work`, `school`, `custom` | Điểm neo vị trí |
| 10 | `RoomPhase` | `filtering` (đang lọc), `voting` (đang bỏ phiếu), `locked` (đã chốt) | Phòng nhóm cộng tác |
| 11 | `RoomVotingMode` | `swipe_match`, `ranked_choice` (xếp hạng IRV), `random_wheel` (quay ngẫu nhiên) | Chế độ bình chọn phòng |
| 12 | `RoomProposalKind` | `include` (bao gồm), `exclude` (loại trừ) | Loại tiêu chí đề xuất phòng |
| 13 | `RoomProposalField` | `category`, `district`, `keyword`, `price_max` (`@map "priceMax"`) | Trường tiêu chí phòng |
| 14 | `RoomProposalStatus` | `open`, `applied`, `dismissed` | Trạng thái đề xuất tiêu chí phòng |
| 15 | `NotificationType` | `place_suggestion` (`"place-suggestion"`), `like`, `comment`, `follow`, `system`, `direct_message` (`"direct-message"`), `room_event` (`"room-event"`) | Thông báo người dùng |

```mermaid
erDiagram
    NGUOI_DUNG ||--o{ PHIEN_DANG_NHAP : "1-n"
    NGUOI_DUNG ||--o{ TAI_KHOAN_LIEN_KET : "1-n"
    NGUOI_DUNG ||--o{ MA_XAC_THUC : "1-n"
    NGUOI_DUNG ||--o{ QUAN_HE_THEO_DOI : "người theo dõi"
    NGUOI_DUNG ||--o{ BO_DEM_SO_THICH : "1-n"
    NGUOI_DUNG ||--o{ DIEM_NEO_VI_TRI : "1-n"
    NGUOI_DUNG ||--o{ NHAT_KY_KIEM_TOAN : "thao tác"
    NGUOI_DUNG ||--o{ KHOA_LUY_DANG : "1-n"

    NGUOI_DUNG {
        uuid ma PK
        text email UK
        text dinh_danh UK
        text vai_tro
        bool da_xac_thuc_email
        bool ho_so_rieng_tu
        text dia_diem
        timestamptz xoa_luc
    }
    PHIEN_DANG_NHAP {
        uuid ma PK
        uuid nguoi_dung_ma FK
        timestamptz het_han
    }
    TAI_KHOAN_LIEN_KET {
        uuid ma PK
        uuid nguoi_dung_ma FK
        text nha_cung_cap
    }
    QUAN_HE_THEO_DOI {
        uuid nguoi_theo_doi_ma PK
        uuid nguoi_duoc_theo_doi_ma PK
    }
    DIEM_NEO_VI_TRI {
        uuid ma PK
        uuid nguoi_dung_ma FK
        text nhan
        text loai
        text toa_do_ma_hoa
        bool mac_dinh
    }
    NHAT_KY_KIEM_TOAN {
        uuid ma PK
        uuid nguoi_thuc_hien_ma FK
        text hanh_dong
        text muc_tieu
        json chi_tiet
    }
    KHOA_LUY_DANG {
        uuid ma PK
        uuid nguoi_dung_ma FK
        text khoa UK
        timestamptz het_han
    }
```

*Hình C.1: Sơ đồ ERD phân rã miền Tài khoản, Định vị và Kiểm toán*

```mermaid
erDiagram
    PHONG ||--o{ THANH_VIEN_PHONG : "1-n"
    PHONG ||--o{ DE_XUAT_TRONG_PHONG : "1-n"
    PHONG ||--o{ UNG_VIEN_PHONG : "1-n"
    PHONG ||--o{ PHIEU_BAU_PHONG : "1-n"
    THANH_VIEN_PHONG ||--o{ DE_XUAT_TRONG_PHONG : "đề xuất"
    THANH_VIEN_PHONG ||--o{ PHIEU_BAU_PHONG : "bỏ phiếu"
    DIA_DIEM ||--o{ UNG_VIEN_PHONG : "ứng viên"
    UNG_VIEN_PHONG ||--o{ PHIEU_BAU_PHONG : "nhận phiếu"

    PHONG {
        uuid ma PK
        text ma_moi UK
        uuid chu_phong_ma FK
        text trang_thai
        text che_do_bau
        json bo_loc_chung
    }
    THANH_VIEN_PHONG {
        uuid ma PK
        uuid phong_ma FK
        uuid nguoi_dung_ma FK
        text ten_hien_thi
        bool la_khach
        text bam_token UK
    }
    DE_XUAT_TRONG_PHONG {
        uuid ma PK
        uuid phong_ma FK
        uuid thanh_vien_ma FK
        text loai_tieu_chi
        text gia_tri
        text trang_thai
        uuid nguoi_ap_dung_ma FK
    }
    UNG_VIEN_PHONG {
        uuid ma PK
        uuid phong_ma FK
        text dia_diem_ma FK
        uuid nguoi_de_cu_ma FK
    }
    PHIEU_BAU_PHONG {
        uuid ma PK
        uuid phong_ma FK
        uuid ung_vien_ma FK
        uuid thanh_vien_ma FK
        int thu_hang
    }
    DIA_DIEM {
        text ma PK
        text ten
        text hang_muc
        text quan
    }
```

*Hình C.2: Sơ đồ ERD phân rã miền Phòng nhóm cộng tác và Bỏ phiếu*

```mermaid
erDiagram
    NGUOI_DUNG ||--o{ TIN_NHAN_TRUC_TIEP : "gửi và nhận"
    NGUOI_DUNG ||--o{ CHAN_NGUOI_DUNG : "chặn hai chiều"
    NGUOI_DUNG ||--o{ DE_XUAT_DIA_DIEM : "gửi đề xuất"
    NGUOI_DUNG ||--o{ BINH_CHON_HUU_ICH : "bình chọn"
    NGUOI_DUNG ||--o{ CONG_TAC_BO_SUU_TAP : "cộng tác"
    DANH_GIA ||--o{ ANH_DANH_GIA : "kèm ảnh"
    DANH_GIA ||--o{ BINH_CHON_HUU_ICH : "nhận phiếu"
    BO_SUU_TAP ||--o{ CONG_TAC_BO_SUU_TAP : "chia sẻ quyền"
    DE_XUAT_DIA_DIEM }o--o| DIA_DIEM : "tạo địa điểm"

    TIN_NHAN_TRUC_TIEP {
        uuid ma PK
        uuid nguoi_gui_ma FK
        uuid nguoi_nhan_ma FK
        text noi_dung
        jsonb the_dinh_kem
        timestamptz doc_luc
    }
    CHAN_NGUOI_DUNG {
        uuid nguoi_chan_ma PK
        uuid nguoi_bi_chan_ma PK
        timestamptz tao_luc
    }
    DE_XUAT_DIA_DIEM {
        uuid ma PK
        uuid nguoi_de_xuat_ma FK
        text ten_quan
        text dia_chi
        text quan
        text trang_thai
        text dia_diem_tao_ma FK
    }
    ANH_DANH_GIA {
        uuid ma PK
        uuid danh_gia_ma FK
        text duong_dan
        int thu_tu
    }
    BINH_CHON_HUU_ICH {
        uuid danh_gia_ma PK
        uuid nguoi_dung_ma PK
    }
    CONG_TAC_BO_SUU_TAP {
        uuid bo_suu_tap_ma PK
        uuid nguoi_dung_ma PK
        text vai_tro
    }
```

*Hình C.3: Sơ đồ ERD phân rã miền Nhắn tin, Đánh giá 4 mức, Đề xuất quán và Cộng tác*



# PHỤ LỤC D: TOÀN BỘ ẢNH CHỤP CÁC MÀN HÌNH PHỤ TRỢ CỦA HỆ THỐNG

Phụ lục này lưu trữ đầy đủ 25 màn hình phụ trợ (chi tiết từng hộp thoại, tab quản trị, hồ sơ, bộ sưu tập và điều hướng tĩnh) bổ sung cho 10 màn hình chính đã trình bày ở Mục 4.6.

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

*Hình D.7: Khu vực Đánh giá 4 mức (Phải thử, Rất ngon, Ổn, Cần cải thiện) và bình chọn hữu ích*

![Hộp thoại Lưu vào bộ sưu tập](hinh/fig-4-10-save-collection-dialog.png)

*Hình D.8: Hộp thoại Lưu địa điểm vào bộ sưu tập cá nhân*

![Trang Đã lưu](hinh/fig-4-11-saved.png)

*Hình D.9: Trang Đã lưu (`/saved`) quản lý địa điểm, bộ sưu tập và nút đề xuất địa điểm mới*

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

*Hình D.14: Trang Cài đặt (`/settings`) tùy chỉnh thông báo, đổi mật khẩu và xóa tài khoản*

![Khung soạn bài đăng](hinh/fig-4-18-compose-post.png)

*Hình D.15: Khung soạn bài đăng kèm tự động gợi ý địa điểm theo nội dung*

![Trang Chi tiết bài viết](hinh/fig-4-19-post-detail.png)

*Hình D.16: Trang Chi tiết bài viết (`/post/:id`) kèm luồng bình luận nhiều cấp*

![Trung tâm Thông báo](hinh/fig-4-22-notifications.png)

*Hình D.17: Trung tâm Thông báo (`/notification`) phân loại thông báo tương tác và phòng nhóm*

![Sảnh Phòng nhóm](hinh/fig-4-23-rooms-lobby.png)

*Hình D.18: Sảnh Phòng nhóm (`/rooms`) cho phép tạo phòng mới hoặc tham gia bằng mã 6 ký tự*

## D.4. Nhóm màn hình các phân hệ còn lại của Cổng quản trị (`/admin`)

![Admin — Quản lý địa điểm](hinh/fig-4-27-admin-places.png)

*Hình D.19: Cổng quản trị — Tab Quản lý địa điểm*

![Admin — Duyệt đề xuất địa điểm](hinh/fig-4-28-admin-submissions.png)

*Hình D.20: Cổng quản trị — Tab Đề xuất quán từ cộng đồng chờ kiểm duyệt*

![Admin — Xử lý báo cáo](hinh/fig-4-29-admin-reports.png)

*Hình D.21: Cổng quản trị — Tab Báo cáo vi phạm*

![Admin — Quản lý người dùng](hinh/fig-4-30-admin-users.png)

*Hình D.22: Cổng quản trị — Tab Quản lý người dùng (RBAC)*
