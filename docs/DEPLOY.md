# Deploying Dottif Leave

The app is **one Docker image** (NestJS serves the API at `/api` and the React app at `/`) plus a **PostgreSQL** database.
On every start the container runs `prisma migrate deploy`, so database changes are applied automatically.

Production runs on free tiers (about $0 a month at 20 users):

| Part | Service | Settings |
| --- | --- | --- |
| App | [Fly.io](https://fly.io) | One always-on 512 MB machine in Singapore (`sin`), configured in `fly.toml` |
| Database | [Neon](https://neon.com) Postgres | Free plan, region AWS Asia Pacific (Singapore) |
| Attachments | [Cloudflare R2](https://developers.cloudflare.com/r2/) | Private bucket, S3 API |
| Email (later) | Gmail SMTP with an app password | Optional: the app runs without it, see step 7 |

`fly deploy` builds the Docker image on Fly's servers, so Docker isn't needed on your PC.
`render.yaml` is kept in case you ever move to paid Render; it isn't used for Fly.

## 1. Create the accounts (once)

1. **Fly.io**: sign up at [fly.io](https://fly.io) and add a card. Install `flyctl` in Windows PowerShell:
   ```powershell
   pwsh -Command "iwr https://fly.io/install.ps1 -useb | iex"
   ```
   Close and reopen PowerShell, then run `fly auth login`.
2. **Neon**: sign up at [neon.com](https://neon.com). Create a project `dottif-leave`, Postgres 17, region **AWS Asia Pacific (Singapore)**.
3. **Cloudflare R2**: sign up at [cloudflare.com](https://dash.cloudflare.com/sign-up) and enable R2. Create a bucket
   `dottif-leave-attachments` with public access **off**. Then R2 → **Manage API tokens** → Create token with
   *Object Read & Write*, limited to that bucket.
4. **GitHub**: commit and push the latest `main`.

## 2. Collect the secrets

Keep these in a password manager. Never put them in Git, chat or email.

| Secret | Where to get it |
| --- | --- |
| `DATABASE_URL` | Neon → project → **Connect**, with **Connection pooling off** (migrations need the direct URL). Looks like `postgresql://neondb_owner:…@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require` |
| `JWT_SECRET` | Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `APP_URL` | `https://<app name>.fly.dev`, for example `https://dottif-leave.fly.dev` |
| `S3_ENDPOINT` | Cloudflare → R2 → bucket → Settings → S3 API: `https://<account id>.r2.cloudflarestorage.com` |
| `S3_BUCKET` | `dottif-leave-attachments` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | The R2 API token from step 1 (shown once) |

The non-secret settings (time zone, storage driver, Gmail host and port) are already in `fly.toml`.

## 3. Deploy (PowerShell, in the repo folder)

1. Create the app. The name comes from `fly.toml`:
   ```powershell
   fly apps create dottif-leave
   ```
   If the name is taken, pick another, change `app = "..."` in `fly.toml` to match, and use it in `APP_URL`.
2. Set the secrets in one command. Use **single quotes** so PowerShell doesn't change characters such as `$` or `&`:
   ```powershell
   fly secrets set DATABASE_URL='...' JWT_SECRET='...' APP_URL='https://dottif-leave.fly.dev' S3_ENDPOINT='...' S3_BUCKET='dottif-leave-attachments' S3_ACCESS_KEY_ID='...' S3_SECRET_ACCESS_KEY='...'
   ```
3. Deploy with one machine (Fly makes two by default, which doubles the cost and splits the login lockout):
   ```powershell
   fly deploy --ha=false
   ```
   The first build takes a few minutes. On start the container creates all tables in Neon.
4. Check that exactly one machine runs: `fly scale show` should say count 1. If not, run `fly scale count 1`.
5. Open `https://dottif-leave.fly.dev/api/health`. Expect `{"status":"ok","database":"up"}`.
6. If anything fails, run `fly logs`. A wrong `DATABASE_URL` or a missing secret shows up there within a minute.
   The line `Email is off (SMTP_USER and SMTP_PASS are not set)` is expected until step 7.

A custom domain can come later with `fly certs add leave.yourcompany.com`; then set `APP_URL` to match.

## 4. Create the first administrator (once)

```powershell
fly ssh console
```

Then, inside that shell:

```bash
SEED_PASSWORD='a-long-unique-password' npm run db:seed:prod
exit
```

This creates the leave types and one account, `admin@dottif.local`, with that password. Sign in, then:

1. **Admin → Employees**: change the admin account's email to your real address. Then click your name (top right) → **My account** to change the password.
2. Create supervisors first, then employees with their supervisor and start date.
3. **Admin → Holidays**: add this year's and next year's public holidays.

Until email is set up, nobody gets notification emails: supervisors see pending requests in the app, and employees see the result under My requests.

## 5. Smoke test before inviting staff

- [ ] `/api/health` shows `"database":"up"`
- [ ] Create a test supervisor and a test employee who reports to them
- [ ] As the employee, submit a leave request with a PDF or photo attached
- [ ] As the supervisor, approve it; the employee's balance drops
- [ ] Open the attachment, run `fly deploy` again, and open it once more: it must still load (proves R2 works)
- [ ] Submit and approve a Shift Change request; the credit appears
- [ ] Admin → Audit Log lists the actions above
- [ ] Disable or delete the test accounts

## 6. Every later deploy

1. Merge to `main` only when the GitHub Actions check is green.
2. If the update adds a folder under `backend/prisma/migrations`, take a backup first (section 9).
3. Run `fly deploy` from the repo folder.

**Roll back a bad deploy**: `fly releases --image` lists past images; `fly deploy --image <image>` puts one back.
This does not undo database migrations: restore the backup taken before the deploy if data was changed.

## 7. Turn on email (Gmail, later)

The app works without email. Until this step it logs `Email off, skipped "..." to ...` instead of sending.

1. Pick the sender Gmail account (for example a shared `dottif.leave@gmail.com`) and turn on
   [2-Step Verification](https://myaccount.google.com/security).
2. Create an [app password](https://myaccount.google.com/apppasswords) named "Dottif Leave". Copy the 16 letters without spaces.
3. Set the login. Fly restarts the app by itself, no redeploy needed:
   ```powershell
   fly secrets set SMTP_USER='dottif.leave@gmail.com' SMTP_PASS='abcdefghijklmnop' MAIL_FROM='Dottif Leave <dottif.leave@gmail.com>'
   ```
   `MAIL_FROM` must be the same Gmail address as `SMTP_USER`.
4. Submit a test request: the supervisor should get the email (check spam too). If not, `fly logs` shows
   `[MailService] Email ... failed` with the reason, usually a wrong app password.

Changing the Gmail account's password revokes the app password. Create a new one and set `SMTP_PASS` again.
Personal Gmail sends about 500 emails a day, far more than 20 users need.

## 8. Environment variables

| Variable | Where | Notes |
| --- | --- | --- |
| `DATABASE_URL` | secret | Neon direct URL (pooling off) |
| `JWT_SECRET` | secret | 32+ random characters. Changing it signs everyone out |
| `APP_URL` | secret | Public URL, used for links in emails |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | secret | R2 bucket and token |
| `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | secret, later | Turn email on (step 7) |
| `NODE_ENV`, `PORT`, `APP_TIMEZONE` | `fly.toml` | `production`, `3000`, `Asia/Bangkok` |
| `STORAGE_DRIVER`, `S3_REGION` | `fly.toml` | `s3`, `auto` |
| `MAIL_DRIVER`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | `fly.toml` | `smtp`, `smtp.gmail.com`, `465`, `true`. `MAIL_DRIVER=none` turns email off on purpose |
| `SHIFT_HOURS_PER_DAY`, `SHIFT_CREDIT_VALID_MONTHS` | optional | Defaults 8 and 1 |
| `TRUST_PROXY` | optional | Default 1 in production (Fly's proxy in front) |

## 9. Operations

- **Keep Neon free**: Neon's free plan has 100 compute hours a month and sleeps after 5 idle minutes.
  Anything that pings the database every few minutes keeps it awake all month and uses them up.
  So Fly's health check uses `/api/health/live`, which doesn't touch the database. Point uptime monitors
  (for example [UptimeRobot](https://uptimerobot.com)) at `/api/health/live` too, and open `/api/health` only by hand.
  Glance at Neon → Usage and Fly → Billing once a month.
- **Backups**: Neon's free plan keeps only hours of restore history, so make your own weekly copy from any PC with PostgreSQL tools:
  `pg_dump "<DATABASE_URL>" -Fc -f dottif-YYYY-MM-DD.dump`, kept in a private drive folder.
  Test a restore once into a second Neon branch with `pg_restore -d "<branch URL>" --clean <file>.dump`.
  Attachments live in R2, separate from the app, so redeploys never lose them.
- **Logs**: `fly logs`. Failed emails are logged as `[MailService] Email ... failed` and never block an action.
- **Yearly reset**: automatic. The server allocates the new year's balances on startup and every hour, so on 1 January
  (company time zone) Admin → Audit Log shows a *Yearly allocation* entry.
- **Security**: sign-in is blocked for 15 minutes after 10 failed attempts per email or IP address (kept in memory, so
  a deploy resets the counters). Sessions last 8 hours in an httpOnly cookie. Security headers (CSP, HSTS) are set by the app.

## Test the production image on your computer

```bash
docker compose --profile app up --build     # http://localhost:8080
```
