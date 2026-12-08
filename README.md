# Dottif Leave Management System

Internal web app for leave requests, Shift Change credits and supervisor approvals.

| Part | Tech | Folder |
| --- | --- | --- |
| API | NestJS 12, Prisma 7, PostgreSQL | `backend/` |
| Web | React 19, Vite, Tailwind, shadcn/ui | `frontend/` |
| Local services | PostgreSQL 17, Mailpit (email inbox) | `compose.yml` |
| Production | One Docker image (API + built web app) | `Dockerfile` |

## First-time setup (Windows, macOS or Linux)

Needs: Git, Node.js 24 LTS, Docker Desktop (running).

```bash
# 1. Install dependencies for the root, backend and frontend
npm run setup

# 2. Create your local settings file
copy backend\.env.example backend\.env      # Windows (cmd / PowerShell)
# cp backend/.env.example backend/.env      # macOS / Linux

# 3. Start PostgreSQL and Mailpit
npm run services:up

# 4. Create the database tables and demo data
npm run db:migrate
npm run db:seed
```

## Every day

```bash
npm run services:up   # if Docker services are not running
npm run dev           # API on :3000, web on :5173
```

| Open | What |
| --- | --- |
| http://localhost:5173 | The app |
| http://localhost:5173/api/health | API + database check |
| http://localhost:8025 | Mailpit: every email the app sends |
| `npm run db:studio` | Browse the database in the browser |

Demo accounts (password `ChangeMe123!`, from `SEED_PASSWORD`):
`admin@dottif.local`, `supervisor@dottif.local`, `senior@dottif.local`, `junior@dottif.local`, `newhire@dottif.local`.

Roles: **Employee** (own requests), **Supervisor** (+ approvals for their team), **Administrator** (+ Employees page).
Sessions use an httpOnly cookie that lasts 8 hours. Deactivated users are signed out on their next request.

## Tests

```bash
npm test
```

The API tests run against a separate database, your `DATABASE_URL` name plus `_test` (for example `dottif_leave_test`).
It is created, migrated, emptied and seeded automatically; your dev data is never touched.

## Changing the database

1. Edit `backend/prisma/schema.prisma`
2. `npm run db:migrate` and give the migration a name
3. Commit the new folder under `backend/prisma/migrations/`

## Production

The `Dockerfile` builds one image. On start it runs `prisma migrate deploy`, then serves the API at `/api` and the web app at `/`.

```bash
# Test the production image locally on http://localhost:8080
docker compose --profile app up --build
```

Required environment variables on the host: `DATABASE_URL`, `JWT_SECRET` (32+ characters), `APP_URL`.
For email: `MAIL_DRIVER=resend`, `RESEND_API_KEY`, `MAIL_FROM`.
For attachments: `STORAGE_DRIVER=s3` and the `S3_*` variables (Cloudflare R2 or AWS S3).
See `backend/.env.example` for the full list.

Create the first admin once, after the first deploy (from the host's shell / console):

```bash
SEED_PASSWORD='a-strong-password' npm run db:seed:prod
```

## Project layout

```
backend/
  prisma/schema.prisma        database schema
  prisma/migrations/          migration history (commit these)
  src/config/env.ts           every environment variable, validated at startup
  src/prisma/                 shared Prisma client
  src/health/                 GET /api/health
  src/auth/                   login, logout, /auth/me, guards (@Public, @Roles)
  src/users/                  employee management (admin), team (supervisor), AccessService
  src/audit/                  audit log writer
  src/database/seed.ts        leave types + demo users
frontend/
  src/pages/                  Login, Main, Request Leave, Approvals, admin/Employees, Access Denied
  src/components/AppLayout    role-based menu
  src/api/                    API calls
```
