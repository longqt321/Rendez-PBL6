# syntax=docker/dockerfile:1.7.0
# API RendeZ — Production Multi-stage Build bằng Bun & BuildKit.
#
# deps      : cài đủ deps (kể cả devDeps cho prisma CLI & build).
# prod-deps : chỉ cài production deps cho runtime (loại testcontainers, prisma CLI, @types/*...).
# prisma-gen: sinh Prisma/Kysely client — chỉ rebuild khi packages/ hoặc backend/prisma/ đổi.
# migrator  : chạy `prisma migrate deploy` + `seed.ts` (không phụ thuộc `bun build`).
# builder   : bundle server (`backend/src` tách riêng khỏi `data/`, `test/`, `scripts/`).
# runtime   : image chạy nhẹ nhất với `prod-deps` + `dist` + `generated`.

FROM oven/bun:1.3.14 AS deps
WORKDIR /app

COPY package.json bun.lock ./
COPY packages/schema/package.json packages/schema/
COPY backend/package.json backend/
COPY frontend/package.json frontend/

RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts --filter @rendez/api

FROM oven/bun:1.3.14 AS prod-deps
WORKDIR /app

COPY package.json bun.lock ./
COPY packages/schema/package.json packages/schema/
COPY backend/package.json backend/
COPY frontend/package.json frontend/

RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts --production --filter @rendez/api

FROM deps AS prisma-gen
WORKDIR /app

COPY packages packages
COPY backend/prisma backend/prisma
COPY backend/prisma.config.ts backend/prisma.config.ts

ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
WORKDIR /app/backend
RUN --mount=type=cache,target=/root/.cache/prisma \
    bun run db:generate

FROM prisma-gen AS migrator
WORKDIR /app/backend
COPY backend/src src
COPY backend/scripts scripts
COPY backend/data/places.json data/places.json
USER bun
CMD ["sh", "-c", "bun run db:deploy && bun run scripts/seed.ts"]

FROM prisma-gen AS builder
WORKDIR /app/backend
COPY backend/tsconfig.json tsconfig.json
COPY backend/src src
RUN bun build src/server.ts src/worker.ts --target bun --outdir dist \
  --external bullmq --external ioredis --external sharp --external onnxruntime-node

FROM oven/bun:1.3.14 AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=prod-deps /app/node_modules node_modules
COPY --from=prod-deps /app/backend/node_modules backend/node_modules
COPY --from=builder /app/backend/dist backend/dist
COPY --from=builder /app/backend/generated backend/generated
COPY --from=builder /app/backend/package.json backend/package.json
COPY --from=builder /app/packages packages
COPY backend/scripts/start-cluster.sh backend/scripts/start-cluster.sh
RUN mkdir -p /app/backend/data/uploads /app/backend/data/tile-cache && chown -R bun:bun /app/backend/data

USER bun

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e "const r = await fetch('http://127.0.0.1:8000/healthz'); process.exit(r.ok ? 0 : 1)"

CMD ["sh", "backend/scripts/start-cluster.sh"]
