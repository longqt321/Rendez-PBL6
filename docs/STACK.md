# STACK

Phiên bản đã cài thực tế (đọc từ `node_modules/*/package.json`), không phải version trong `package.json`.

| Gói                                            | Version cài    | Vai trò                                                                                                                    |
| ---------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------- |
| react / react-dom                              | 19.3.1         | UI runtime                                                                                                                 |
| vite                                           | 8.3.6          | Build tool (dùng rolldown)                                                                                                 |
| typescript                                     | 6.0.3          | Type checker                                                                                                               |
| tailwindcss / @tailwindcss/vite                | 4.3.5          | Styling (CSS-first, không có `tailwind.config.js`)                                                                         |
| @base-ui/react                                 | 1.9.0          | Headless primitives (nền của shadcn style `base-nova`)                                                                     |
| shadcn                                         | 4.23.0         | CLI sinh component + `shadcn/tailwind.css`                                                                                 |
| cn                                             | 0.2.6          | Merge class Tailwind (thay `clsx` + `tailwind-merge`)                                                                      |
| class-variance-authority                       | 0.7.1          | Variant API cho component                                                                                                  |
| @fontsource-variable/geist                     | 5.3.0          | Font sans self-hosted cho nội dung toàn ứng dụng                                                                          |
| @fontsource-variable/fraunces                  | 5.3.0          | Font serif display self-hosted (`wght.css`) cho tiêu đề `h1` & `.font-display`                                              |
| tw-animate-css                                 | 1.4.0          | Animation utilities cho Tailwind 4                                                                                         |
| next-themes                                    | 0.4.6          | Sáng/tối, gắn class `dark` lên `<html>`                                                                                    |
| react-router                                   | 8.5.1          | Routing                                                                                                                    |
| @tanstack/react-query                          | 5.106.1        | Server state (mọi dữ liệu từ API)                                                                                          |
| zod                                            | 4.6.7          | Schema validation — dùng ở `settings-page`, `review-form`, dialog bộ sưu tập                                               |
| react-hook-form / @hookform/resolvers          | 7.91.0 / 7.0.3 | Form + cầu nối zod (xem `CONVENTIONS.md` §8)                                                                          |
| axios                                          | 1.21.0         | HTTP client                                                                                                                |
| sonner                                         | 2.0.8          | Toast — dùng qua `toast()` và `<Toaster>` ở `app-provider`                                                                 |
| lucide-react                                   | 1.70.0         | Icon                                                                                                                       |
| vitest / jsdom                                 | (bun.lock)     | Test runner + môi trường DOM (D-037)                                                                                       |
| @testing-library/react / user-event / jest-dom | (bun.lock)     | Test component theo hành vi người dùng (D-037)                                                                             |
| husky / lint-staged                            | (bun.lock)     | Pre-commit hook: prettier + eslint trên file staged (D-037)                                                                |
| @uidotdev/usehooks                             | 2.4.1          | `useGeolocation`, `useIntersectionObserver`, `useDebounce`, `useSessionStorage`, `useMediaQuery` — thay hook tự viết (D-025) |
| leaflet / react-leaflet                        | 1.9.4 / 5.0.0  | Bản đồ tương tác và mini-map trang quán                                                                                     |
| supercluster                                   | 9.1.0          | Gom cụm pin bản đồ theo viewport/zoom                                                                                       |
| @tanstack/react-table                          | 9.3.1          | Bảng dữ liệu phân trang/sắp xếp (Cổng quản trị `/admin`)                                                                    |
| nuqs                                           | 2.10.3         | Đồng bộ bộ lọc & tab với URL (search params có kiểu)                                                                        |
| recharts                                       | 3.8.0          | Biểu đồ tổng quan và xu hướng 14 ngày trên `/admin`                                                                         |
| motion                                         | 14.14.0        | Animation/transition khai báo (`motion/react`)                                                                              |
| react-dropzone                                 | 20.2.1         | Chọn ảnh kéo-thả khi soạn bài/đánh giá                                                                                      |
| embla-carousel-react                           | 8.6.0          | Carousel ảnh (thư viện ảnh địa điểm)                                                                                        |
| yet-another-react-lightbox                     | 3.33.1         | Xem ảnh toàn màn hình                                                                                                       |
| cmdk                                           | 1.1.1          | Combobox tìm kiếm địa điểm trong composer                                                                                   |
| es-toolkit                                     | 1.53.2         | Tiện ích functional (debounce, groupBy…) thay helper tự viết                                                                |
| date-fns                                       | 4.4.0          | Định dạng và tính toán thời gian                                                                                            |
| @turf/distance / @turf/helpers                 | 7.4.0          | Tính khoảng cách địa lý phía client và backend (`recommendations-ranking.ts`, `hybrid.ts`)                                   |
| leaflet.tilelayer.fallback                     | 1.0.4          | Fallback nhiều nhà cung cấp tile OSM khi một nguồn lỗi                                                                       |
| escape-html                                    | 1.0.3          | Thoát ký tự khi dựng thẻ chia sẻ/OG phía client                                                                              |
| vite-plugin-pwa / vite-plugin-compression2      | 2.0.0 / 2.5.4  | Service worker (chỉ production) và nén Brotli/Gzip asset                                                                    |
| fast-check                                     | 4.11.0         | Property-based testing cho bất biến dữ liệu và chống ReDoS                                                                  |

