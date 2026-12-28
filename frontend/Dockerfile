





FROM oven/bun:1.3.14-alpine AS builder
WORKDIR /app

COPY package.json bun.lock ./
COPY packages packages
COPY backend/package.json backend/
COPY frontend/package.json frontend/


RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts --filter frontend

COPY frontend frontend

COPY data/places.json data/places.json
COPY data/images data/images

ARG VITE_APP_ORIGIN=""
ARG VITE_ENABLE_MOCKS="false"
ARG VITE_DEV_BYPASS_AUTH="false"
ARG VITE_MOCK_SCENARIO="ok"
WORKDIR /app/frontend
RUN VITE_APP_ORIGIN="$VITE_APP_ORIGIN" bun scripts/copy-cold-start-images.mjs \
  && VITE_APP_ORIGIN="$VITE_APP_ORIGIN" bun ./node_modules/typescript/bin/tsc -b \
  && VITE_APP_ORIGIN="$VITE_APP_ORIGIN" \
     VITE_ENABLE_MOCKS="$VITE_ENABLE_MOCKS" \
     VITE_DEV_BYPASS_AUTH="$VITE_DEV_BYPASS_AUTH" \
     VITE_MOCK_SCENARIO="$VITE_MOCK_SCENARIO" \
     bun ./node_modules/vite/bin/vite.js build





FROM nginx:1.27.5-alpine AS runtime

RUN apk add --no-cache openssl \
  && mkdir -p /etc/nginx/certs

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 443

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-check-certificate -qO- https://127.0.0.1/ >/dev/null 2>&1 || exit 1

CMD ["sh", "-c", "if [ ! -f /etc/nginx/certs/cert.pem ]; then openssl req -x509 -nodes -newkey rsa:2048 -days 365 -keyout /etc/nginx/certs/key.pem -out /etc/nginx/certs/cert.pem -subj '/CN=localhost'; fi && exec nginx -g 'daemon off;'"]
