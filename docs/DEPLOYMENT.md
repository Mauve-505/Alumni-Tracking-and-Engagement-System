# AlumLink Deployment Runbook

AlumLink - Alumni Engagement & Tracking Platform (Western Mindanao State University).

Status: deployment configuration is provided but **has not been executed** in the development environment (Docker is not available there). Verify every command on a staging host before the final deployment.

## Topology

Recommended for the academic deployment: one host running `docker-compose.yml`.

```text
Browser
  │  HTTPS
  ▼
Nginx (frontend container, port 8080 in compose)
  ├─ /            → React production build
  ├─ /api/*       → Express backend:5000
  └─ /uploads/*   → Express backend:5000
                         │
                         ▼
                    PostgreSQL 18 (db container, persistent volume)
                         │
                         └─ uploads volume (persistent files)
```

Because the frontend calls the API through the same host, `VITE_API_URL` is built as an empty string. The browser uses relative `/api` and `/uploads` URLs; nginx proxies them. No cross-origin request is involved in this topology.

## Required environment variables

| Variable | Where | Required | Purpose |
|---|---|---|---|
| `POSTGRES_PASSWORD` | compose | Yes | Database password |
| `JWT_SECRET` | compose/backend | Yes | Token signing key; use a long random value |
| `DATABASE_URL` | backend | Yes | PostgreSQL connection string |
| `PORT` | backend | No (5000) | API port |
| `CORS_ORIGIN` | backend | Yes in production | Exact frontend origin(s), comma-separated |
| `TRUST_PROXY` | backend | Behind proxy | Number of proxies, normally `1` |
| `UPLOAD_DIR` | backend | Yes in deployment | Persistent upload directory |
| `UPLOAD_QUOTA_BYTES` | backend | No | Per-user upload quota (default 50 MB) |
| `VITE_API_URL` | frontend build | No | Empty for same-origin; otherwise the API origin |

Never commit real values. Create a root `.env` for Compose (ignored by Git) and `backend/.env` only for non-container runs.

## First deployment with Docker Compose

```bash
# 1. Create a root .env with at least:
#    POSTGRES_PASSWORD=<strong password>
#    JWT_SECRET=<long random value>
#    CORS_ORIGIN=https://your-domain.example

docker compose up -d db

# 2. Fresh database only:
docker compose run --rm backend npm run db:setup
# Existing database instead:
docker compose run --rm backend npm run db:migrate

# 3. Create the first administrator (no default account exists):
docker compose run --rm -e ADMIN_EMAIL=admin@example.com \
  -e ADMIN_PASSWORD='<strong password>' backend npm run admin:create

# 4. Start the application:
docker compose up -d
```

Open `http://localhost:8080` for the local compose topology.

## Render + Vercel (free-tier deployment)

Target topology:

```text
Vercel (React static build) ──HTTPS──> Render Web Service (Express API) ──> Render PostgreSQL
                                              └─ uploads (ephemeral on the free plan)
```

`render.yaml` defines the Render database and backend service. `frontend/vercel.json` provides the SPA rewrite so deep links such as `/admin/records` work after refresh.

### 1. Push the repository

Both platforms deploy from GitHub. The branch must contain `render.yaml`, `frontend/vercel.json`, and the latest backend fixes.

### 2. Create the Render resources

Option A - Blueprint:

1. Render Dashboard → **New → Blueprint**.
2. Connect the GitHub repository.
3. Render reads `render.yaml` and proposes `alumlink-db` and `alumlink-api`.
4. Set `CORS_ORIGIN` when prompted (temporarily `http://localhost:5173`; change it to the Vercel URL in step 4).
5. Apply the blueprint.

Option B - manual:

1. **New → PostgreSQL**, create a database (name `alumlink`).
2. **New → Web Service**, connect the repository, root directory `backend`.
   - Build command: `npm ci`
   - Start command: `npm start`
   - Health check path: `/api/health`
3. Add the environment variables below.

Required backend variable **names** (values come from the dashboards):

| Name | Source |
|---|---|
| `DATABASE_URL` | Render PostgreSQL internal connection string |
| `JWT_SECRET` | Long random value (Render can generate it) |
| `CORS_ORIGIN` | Exact Vercel production origin, e.g. `https://your-app.vercel.app` |
| `TRUST_PROXY` | `1` |
| `NODE_ENV` | `production` |
| `PORT` | Provided automatically by Render |
| `UPLOAD_DIR` | Optional; defaults to `backend/uploads` (ephemeral) |

Optional limits: `RATE_LIMIT_API_MAX`, `RATE_LIMIT_AUTH_MAX`, `RATE_LIMIT_UPLOAD_MAX`, `UPLOAD_QUOTA_BYTES`.

### 3. Initialize the database and admin

In Render → `alumlink-api` → **Shell**:

```bash
# Brand-new Render database:
npm run db:setup

# Existing database with data:
npm run db:migrate

# First administrator (use your own values):
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='a-strong-password' npm run admin:create
```

