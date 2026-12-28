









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
COPY data/places.json /app/data/places.json
RUN mkdir -p /home/bun/.cache && chown -R bun:bun /home/bun/.cache
USER bun
CMD ["sh", "-c", "bun run db:deploy && bun run scripts/seed.ts && bun run scripts/embed-places.ts"]

FROM prisma-gen AS builder
WORKDIR /app/backend
COPY backend/tsconfig.json tsconfig.json
COPY backend/src src
RUN bun build src/server.ts --target bun --outdir dist \
  --external sharp --external onnxruntime-node

FROM oven/bun:1.3.14 AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    DATA_DIR=/app/backend/data

COPY --from=prod-deps /app/node_modules node_modules
COPY --from=prod-deps /app/backend/node_modules backend/node_modules
COPY --from=builder /app/backend/dist backend/dist
COPY --from=builder /app/backend/generated backend/generated
COPY --from=builder /app/backend/package.json backend/package.json
COPY --from=builder /app/packages packages
COPY backend/data/models/hetero-lightgcn.json backend/data/models/hetero-lightgcn.json
COPY backend/data/models/pr-stem.json backend/data/models/pr-stem.json
COPY backend/data/models/rendez-place-tokens.json backend/data/models/rendez-place-tokens.json
RUN mkdir -p /app/backend/data/uploads /app/backend/data/tile-cache && chown -R bun:bun /app/backend/data

USER bun

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e "const r = await fetch('http://127.0.0.1:8000/healthz'); process.exit(r.ok ? 0 : 1)"

CMD ["bun", "--smol", "backend/dist/server.js"]
