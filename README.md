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

## Leave rules (Stage 3)

- Weekends and the public holidays on the **Holidays** page are not counted. A request can't start or end on one.
- Half days: a single day can be a morning or an afternoon. In a range, the first day can be an afternoon and the last day a morning.
- Annual Leave: 6 days a year, or 8 once someone has 3 full years of service on 1 January. In the year someone joins: `floor(6 × (12 − start month) / 12)`.
- Business Leave: up to 6 days a year, and a reason is required. Medical Leave: up to 30 days, with an attachment required for 3 days or more (PNG, JPEG or PDF, max 5 MB).
- Days are reserved as soon as a request is submitted, so pending requests can't overspend a balance. Cancelling a pending request gives the days back.
- Balances for a year are created automatically the first time they're needed. Admins can also create them for everyone with **Allocate**.
- Every balance change is kept in a history (allocation, reserve, release, use, adjustment with reason) on the **Leave Balances** page.

## Shift Change credits (Stage 4)

- Employees claim extra hours worked (Request Leave → **Shift Change** tab): a past work date, 0.5 to 24 hours in 0.5 steps, optional details.
- When the assigned supervisor approves, a credit is issued. It's valid through the same date next month, counted from the day the extra work was done (`SHIFT_CREDIT_VALID_MONTHS`), then expires automatically. Hours whose credit would already have expired can't be claimed.
- **Shift Change Leave** is paid in credit hours: 8 hours = 1 day, 4 hours = half a day (`SHIFT_HOURS_PER_DAY`). Credits that expire soonest are used first, unless the employee ticks specific credits.
- Submitting holds (reserves) the hours. Cancelling or rejecting gives them back, unless the credit has expired in the meantime. A credit that expires while held is still used if the leave is approved.
- Admins see everyone's credits and each credit's history on **Shift Credits**, and can cancel a credit with a reason.

## Approvals and email (Stage 5)

- Supervisors use **Approvals**: pending leave requests and Shift Change claims from their own team, with the employee's balance or credits beside each one. Approve, or reject with a reason.
- **Team history** lists every request from the team. An approved leave can be cancelled there with a reason: days go back to the balance, and credit hours go back only if the credit is still valid.
- Only the assigned supervisor can act on a request, never the employee themself, even an admin. This is checked on the server.
- Emails are sent when a request is submitted (to the supervisor, with a link that opens it), approved, rejected (with the reason), cancelled by the supervisor (to the employee) or cancelled by the employee (to the supervisor).
- Locally every email lands in Mailpit at http://localhost:8025. In production, set `MAIL_DRIVER=resend`, `RESEND_API_KEY` and a `MAIL_FROM` on a domain you verified in Resend. A failed email is logged and never blocks the action.

## Dashboard, audit log and yearly reset (Stage 6)

- **Home** is a dashboard: balances, Shift Change credits (with a warning when some expire within 7 days), pending requests and decisions from the last 30 days. Supervisors also see how many requests wait for them and who on their team is off in the next 14 days.
- **Admin → Audit Log**: every important action (submissions, approvals, rejections, cancellations, account changes, adjustments, credit expiry, yearly allocation), filterable by action, person and date. A second tab shows every leave balance and credit transaction.
- **Yearly reset**: the server checks every hour and creates the new year's balances on 1 January (company time zone). Unused Annual Leave is not carried over, old years stay in the history, and running it twice never allocates twice. Shift Change credits are not affected.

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

**Step-by-step guide: [docs/DEPLOY.md](docs/DEPLOY.md)** (Fly.io with `fly.toml`, Neon Postgres, Cloudflare R2, first admin, email later, backups).
GitHub Actions (`.github/workflows/ci.yml`) runs every test and a Docker build on each push.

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
  src/leave/                  leave requests, balances + history, holidays, day counting rules
  src/shift/                  Shift Change claims, credits (issue, reserve, expiry) and their history
  src/mail/                   email sending (SMTP or Resend) and the workflow notifications
  src/storage/                attachments (local folder in dev, S3/R2 in production)
  src/database/seed.ts        leave types + demo users
frontend/
  src/pages/                  Login, Main, Request Leave, My Requests, Approvals (supervisor), Access Denied
  src/pages/admin/            Employees, Leave Balances, Shift Credits, Holidays
  src/components/AppLayout    role-based menu
  src/api/                    API calls
```
