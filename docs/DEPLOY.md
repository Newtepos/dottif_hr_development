# Deploying Dottif Leave

The app is **one Docker image** (NestJS serves the API at `/api` and the React app at `/`) plus a **PostgreSQL** database.
On every start the container runs `prisma migrate deploy`, so database changes are applied automatically.

You need three outside services:

| What | Recommended | Why |
| --- | --- | --- |
| App + database hosting | [Render](https://render.com) (Singapore region) | Builds the Dockerfile from GitHub, managed PostgreSQL with backups, HTTPS included |
| Email | [Resend](https://resend.com) | Sends the approval emails |
| Attachment storage | [Cloudflare R2](https://developers.cloudflare.com/r2/) | Medical certificates survive redeploys; no egress fees |

Any host that runs a Docker image and gives you PostgreSQL works the same way (Railway, Fly.io, a VPS with `docker compose`).

## 1. Before the first deploy

1. **Resend**: add and verify your company domain, then create an API key.
   `MAIL_FROM` must use that domain, for example `Dottif Leave <leave@yourcompany.com>`.
2. **Cloudflare R2**: create a bucket (private, no public access) and an API token with *Object Read & Write* on that bucket.
   Note the S3 endpoint `https://<account id>.r2.cloudflarestorage.com`, the access key id and the secret.
3. Push the code to GitHub (`main` branch).

## 2. Deploy on Render with the Blueprint

1. In Render choose **New → Blueprint** and pick the repository. Render reads `render.yaml` and creates:
   - `dottif-leave`: the web service, built from the `Dockerfile`, health check on `/api/health`
   - `dottif-leave-db`: PostgreSQL, connected through `DATABASE_URL`
   - a random `JWT_SECRET`
2. Render asks for the values marked `sync: false`: `APP_URL`, `MAIL_FROM`, `RESEND_API_KEY` and the four `S3_*` values.
   For `APP_URL`, use the service URL Render shows (for example `https://dottif-leave.onrender.com`), or your own domain once added.
3. Wait for the first deploy to turn **Live**, then open `https://<your app>/api/health`. It should say `{"status":"ok","database":"up"}`.

Plans in `render.yaml` are small paid tiers; change them in the Render dashboard as needed. Avoid free tiers for
real use: free databases expire and free web services sleep.

## 3. Create the first administrator (once)

In Render open the web service → **Shell** and run:

```bash
SEED_PASSWORD='a-long-unique-password' npm run db:seed:prod
```

This creates the leave types and one account, `admin@dottif.local`, with that password. Sign in, then:

1. **Admin → Employees**: edit the admin account's email to your real address. Then click your name (top right) → **My account** to change the password.
2. Create supervisors first, then employees with their supervisor and start date.
3. **Admin → Holidays**: add this year's public holidays.

## 4. Every later deploy

Merge to `main`. Render rebuilds the image, runs new migrations on start, and switches traffic when the health check passes.
The GitHub Actions workflow (`.github/workflows/ci.yml`) runs all tests and a Docker build on every push, so a red check means "don't merge yet".

## 5. Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Set by the Blueprint |
| `JWT_SECRET` | yes | 32+ random characters. Changing it signs everyone out |
| `APP_URL` | yes | Public URL, used for links in emails |
| `APP_TIMEZONE` | no | Default `Asia/Bangkok`. Decides "today", the leave year and credit expiry |
| `MAIL_DRIVER`, `MAIL_FROM`, `RESEND_API_KEY` | for email | `MAIL_DRIVER=resend` in production |
| `STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | for attachments | With `local`, files are lost on every redeploy |
| `SHIFT_HOURS_PER_DAY`, `SHIFT_CREDIT_VALID_MONTHS` | no | Defaults 8 and 1 |
| `TRUST_PROXY` | no | Default 1 in production (one load balancer in front) |

## 6. Operations

- **Backups**: Render PostgreSQL takes daily backups on paid plans; check the retention for your plan. For an extra copy,
  run `pg_dump "$DATABASE_URL" > backup.sql` from any machine with PostgreSQL tools.
- **Logs**: Render → service → Logs. Failed emails are logged as `[MailService] Email ... failed` and never block an action.
- **Yearly reset**: automatic. The server allocates the new year's balances within an hour after midnight on 1 January (company time zone). Admin → Audit Log shows a *Yearly allocation* entry.
- **Security**: sign-in is blocked for 15 minutes after 10 failed attempts per email or IP address. Sessions last 8 hours in an httpOnly cookie. Security headers (CSP, HSTS) are set by the app.

## Test the production image on your computer

```bash
docker compose --profile app up --build     # http://localhost:8080
```