## Runtime

- Node `v24.11.0` (chỉ dùng cho vài script `.mjs` trong `frontend/scripts/`), Bun `1.3.14` (runtime chính: dev, build, test, Redis client)
- Package manager: **Bun** (`bun.lock`, `packageManager: bun@1.3.14`)

## Lệnh

```bash
bun run dev          # vite dev server :5173
bun run build        # tsc -b && vite build
bun run typecheck    # tsc -b --pretty
bun run lint         # eslint .
bun run format       # prettier --write .
bun run format:check # prettier --check .
bun run test         # vitest run
bun run test:watch   # vitest (watch)
```

## Alias

`@/*` → `src/*`, khai báo ở 3 nơi phải khớp nhau:
`vite.config.ts` (`resolve.alias`), `tsconfig.app.json` (`paths`), `tsconfig.json` (`paths`).

## Cấu trúc thư mục

Kiến trúc: **Feature-based + App-level**. Chi tiết lý do ở `DECISIONS.md` D-005.

```
src/
├── app/                    # cấu hình cấp ứng dụng, KHÔNG chứa business logic
│   ├── providers/
│   │   ├── app-provider.tsx    # gộp toàn bộ provider
│   │   ├── query-provider.tsx  # QueryClientProvider
│   │   └── theme-provider.tsx  # next-themes (sáng/tối)
│   ├── router/
│   │   ├── index.tsx           # createBrowserRouter + RouterProvider
│   │   └── routes.tsx          # khai báo route
│   └── app.tsx             # root component
│
├── assets/                 # tài nguyên tĩnh
│   ├── fonts/
│   ├── icons/
│   └── images/
│
├── components/             # chỉ component dùng ở NHIỀU nơi
│   ├── ui/                 # shadcn sinh ra, không sửa tay
│   ├── layout/             # app-shell, nav, theme toggle
│   ├── shared/             # cover-image, safe-image, image-lightbox, place-placeholder…
│   └── dev/                # api-debug-overlay (chỉ dev)
│
├── features/               # 14 feature, mỗi feature tự quản api/components/hooks/lib/pages/types
│   ├── admin/              # /admin: 5 phân hệ quản trị
│   ├── auth/               # login, register, forgot/reset-password, verify-email
│   ├── collections/        # /collections/:id
│   ├── location/           # địa danh thành phố, đồng bộ GPS
│   ├── not-found/          # trang 404
│   ├── notification/       # /notification (SSE)
│   ├── places/             # /discover, /map, /discover/:id
│   ├── profile/            # /profile, /u/:handle
│   ├── rooms/              # /rooms, /rooms/:code (SSE)
│   ├── saved/              # /saved
│   ├── search/             # /search
│   ├── settings/           # /settings (RHF + zod)
│   ├── social/             # /social, /post/:id
│   └── static/             # /terms, /privacy
│
├── hooks/                  # use-infinite-scroll, use-breakpoint, use-multi-image-upload, use-user-location (+ geolocation-watcher.tsx)
├── lib/                    # tiện ích & cấu hình thư viện dùng chung
│   ├── axios.ts            # axios instance (interceptor auth, trace id)
│   ├── api-contracts.ts    # kiểu request/response bám `@rendez/schema`
│   ├── env.ts              # đọc & kiểm tra `import.meta.env`
│   ├── events.ts           # gửi `POST /events` (batch)
│   ├── idempotency.ts      # sinh `Idempotency-Key`
│   ├── media-upload.ts     # xin presigned URL, PUT R2, fallback local
│   ├── constants.ts        # giới hạn ký tự + toạ độ Đà Nẵng
│   ├── format.ts           # formatCount/Number/Rating/Date/RelativeTime/Distance/Coordinate
│   ├── share.ts            # Web Share API + fallback clipboard
│   └── utils.ts            # cn()
│
├── mocks/                  # mock in-memory — CHỈ nạp khi `VITE_ENABLE_MOCKS=true` (test, `dev:mock`, E2E)
│   ├── server.ts           # axios adapter định tuyến sang `mocks/server/*`
│   ├── server/             # routes-places, routes-social-auth, routes-rooms, routes-admin, db-core…
│   ├── scenarios.ts        # kịch bản ok/slow/empty/server-error/unauthorized/offline/media-unavailable
│   ├── ranking.ts          # xếp hạng mô phỏng server
│   ├── text.ts             # chuẩn hoá tiếng Việt phía server
│   ├── types.ts            # type bản ghi nội bộ
│   └── fixtures/           # places (đọc chung `data/places.json`), posts, users, reviews, comments, collections, notifications
│
├── types/                  # kiểu dùng chung toàn app (Page<T>…)
├── index.css
├── main.tsx
└── vite-env.d.ts           # khai báo type cho import.meta.env
```

### Route

| Route                | Trang                         | Ghi chú                                                                   |
| -------------------- | ----------------------------- | ------------------------------------------------------------------------- |
| `/`                  | redirect → `/discover`        |                                                                           |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | `features/auth` | Ngoài `AppShell`, vòng đời tài khoản                                      |
| `/discover`          | `features/places`             | Lưới 3 cột PC / 2 cột masonry mobile, lọc + sắp xếp, dải gợi ý           |
| `/discover/:id`      | `features/places`             | Chi tiết địa điểm: breadcrumb + tabs + rating                             |
| `/map`               | `features/places`             | Bản đồ cụm pin theo bbox, dùng chung bộ lọc URL với `/discover`           |
| `/social`            | `features/social`             | Feed cộng đồng (`?filter=` trên URL) + composer + thread bình luận        |
| `/post/:id`          | `features/social`             | Chi tiết bài đăng: preview + thread bình luận 2 cột (PC)                  |
| `/notification`      | `features/notification`       | Tab Tất cả / Đề xuất địa điểm, cập nhật SSE                               |
| `/profile`           | `features/profile`            | Hồ sơ của mình (bắt buộc đăng nhập)                                       |
| `/u/:handle`         | `features/profile`            | Hồ sơ người khác (follow, kiểm tra riêng tư)                              |
| `/search`            | `features/search`             | Đọc `?q=` từ URL, tab Địa điểm / Bài đăng / Người; `q` rỗng → `/discover` |
| `/saved`             | `features/saved`              | Bài viết, địa điểm và bộ sưu tập đã lưu (bắt buộc đăng nhập)             |
| `/collections/:id`   | `features/collections`        | Chi tiết bộ sưu tập, sắp xếp thứ tự và ghi chú từng địa điểm            |
| `/rooms`             | `features/rooms`              | Sảnh tạo hoặc nhập mã tham gia phòng nhóm                                 |
| `/rooms/:code`       | `features/rooms`              | Phòng nhóm cộng tác: bản đồ pin thành viên, đề xuất quán & tiêu chí (SSE) |
| `/settings`          | `features/settings`           | Cài đặt hồ sơ, tùy chọn thông báo và xóa tài khoản an toàn              |
| `/admin`             | `features/admin`              | Cổng quản trị 5 phân hệ (Tổng quan, Báo cáo, Đề xuất quán, Địa điểm, Người dùng) |
| `/terms`, `/privacy` | `features/static`             | Điều khoản sử dụng (bắt buộc khi đăng ký, hiển thị lần đầu đăng nhập) & Chính sách bảo mật |
| `*`                  | 404                           | Empty + link về `/discover`, render **trong** `AppShell`                  |

### Phân chia state

| Loại dữ liệu                                  | Nơi quản lý                                       |
| --------------------------------------------- | ------------------------------------------------- |
| Mọi dữ liệu từ API (địa điểm, bài, thông báo) | TanStack Query — server state                     |
| Sáng/tối                                      | `next-themes`                                     |
| Bộ lọc, URL tab                               | URL (`nuqs`)                                      |
| Form, dialog, UI cục bộ                       | React `useState` / `react-hook-form`              |
| Optimistic update (like/save/follow)          | `queryClient.setQueriesData` + rollback `onError` |

### Quy tắc

1. Component chỉ dùng trong một feature → đặt trong `features/<feature>/components/`, **không** lên `components/`.
2. Page chỉ ghép component và gọi hook. Không viết axios trực tiếp trong component.
3. Luồng API: Page → feature hook (`useQuery`/`useMutation`) → feature api → `lib/axios` → backend.
4. Không dùng Zustand/Context/TanStack Query chồng chéo cho cùng một dữ liệu.
5. Không tạo `index.ts` barrel cho toàn bộ thư mục — chỉ cho `features/<feature>/index.ts` khi thực sự cần.
6. Tên file `kebab-case`, component `PascalCase`, hàm/biến `camelCase`.
7. **Không đưa logic nghiệp vụ của backend lên frontend**: xếp hạng, chấm điểm, phát hiện địa điểm,
   sinh thông báo, phân trang, lọc dữ liệu đã tải hết — tất cả thuộc server. Frontend chỉ hiển thị
   dữ liệu server trả về và giữ UI state. Chi tiết: `DECISIONS.md` D-011.
8. Server **nhúng** dữ liệu liên quan vào response (`Post.place`, `PlaceSummary.isPublished`,
   `PlaceSuggestionNotification.postPlaceId`). Client không tra cứu id để tránh nguồn sự thật thứ hai.

### Mock (`src/mocks/`)

Backend Hono đã có và là nguồn sự thật duy nhất; `src/mocks/` chỉ còn là **server giả lập**
phục vụ unit/component test, `bun run dev:mock` và Playwright E2E — không nạp ở dev/prod thường.
`src/mocks/server.ts` là axios custom adapter implement cùng hợp đồng API, gắn vào instance qua
`adapter` trong `lib/axios.ts` khi `VITE_ENABLE_MOCKS=true`.

```
Component → hook → features/*/api/*.ts → lib/axios → mocks/server.ts (adapter) → "server"
```

| File / thư mục          | Vai trò                                                                 |
| ----------------------- | ----------------------------------------------------------------------- |
| `mocks/server.ts`       | Adapter định tuyến request sang các module `mocks/server/*`              |
| `mocks/server/*.ts`     | `routes-places`, `routes-social-auth`, `routes-rooms`, `routes-admin`, `db-core`, `http-utils` |
| `mocks/scenarios.ts`    | Kịch bản `ok` / `slow` / `empty` / `server-error` / `unauthorized` / `offline` / `media-unavailable` (`VITE_MOCK_SCENARIO`) |
| `mocks/ranking.ts`      | Xếp hạng đề xuất mô phỏng — **logic server**, frontend không import      |
| `mocks/text.ts`         | Chuẩn hoá tiếng Việt phía server                                        |
| `mocks/fixtures/`       | Dữ liệu mẫu: `posts`, `users`, `reviews`, `comments`, `collections`, `notifications` |
| `mocks/fixtures/cold-start-places.ts` | Đọc trực tiếp `data/places.json` (1.729 địa điểm) — dùng chung với seed backend |

> [!NOTE]
> Đặt `VITE_ENABLE_MOCKS` rỗng/`false` để luôn gọi backend thật ở dev, staging và production.
> Test và Playwright tự bật biến này trong script tương ứng.

### Chưa tạo (theo hướng dẫn: không tạo thư mục trống)

- `services/` — chỉ thêm khi có tích hợp ngoài (upload, maps) dùng ở nhiều feature.
- `stores/` — chỉ thêm khi có client state toàn cục thật sự (hiện chưa có; URL + TanStack Query đã đủ).

## Giao diện sáng/tối & font

| Lớp      | Cơ chế                               | Giá trị                       | Lưu ở                   |
| -------- | ------------------------------------ | ----------------------------- | ----------------------- |
| Sáng/tối | class `light` / `dark` trên `<html>` | `next-themes`                 | `localStorage["theme"]` |

- Chỉ còn một bộ token gốc trong `:root` / `.dark`; skin `retro` và `data-skin` đã bị cắt (2026-12-10).
- Nút đổi sáng/tối: `theme-toggle.tsx` trong [`app-shell.tsx`](../frontend/src/components/layout/app-shell.tsx).

### Font

| Vai trò  | Font                      | File import                               |
| -------- | ------------------------- | ----------------------------------------- |
| Body     | `Geist Variable` (sans)   | `@fontsource-variable/geist`              |
| Tiêu đề  | `Geist Variable` (sans)   | `@fontsource-variable/geist`              |
| Display  | `Fraunces Variable` (serif) | `@fontsource-variable/fraunces/wght.css` |

Chỉ dùng biến thể `wght.css` (trục `wght`) cho tiêu đề `.font-display`; không dùng `wonk.css`/`WONK 1`.
---

## Backend & Hạ tầng (hợp nhất từ `STACK-BE.md`)

| Thành phần / Gói | Phiên bản / Cấu hình | Vai trò |
|---|---|---|
| Bun | `1.3.14` | Runtime JS/TS, bundler (`bun build`), Redis client (`Bun.RedisClient`), test runner |
| `hono` | `4.13.17` | HTTP router, middleware, Zod validation |
| `prisma` + `@prisma/client` + `@prisma/adapter-pg` + `kysely` | `7.10.1` / `0.29.9` | ORM + Driver Adapter (`pg` pool `max: 20`, `statement_timeout=15000`) + Type-safe SQL builder (`prisma-kysely`) |
| PostgreSQL + `pgvector` + `pg_trgm` + `unaccent` + `pg_stat_statements` | `pgvector:0.8.7-pg17` | CSDL chính (38 model, 14 enum, 37 migration, chuẩn 3NF, HNSW `bit_hamming_ops` + rescore `halfvec(1024)`, partition `interaction_events`) |
| Redis (`redis:7-alpine`) | `0.2` CPU / `128MB` RAM (`--maxmemory 96mb`) | Rate limit, cache, dedupe `/events`, vị trí GPS đồng bộ (kèm fallback in-memory) |
| `better-auth` | `1.7.19` | Xác thực email/session (cookie HttpOnly) |
| `croner` | `11.1.0` | 4 cron nền trong tiến trình API đơn (`place-detect`, `refresh-affinity`, `event-retention`, `auth-cleanup`), khóa bằng `pg_try_advisory_lock`; múi giờ `Asia/Ho_Chi_Minh` |
| `pino` | `10.4.0` | Structured JSON logger + `redact` PII + `mixin` gắn `request_id`/`trace_id` |
| `cockatiel` | `^4.0.0` | Timeout & circuit breaker cho 4 phụ thuộc ngoài: embeddings (`encodeBreaker`), SMTP (`mailerBreaker`), tile OSM (`osmBreaker`) và Carto (`cartoBreaker`) |
| `@huggingface/transformers` + `onnxruntime-node` | `4.3.2` / `1.31.1` | Embedding `Xenova/bge-m3` (1024 chiều, int8 ONNX) qua `ml-service` HTTP; fallback local khi dev |
| `unstorage` (`fs-lite` driver) | `^2.0.0-beta.0` | Kho ảnh cục bộ `DATA_DIR/uploads` (mặc định `backend/data/uploads`, Docker `/app/backend/data/uploads`) làm fallback khi chưa cấu hình R2 (`MEDIA_LOCAL_FALLBACK`) |
| `aws4fetch` | `^1.0.20` | Ký AWS SigV4 cho presigned PUT lên Cloudflare R2 (TTL 600 giây, `backend/src/lib/r2.ts`) |
| `nodemailer` | `^10.5.0` | Gửi email xác thực đăng ký và đặt lại mật khẩu qua SMTP |
| `@turf/boolean-point-in-polygon` / `@turf/helpers` | `7.4.0` | Kiểm định toạ độ nằm trong đa giác 12 địa bàn Đà Nẵng khi làm sạch corpus |
| `sharp` | (bun.lock) | Sinh biến thể WebP 400w/800w, kiểm magic bytes ảnh upload |

### SSE & tác vụ nền

Sự kiện phòng nhóm và thông báo được phát qua **PostgreSQL `LISTEN/NOTIFY`**
(`backend/src/lib/pubsub.ts`), không dùng broker rời. API chạy **một tiến trình Bun đơn**
(`server.ts`); 4 cron nền dùng `croner` + `pg_try_advisory_lock` để chỉ một instance chạy mỗi job.
Embedding chạy ở container `ml-service` riêng (Python, `Xenova/bge-m3`); backend gọi qua
`EMBEDDING_SERVICE_URL=http://ml-service:8001`.
