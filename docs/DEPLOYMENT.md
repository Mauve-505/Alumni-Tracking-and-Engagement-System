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

## Not yet verified

- Docker image builds and `docker compose up` (Docker unavailable during development).
- GitHub Actions workflow execution.
- TLS termination and a real domain.
- Restore drill on a real backup.
