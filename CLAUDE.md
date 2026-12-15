# Rendez

Monorepo (`bun` workspaces): `frontend/` (React 19 + Vite + TypeScript + Tailwind 4 + shadcn base-nova), `backend/` (Node/Bun + TypeScript + Prisma + Postgres/pgvector + Redis), `packages/schema/`.

## Core Commands

- `bun run lint` — ESLint frontend + backend (enforces `docs/CONVENTIONS.md` rules)
- `bun run typecheck` — TypeScript check across `frontend` and `backend`
- `bun run test` / `bun run test:api` — frontend and backend test suites
- `bun run build:all` — full production build

## Authoritative Docs (Single Source of Truth)

- UI & code conventions: `docs/CONVENTIONS.md`
- Architecture decisions: `docs/DECISIONS.md`
- Tech stack & versions: `docs/STACK.md`
- Mistake log & machine-checked bans: `docs/LESSONS.md`, `docs/banned-phrases.json`
- Out-of-scope work: `docs/BACKLOG.md`
- Graph navigation: `.agents/rules/graphify.md`
