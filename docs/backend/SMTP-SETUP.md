# Cấu hình SMTP gửi mail (xác thực email & đặt lại mật khẩu)

> Cập nhật **12/2026** theo tài liệu chính thức của Gmail và Resend:
> [Gmail app passwords](https://support.google.com/mail/answer/185833),
> [Resend SMTP](https://resend.com/docs/send-with-smtp),
> [Resend API key](https://resend.com/docs/create-an-api-key),
> [Resend domain](https://resend.com/docs/add-a-domain).
> Dùng để bật hai luồng email giao dịch:
> `POST /api/v1/auth/send-verification-email` (xác thực email sau đăng ký) và
> `POST /api/v1/auth/request-password-reset` (quên mật khẩu).
>
> Backend dùng **nodemailer** với SMTP chuẩn, nên đổi nhà cung cấp chỉ cần đổi biến môi
> trường. Khi chưa có SMTP, dev/test ghi link vào log (`DEV ONLY — ...`) nếu
> `DEMO_AUTO_VERIFY_EMAIL=false`; production không ghi token và mail không gửi được.

## Chọn cách gửi mail

| Cách | Có cần domain? | Miễn phí | Phù hợp |
| --- | --- | --- | --- |
| **Gmail SMTP + App Password** | **Không** | Có, giới hạn ~500 người nhận/ngày với Gmail cá nhân | **Khuyến nghị khi chưa có domain** — gửi được tới bất kỳ ai |
| **Resend** | **Có** (phải xác minh DNS) | 3.000 email/tháng, 100/ngày (12/2026) | Deploy lâu dài, muốn địa chỉ `@tenmien` riêng, log/dashboard đẹp |
| **Mailtrap Sandbox** | Không | Có | Dev/test — hộp thư ảo, không gửi ra người thật |
| Brevo / Amazon SES | Thường cần domain để gửi đẹp | Có hạn mức | Khi đã có domain |

**"Domain" là gì?** Là phần sau dấu `@` trong địa chỉ email, ví dụ `rendez.vn` trong
`no-reply@rendez.vn`. Domain phải thuê theo năm (cỡ vài chục nghìn đến vài trăm nghìn
đồng/năm tuỳ đuôi và nhà đăng ký), rồi trỏ DNS về nhà cung cấp mail. Resend bắt buộc xác minh
DNS (DKIM/SPF) để chứng minh bạn sở hữu domain, tránh bị giả mạo. Vì vậy Resend không cho gửi
từ `@gmail.com` của bạn; địa chỉ test `onboarding@resend.dev` chỉ gửi được tới **đúng email
chủ tài khoản Resend**.

Nếu **chưa có domain**, dùng **Gmail SMTP** ở mục 1: không tốn tiền, không cần DNS, gửi được
tới người khác. Khi nào có domain thì chuyển sang Resend ở mục 2.

## 1. Gmail SMTP — không cần domain, gửi được tới mọi người

1. Bật **2-Step Verification** cho tài khoản Google cá nhân (Google Account -> **Security**).
   - Không dùng tài khoản công ty/trường học nếu admin chặn App Password; không dùng tài khoản
     chỉ bật 2FA bằng security key hoặc có Advanced Protection.
2. Vào thẳng https://myaccount.google.com/apppasswords (hoặc Google Account -> **Security** ->
   tìm **App passwords**) -> nhập tên ứng dụng (ví dụ `Rendez`) -> **Create**.
3. Copy mật khẩu **16 ký tự** hiện ra (bỏ dấu cách khi điền). Đây **không phải** mật khẩu đăng
   nhập Google; mật khẩu thường sẽ bị từ chối.
4. Điền vào `backend/.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your.account@gmail.com
SMTP_PASSWORD=abcdefghijklmnop
MAIL_FROM=Rendez <your.account@gmail.com>
# Local/demo: chỉ fallback tự kích hoạt khi SMTP gửi thất bại; mail gửi thành công vẫn bắt buộc bấm link.
DEMO_AUTO_VERIFY_EMAIL=true
```

- `SMTP_PORT=465` dùng SMTPS (backend tự đặt `secure: true`); nếu bị chặn cổng, thử `587`
  (STARTTLS).
- `SMTP_USER` phải là **đầy đủ địa chỉ Gmail**. `MAIL_FROM` nên trùng địa chỉ đó (Gmail có thể
  tự viết lại `From` thành tài khoản đã đăng nhập nếu khác).
- Tài khoản Gmail cá nhân gửi khoảng **500 người nhận/ngày** (mỗi người nhận tính một lượt);
  đủ cho đồ án/demo. Không dùng để gửi hàng loạt; email có thể vào mục spam, nhất là khi người
  nhận chưa từng nhận thư từ bạn.
- Đổi mật khẩu Google sẽ **thu hồi toàn bộ App Password** — phải tạo lại và cập nhật
  `SMTP_PASSWORD`. Nếu nghi lộ, xoá App Password tại cùng trang trên rồi tạo cái mới.

Không cần đổi code: backend chỉ đọc `SMTP_*` + `MAIL_FROM`, đã hỗ trợ `smtp.gmail.com:465`.

## 2. Resend — khi đã có domain

### 2.1 Tạo API key

1. Vào https://resend.com -> đăng ký (gói Free không cần thẻ).
2. Dashboard -> **API keys** (https://resend.com/api-keys) -> **Create API Key**.
3. Permission: **Sending access**; (tuỳ chọn) giới hạn gửi từ domain đã xác minh.
4. Copy key dạng `re_...` **ngay** (chỉ hiện một lần).

### 2.2 Thêm và xác minh domain

Resend yêu cầu domain đã xác minh để gửi tới bất kỳ người nhận nào.

1. Dashboard -> **Domains** -> **Add Domain**.
2. Nhập domain, khuyến nghị subdomain riêng cho mail, ví dụ `mail.tenmien.vn`.
3. Chọn **Region** gần người nhận nhất (ví dụ Singapore nếu có).
4. Mở tab **Records**, copy **nguyên văn** các bản ghi DKIM/SPF (có thể là `CNAME` hoặc
   `TXT`/`MX` tuỳ Resend sinh) vào DNS của domain.
   - Nếu DNS là Cloudflare và bản ghi là `CNAME`, để **DNS only** (đám mây xám), không bật proxy.
5. Đợi trạng thái **Verified** (thường vài phút đến 15 phút, tối đa có thể tới 72 giờ); bấm
   **Restart verification** nếu cần.
6. Nên thêm bản ghi **DMARC** để giảm nguy cơ vào spam.
7. `MAIL_FROM` phải dùng đúng domain/subdomain đã xác minh: xác minh `mail.tenmien.vn` thì gửi
   được từ `no-reply@mail.tenmien.vn`, không gửi được từ `@tenmien.vn`.

### 2.3 Thông số SMTP Resend

| Tham số | Giá trị |
| --- | --- |
| Host | `smtp.resend.com` |
| Port | `465` hoặc `2465` (SMTPS) / `587`, `25`, `2587` (STARTTLS) |
| Username | `resend` |
| Password | API key (`re_...`) |
| From | Địa chỉ thuộc domain đã xác minh |

```env
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_USER=resend
SMTP_PASSWORD=re_xxxxxxxxxxxx
MAIL_FROM=Rendez <no-reply@mail.tenmien.vn>
DEMO_AUTO_VERIFY_EMAIL=true
```

### 2.4 Test nhanh khi chưa muốn xác minh domain

`MAIL_FROM=Rendez <onboarding@resend.dev>` chỉ gửi được tới **đúng email tài khoản Resend** —
dùng để tự thử luồng, không gửi được cho người khác.

## 3. Biến môi trường & vận hành

`mailConfigured` bật khi có đủ `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`.
`SMTP_PORT` mặc định `465`. Không commit credentials: `.env` đã nằm trong `.gitignore`.

`DEMO_AUTO_VERIFY_EMAIL`: mặc định `false` trong `backend/.env.example` và `compose.yaml`.
Khi đặt `true` (chỉ có tác dụng khi `NODE_ENV != production`): nếu SMTP gửi **thành công**, mail
thật vẫn gửi và tài khoản vẫn phải bấm link xác thực; chỉ khi SMTP gửi thất bại hoặc chưa cấu
hình thì backend mới tự đánh dấu email đã xác thực (log `DEMO_AUTO_VERIFY_EMAIL=true — tự động
kích hoạt...`). **Demo local hiện đặt `true`** trong root `.env` để không chặn nếu Gmail SMTP lỗi;
response `/register` khi đó vẫn có thể báo `requiresVerification: true`, chỉ cần đăng nhập lại.
Muốn kiểm thử chặt luồng chờ xác thực thì đặt `false` rồi recreate `api`. Production luôn bỏ qua
cờ này.

- **Local:** điền `SMTP_*` + `MAIL_FROM` vào `backend/.env`; `compose.yaml` đọc qua `env_file`
  nhưng ghi đè `DEMO_AUTO_VERIFY_EMAIL` bằng giá trị từ root `.env`/shell. `bun run dev:api`
  đọc trực tiếp `backend/.env`.
- **Production:** thêm cùng các biến vào env file cạnh compose (`/srv/rendez/.env`) và truyền
  `--env-file` (xem `docs/HUONG-DAN-CHAY-VA-NGHIEM-THU.md` mục 2). `deploy/compose.prod.yml` đã
  map sẵn `SMTP_*` + `MAIL_FROM` vào container `api`; production không log link/token khi gửi
  thất bại.

### Tuỳ chọn: Mailtrap Sandbox (dev, không gửi ra người thật)

1. Đăng ký [mailtrap.io](https://mailtrap.io) -> **Email Testing** -> **Inboxes** -> **My Inbox**.
2. Mở **SMTP Settings** / **Integrations** của inbox, chọn Nodemailer/SMTP để lấy host, port,
   user, pass.
3. Điền `SMTP_HOST=sandbox.smtp.mailtrap.io`, `SMTP_PORT=2525`, `SMTP_USER`, `SMTP_PASSWORD`,
   `MAIL_FROM=Rendez <no-reply@rendez.local>`.

## 4. Khởi động lại và kiểm tra

```bash
# Local Docker
docker compose up -d --build api
# hoặc dev trực tiếp
cd backend && bun run dev
```

1. Mở app -> **Đăng ký** một tài khoản mới -> hộp thư nhận email **"Xác thực email Rendez"**
   -> bấm **Xác thực email** -> FE chuyển về `/verify-email?verified=1` -> đăng nhập được.
   Thử với một địa chỉ email khác (bạn bè/người thân) để xác nhận gửi ra ngoài được.
2. Mở app -> **Quên mật khẩu** -> nhập email -> nhận email **"Đặt lại mật khẩu Rendez"** ->
   đặt mật khẩu mới -> đăng nhập lại.
3. Gửi lại mail xác thực: `POST /api/v1/auth/send-verification-email` với `{"email":"..."}`.
4. Nếu dùng Resend: kiểm tra **Emails** (https://resend.com/emails) — mail gửi qua SMTP cũng
   xuất hiện ở đây. Với Gmail: kiểm tra hộp thư **Đã gửi** của tài khoản.
5. Nếu chưa cấu hình SMTP (dev/test) và `DEMO_AUTO_VERIFY_EMAIL=false`: xem log API
   `docker compose logs api | grep "DEV ONLY"` để lấy link xác thực/đặt lại mật khẩu.
   Production không bao giờ ghi token/link vào log.
6. Nếu muốn kiểm tra fallback (SMTP lỗi): log có `Gửi email xác thực thất bại` và
   `DEMO_AUTO_VERIFY_EMAIL=true — tự động kích hoạt...`; tài khoản đã `emailVerified=true`,
   đăng nhập lại sẽ vào app. Khi SMTP hoạt động bình thường, log có
   `Đã gửi email xác thực` / `Đã gửi email đặt lại mật khẩu`.

Lỗi thường gặp:

| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| Gmail `535-5.7.8 Username and Password not accepted` | dùng mật khẩu Google thường hoặc App Password sai | bật 2FA, tạo App Password 16 ký tự và điền không dấu cách |
| Không thấy mục App passwords | tài khoản công ty/trường học, chỉ có security-key 2FA hoặc Advanced Protection | dùng Gmail cá nhân khác, hoặc chuyển sang Resend nếu có domain |
| Mail tới người khác không được, chỉ tới email mình | đang dùng `onboarding@resend.dev` | dùng Gmail SMTP (mục 1) hoặc xác minh domain Resend |
| Resend `403 domain mismatch` | `MAIL_FROM` không thuộc domain đã verified | sửa `MAIL_FROM` khớp domain đã xác minh |
| Kết nối SMTP timeout | cổng bị chặn hoặc sai TLS mode | Gmail: `465` hoặc `587`; Resend: `465` (SMTPS) / `587`/`2587` (STARTTLS) |
| Resend `535`/auth failed | API key sai, hết hạn hoặc đã revoke | tạo key mới trong **API keys** |
| Mail vào spam | thiếu DKIM/SPF/DMARC (Resend) hoặc gửi từ Gmail tới người lạ | kiểm tra DNS/DMARC; nhờ người nhận kiểm tra Spam; tránh gửi hàng loạt |
| Đăng nhập báo email chưa xác thực | chưa bấm link hoặc mail chưa gửi tới người nhận | gửi lại mail xác thực; kiểm tra log `Gửi email ... thất bại` |
| Đăng ký báo cần xác thực nhưng không có mail, đăng nhập lại được ngay | SMTP lỗi + `DEMO_AUTO_VERIFY_EMAIL=true` đã tự kích hoạt email | xem log `Gửi email ... thất bại` để sửa SMTP; muốn chặn cứng luồng chờ xác thực thì đặt `DEMO_AUTO_VERIFY_EMAIL=false` rồi recreate `api` |
| Log `Gửi email ... thất bại` | lỗi SMTP/circuit breaker sau 2 lần lỗi liên tiếp | sửa cấu hình; breaker nửa mở sau 60 giây, timeout mỗi lần 4 giây |

## 5. Ghi chú vận hành

- **Resend Free (12/2026):** 3.000 email/tháng, 100 email/ngày, 3 domain. Vượt hạn mức, Resend
  trả lỗi SMTP và backend log thất bại.
- **Không log token ở production:** khi gửi mail thất bại, production chỉ ghi nhận lỗi, không
  ghi link/token.
- **Bảo mật:** App Password / API key chỉ nằm trong `.env` (đã gitignore). Nếu nghi lộ, thu hồi
  ngay (Gmail: xoá App Password; Resend: revoke trong **API keys**) và tạo cái mới.
- **Rate limit:** `request-password-reset` và `send-verification-email` có rate limit riêng để
  tránh spam/cạn quota từ một IP/người dùng.
- **Bỏ qua SMTP khi dev:** để trống `SMTP_*` API vẫn chạy bình thường và in link `DEV ONLY`
  vào log (khi `DEMO_AUTO_VERIFY_EMAIL=false`). Demo local hiện đặt
  `DEMO_AUTO_VERIFY_EMAIL=true` làm fallback khi SMTP lỗi; SMTP gửi thành công vẫn gửi mail thật
  và bắt buộc xác thực. Production luôn tắt fallback này.
