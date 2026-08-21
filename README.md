# Helm - Project Management Platform

A multi-tenant project-management web app that works for both **personal** and
**corporate** use. The *Workspace* is the flexible container: a personal
workspace has one owner and a simplified UI, while a corporate workspace adds
members, roles, and a Team tab.

Built on the small Express task API this repo started from, now expanded into a
full stack:

- **Backend:** Express + Prisma ORM (PostgreSQL)
- **Auth:** JWT tokens + bcrypt password hashing, with role-based access control
- **Frontend:** React + Vite + TypeScript, React Router, TanStack Query
- **AI:** suggestion service using an OpenAI-compatible API, with a built-in
  heuristic fallback so it always works offline

## Live deployment & sign-up

- **Production URL:** https://helm-web-neon.vercel.app
- **Health check:** https://helm-web-neon.vercel.app/health returns `{"ok":true}`
- **Sign up:** open registration — click **Create account** on the login screen
  and register with any email + password. No admin/database steps required, so
  reviewers can self-serve.
- **Demo account (if seeded):** `demo@pm.local` / `password123`
- **Assigning tasks to others:** create a **corporate** workspace (Settings →
  Create workspace), add members by email under the **Team** tab, then assign
  tasks to them on the **Tasks** board.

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

- Node.js 20+ (CI and Vercel use Node 22)
- PostgreSQL 14+ — a local install, or via Docker:

  ```bash
  docker run --name helm-pg -e POSTGRES_PASSWORD=postgres \
    -e POSTGRES_DB=helm -p 5432:5432 -d postgres:16
  ```

## Setup

```bash
# 1. Install backend + frontend workspaces (also runs `prisma generate`)
npm install

# 2. Create the environment file, then set DATABASE_URL to your Postgres instance
cp .env.example .env        # Windows: copy .env.example .env

# 3. Create the schema in Postgres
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

For a single-service local production build, `npm run build:web` outputs to
`web/dist`, which the Express server serves automatically when present
(`npm start`).

## Deployment (Vercel)

The app deploys to Vercel as one project: the Vite frontend is built to
static files and served by Vercel's CDN, and the Express API runs as a
serverless function.

- `api/index.js` exports the Express app as the function handler.
- `vercel.json` builds the frontend (`web/dist`) and rewrites `/api/*` and
  `/health` to the function, with a SPA fallback to `index.html`.
- The database must be a hosted Postgres (Vercel Postgres or Neon), since
  serverless functions have no persistent filesystem.

Steps:

1. Provision a Postgres database (Vercel Postgres or Neon).
2. In the Vercel project, set environment variables: `DATABASE_URL` (the
   **pooled** connection string with `?sslmode=require&pgbouncer=true&connection_limit=1`)
   and `JWT_SECRET`. Optionally `OPENAI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`.
3. Push the schema and seed against the production database (run locally with
   `DATABASE_URL` pointed at production, using the **direct**/unpooled URL):

   ```bash
   DATABASE_URL="<prod-direct-url>" npx prisma db push
   DATABASE_URL="<prod-direct-url>" npm run db:seed
   ```

4. Deploy: `vercel --prod` (or connect the GitHub repo and push).

## Environment variables

| Variable         | Purpose                                             | Default                     |
| ---------------- | --------------------------------------------------- | --------------------------- |
| `DATABASE_URL`   | PostgreSQL connection string                        | local Postgres              |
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
| `npm run db:push`  | Create/update the Postgres schema from the Prisma model  |
| `npm run db:seed`  | Seed the demo account and sample data                   |
| `npm run db:reset` | Reset the database and reseed                           |
| `npm run db:studio`| Open Prisma Studio                                      |
| `npm run smoke`    | Boot the server and check `/health` (no DB needed)      |
| `npm test`         | Run API tests (needs `db:push` first)                   |
| `npm run build:web`| Build the frontend                                      |

## Testing

```bash
# Point at a dedicated test database (create it first, e.g. `helm_test`).
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/helm_test?schema=public" npm run db:push
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/helm_test?schema=public" npm test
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
api/index.js           Vercel serverless entry (exports the Express app)
vercel.json            Vercel build + rewrites (static SPA + /api function)
prisma/
  schema.prisma        Data model (PostgreSQL)
  seed.js              Demo data
web/                   React + Vite frontend
```

### Data model

`User` - `Membership` - `Workspace` - `Project` - (`Task`, `Milestone`,
`BudgetItem`, `Suggestion`, `Note`); `CapitalSource` belongs to a workspace and
can optionally be allocated to a project. Roles are ranked
`viewer < member < admin < owner` and enforced per workspace.

## Known limitations

- Task assignment is scoped to workspace members; assign to peers by first
  adding them to a corporate workspace (Team tab), not by arbitrary email.
- No email/notification delivery yet — AI insights and due dates are in-app only.
- AI suggestions fall back to built-in heuristics unless `OPENAI_API_KEY` is set.
- No automated end-to-end (browser) tests; coverage is API-level plus a smoke test.
- Serverless + Postgres requires a pooled connection string in production to
  avoid exhausting database connections under load.
