# AGENTS.md

Guidance for AI agents and contributors working in this repository.

## What this is

**Helm** is a multi-tenant project-management platform (personal and corporate
workspaces) built for the Hult Cohort Developer Program. It supports accounts,
workspaces, projects, tasks with assignment and status workflows, milestones,
budget, capital, and AI-assisted suggestions.

## Stack

- **Backend:** Express + Prisma ORM (PostgreSQL). JWT auth + bcrypt, role-based
  access control (`viewer < member < admin < owner`).
- **Frontend:** React + Vite + TypeScript, React Router, TanStack Query.
- **Deployment:** Vercel — static frontend on the CDN, Express API as a
  serverless function (`api/index.js`), Postgres (Neon/Vercel Postgres).

## Layout

```
src/
  server.js            Express app: routers under /api, /health, static SPA in prod
  index.js             Local entry point (app.listen)
  prisma.js            Prisma client singleton
  lib/                 auth (jwt/bcrypt), enums, http helpers
  middleware/          requireAuth, RBAC (requireWorkspaceRole, loadProjectWithRole)
  routes/              auth, workspaces, projects, tasks, milestones, budget, capital, suggestions
  services/ai.js       AI suggestions (LLM + heuristic fallback)
api/index.js           Vercel serverless entry (exports the Express app)
prisma/
  schema.prisma        Data model (PostgreSQL)
  seed.js              Demo data
web/                   React + Vite frontend
```

## Conventions

- ES modules throughout (`"type": "module"`).
- Status/role/kind fields are validated strings (see `src/lib/enums.js`), not DB
  enums, to keep the model portable.
- All API routes live under `/api`; the frontend calls same-origin `/api/*`.
- No secrets in the repo. Configuration comes from environment variables; see
  `.env.example`. `.env` is gitignored.

## Local development

See `README.md`. In short: `npm install`, set `DATABASE_URL` to a Postgres
instance, `npm run db:push`, `npm run db:seed`, then `npm run dev` (API) and
`npm run dev:web` (UI).

## Checks before opening a PR

- `npm run smoke` — server boots and `/health` responds (no DB needed).
- `npm test` — API tests (needs a Postgres `DATABASE_URL` and `db:push` first).
- `npm run build:web` — frontend builds.