`db:setup` marks all migrations as applied because `schema.sql` already contains the full schema. `db:migrate` is the safe choice for an existing database. Never run `db:setup` over an existing schema.

### 4. Deploy the frontend on Vercel

1. Vercel → **Add New → Project** → import the repository.
2. Root directory: `frontend`.
3. Framework preset: **Vite**.
4. Build command: `npm run build`; output directory: `dist`.
5. Environment variable:

| Name | Value |
|---|---|
| `VITE_API_URL` | `https://<your-render-service>.onrender.com` |

`VITE_API_URL` is public by nature (it is embedded in the browser bundle). Do not put secrets in Vercel frontend variables.

6. Deploy, then copy the production Vercel URL.

### 5. Connect the two origins

1. Render → `alumlink-api` → Environment → set `CORS_ORIGIN` to the exact Vercel URL (no trailing slash).
2. Redeploy the backend.
3. Confirm the browser request from Vercel to Render succeeds with no CORS error.

### 6. Production smoke test

```text
GET  https://<render-service>.onrender.com/api/health     → {"status":"ok"}
POST https://<render-service>.onrender.com/api/auth/login → 200 with a token
GET  https://<vercel-app>.vercel.app/                     → frontend loads
```

Then log in, open the directory, verify an alumni, create a post, RSVP to an event, answer a survey and submit a census.

### Free-tier limitations

- Render free web services **spin down** when idle; the first request can take about 50 seconds. Warm the service before a defense.
- Render free services have an **ephemeral filesystem**. Uploaded photos and certificates are lost on restart or redeploy unless you add object storage, a paid persistent disk, or database-backed file storage.
- Free PostgreSQL plans may have usage limits or expiry; verify the current policy in Render.
- No custom domain is required for the defense.

## HTTPS

Terminate TLS at a reverse proxy (Caddy, Traefik or nginx) in front of the frontend container.

- Set `TRUST_PROXY=1` when exactly one proxy forwards requests.
- Set `CORS_ORIGIN` to the final `https://` origin.
- Redirect HTTP to HTTPS at the proxy.
- Do not expose the backend port directly to the internet.

## Uploads

- `UPLOAD_DIR=/data/uploads` is mounted on the `uploads` named volume in Compose.
- Files survive container recreation; they do not survive deleting the volume.
- Back up the uploads volume together with the database.
- Per-user quota is enforced from `uploaded_files`; adjust `UPLOAD_QUOTA_BYTES` if needed.
- For a multi-host deployment, replace local storage with object storage.

## Database backups and restore drill

```bash
# Backup
docker compose exec -T db pg_dump -U alumni -d alumni -Fc > alumni-$(date +%F).dump

# Restore into a NEW database (never over the live one)
docker compose exec -T db createdb -U alumni alumni_restore_test
docker compose exec -T db pg_restore -U alumni -d alumni_restore_test < alumni-2026-01-01.dump
```

Keep encrypted off-host backups and perform a restore drill before the defense. A backup that has never been restored is not verified.

## Monitoring and logs

- Health endpoint: `GET /api/health` (also used by the backend container healthcheck).
- Logs: `docker compose logs -f backend frontend db`.
- Server errors include an `X-Request-Id` that matches the error log entry.
- Add an external uptime check against `/api/health` and an error-tracking service if available.
- Never log passwords, tokens, certificates or full personal data.

## Rollback

1. Take a database backup before every migration.
2. Keep the previous backend/frontend image tags.
3. Roll back the application image first; migrations are additive and are usually safe to leave in place.
4. Do not restore an old database over a newer one unless you accept losing post-backup data.
5. Rotate `JWT_SECRET` only when invalidating every session is intended.

## Pre-deployment security checklist

- [ ] `JWT_SECRET` is strong, unique and not committed.
- [ ] `CORS_ORIGIN` contains only the deployed frontend origin(s).
- [ ] HTTPS is enforced and `TRUST_PROXY` matches the topology.
- [ ] Uploads are on persistent storage and included in backups.
- [ ] Database backup and restore drill completed.
- [ ] Admin account created with a strong password.
- [ ] `npm test`, frontend lint and production build pass in CI.
- [ ] No `.env` file or secret is committed (`git status` clean).
- [ ] Migration tested on a restored production-like copy.

## Current deployment (2026-12-10)

| Component | URL / status |
|---|---|
| Frontend (Vercel) | `https://alumlink-frontend-kappa.vercel.app` |
| Backend (Render) | `https://alumlink-api.onrender.com` |
| Database | Render PostgreSQL (external connection string, SSL required) |
| Admin | Created; credentials are kept outside the repository |

Verified in production: health endpoint, 54 institutions, empty posts/events, admin login, admin sidebar, audit-log page, direct URL navigation and CORS from the Vercel origin.

`CORS_ORIGIN` must match the Vercel origin **exactly**, with no trailing slash.

## Not yet verified

- Docker image builds and `docker compose up` (Docker unavailable during development).
- GitHub Actions workflow execution.
- TLS termination and a real domain.
- Restore drill on a real backup.
