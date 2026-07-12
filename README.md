# Helm - Project Management Platform

A multi-tenant project-management web app that works for both **personal** and
**corporate** use. The *Workspace* is the flexible container: a personal
workspace has one owner and a simplified UI, while a corporate workspace adds
members, roles, and a Team tab.

Built on the small Express task API this repo started from, now expanded into a
full stack:

- **Backend:** Express + Prisma ORM (SQLite for dev, Postgres-ready)
- **Auth:** JWT tokens + bcrypt password hashing, with role-based access control
- **Frontend:** React + Vite + TypeScript, React Router, TanStack Query
- **AI:** suggestion service using an OpenAI-compatible API, with a built-in
  heuristic fallback so it always works offline

## Sections (tabs)

- **Dashboard** - workspace overview: project stats, capital, and a focus panel
  for the selected project (task progress, budget, next milestone, top AI insight)
- **Timeline** - Gantt-style view of milestones with status and a project bar
- **Tasks** - Kanban board + list view; priority, assignee, due dates, statuses
- **Budget** - planned vs actual by line item and category, income/expense, net
- **Capital** - funding sources (equity/loan/grant/cash) and allocation to projects
- **AI Insights** - generated next steps, risks, budget and capital/runway advice
- **Team** (corporate only) - members and roles (owner/admin/member/viewer)
- **Reports** - completion %, on-track %, milestone/budget burn, status breakdown
- **Settings** - workspace profile, personal/corporate mode, create workspace, danger zone

## Prerequisites

- Node.js 20+ (CI uses Node 22)

## Setup

```bash
# 1. Install backend + frontend workspaces (also runs `prisma generate`)
npm install

# 2. Create the environment file
cp .env.example .env        # Windows: copy .env.example .env

# 3. Create the SQLite schema
npm run db:push

# 4. (Optional) Seed a demo account and sample data
npm run db:seed
#    Login: demo@pm.local / password123
```

## Run

In two terminals (or one with `npm run dev:all`):

```bash
npm run dev       # API on http://localhost:3000
npm run dev:web   # Frontend on http://localhost:5173 (proxies /api -> 3000)
```

Then open http://localhost:5173.

For a single-service production build, `npm run build:web` outputs to
`web/dist`, which the Express server serves automatically when present
(`npm start`).

## Environment variables

| Variable         | Purpose                                             | Default                     |
| ---------------- | --------------------------------------------------- | --------------------------- |
| `DATABASE_URL`   | SQLite file (relative to `prisma/`)                 | `file:./dev.db`             |
| `JWT_SECRET`     | Secret used to sign auth tokens                     | `dev-secret-change-me`      |
| `PORT`           | API port                                            | `3000`                      |
| `OPENAI_API_KEY` | Enables real AI suggestions (else heuristics)       | empty                       |
| `AI_BASE_URL`    | OpenAI-compatible base URL                          | `https://api.openai.com/v1` |
| `AI_MODEL`       | Model name                                          | `gpt-4o-mini`               |

## Scripts

| Script             | Description                                             |
| ------------------ | ------------------------------------------------------- |
| `npm run dev`      | Start the API with file watching                        |
| `npm run dev:web`  | Start the Vite dev server                               |
| `npm run dev:all`  | Start API and frontend together                         |
| `npm run db:push`  | Create/update the SQLite schema from the Prisma model   |
| `npm run db:seed`  | Seed the demo account and sample data                   |
| `npm run db:reset` | Reset the database and reseed                           |
| `npm run db:studio`| Open Prisma Studio                                      |
| `npm run smoke`    | Boot the server and check `/health` (no DB needed)      |
| `npm test`         | Run API tests (needs `db:push` first)                   |
| `npm run build:web`| Build the frontend                                      |

## Testing

```bash
DATABASE_URL="file:./test.db" npm run db:push   # one-time schema for the test DB
DATABASE_URL="file:./test.db" npm test
```

The tests boot the real Express app and exercise auth, RBAC, the task
lifecycle, and the AI heuristic fallback.

## Architecture

```
src/
  server.js            Express app: mounts routers, serves web/dist in prod
  index.js             Entry point
  prisma.js            Prisma client singleton
  lib/                 auth (jwt/bcrypt), enums, http helpers
  middleware/          requireAuth, RBAC (requireWorkspaceRole, loadProjectWithRole)
  routes/              auth, workspaces, projects, tasks, milestones, budget, capital, suggestions
  services/ai.js       AI suggestions (LLM + heuristic fallback)
prisma/
  schema.prisma        Data model
  seed.js              Demo data
web/                   React + Vite frontend
```

### Data model

`User` - `Membership` - `Workspace` - `Project` - (`Task`, `Milestone`,
`BudgetItem`, `Suggestion`, `Note`); `CapitalSource` belongs to a workspace and
can optionally be allocated to a project. Roles are ranked
`viewer < member < admin < owner` and enforced per workspace.
