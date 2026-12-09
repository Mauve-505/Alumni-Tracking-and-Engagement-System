# AlumLink

**Connecting Alumni, Building Futures.**

AlumLink is an Alumni Engagement & Tracking Platform for Western Mindanao State University. It is the product name for the academic project **Alumni Tracking and Engagement System** (Web Development 2).

A web-based platform where alumni update their profiles and stay connected with the institution, while administrators manage alumni records, verify accounts, publish updates, and organize engagement activities.

**Stack:** React 19 + Vite (frontend) · Express 5 (backend) · PostgreSQL

## Repository layout

```
frontend/   React single-page application
backend/    Express API, PostgreSQL access, schema and migrations
  src/config/schema.sql              Full schema for a NEW database
  src/config/migrations/             Incremental migrations for EXISTING databases
  scripts/setupDatabase.js           npm run db:setup
  scripts/migrate.js                 npm run db:migrate
```

## Prerequisites

- Node.js 20 or newer
- PostgreSQL 14 or newer
- npm

## Backend setup

```bash
cd backend
npm install
cp .env.example .env        # then set DATABASE_URL and JWT_SECRET
```

Create an empty PostgreSQL database, then run **one** of:

```bash
npm run db:setup           # NEW database: creates the full schema
npm run db:migrate         # EXISTING database: applies pending migrations
```

Start the API:

```bash
npm run dev                # nodemon
# or
npm start
```

The API listens on `PORT` (default `5000`). Health check: `GET /api/health`.

## Authentication and roles

- Login returns a signed JWT (Bearer) valid for 8 hours. The frontend sends it as `Authorization: Bearer <token>`.
- Roles are `alumni` (default) and `admin`. Admin routes require a valid admin session; a client-supplied user id is never accepted as proof of identity.
- Pending or rejected alumni can sign in to complete their profile and upload a certificate, but cannot access admin functions.
- Logout revokes all existing tokens for the account through `users.token_version`.
- `JWT_SECRET` is required. Generate a long random value for each environment and never commit it.

### Create the first administrator

```bash
cd backend
# set ADMIN_EMAIL and a strong ADMIN_PASSWORD (12+ chars) in the environment
npm run admin:create
```

The script creates the account or promotes an existing one. It is idempotent and refuses weak passwords. No default admin account or password is shipped.

## Frontend setup

```bash
cd frontend
npm ci
cp .env.example .env       # optional; defaults to http://localhost:5000
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Data and content

All application data - alumni profiles, employment and education history, news, events, RSVPs, attendance, surveys and census - is stored in PostgreSQL. The legacy `frontend/src/contentStore.js` localStorage store is no longer imported by the application.

- Alumni can browse and answer open surveys at `/surveys`.
- Census submissions are stored in `census_submissions` and reviewed at `/admin/surveys`; an administrator must apply them before profile fields change.
- Profile email is an account identity and is read-only in the profile screen. Middle name, college and the other academic fields persist in PostgreSQL; only the avatar accent colour remains a browser preference.

## Database documentation

The conceptual, logical and physical ERDs plus the complete data dictionary are in [`docs/database/`](docs/database/README.md).

## Tests

```bash
cd backend
npm test
```

- `health.test.js` runs without a database and checks `GET /api/health` over HTTP.
- `api-smoke.test.js` exercises core public endpoints only when `DATABASE_URL` points to a database whose name ends with `_test`; otherwise it is skipped.

```powershell
$env:DATABASE_URL = "postgresql://postgres@127.0.0.1:5432/alumni_test"
$env:JWT_SECRET = "test-only-secret"
npm test
```

Never point the database tests at a development or production database. The `_test` suffix guard is intentional. The latest executed results are recorded in [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Request and input limits

- JSON request bodies use Express's default 100 KB limit.
- Uploads are limited to 5 MB per file (JPEG/PNG/WebP; PDF for certificates) and a per-user quota (`UPLOAD_QUOTA_BYTES`).
- API, authentication and upload rate limits are configurable; see `backend/.env.example`.
- Every mutating endpoint validates its payload server-side and returns `400` with field details when invalid.

- `authz.test.js` requires both a `_test` database and `JWT_SECRET`. It verifies forged `requester_id` values are ignored, alumni cannot reach admin routes, cross-user edits are blocked, public views omit private fields, RSVP/census identity comes from the token, and logout revokes the token.

## Known limitations

- The backend has two moderate npm advisories in the dev-only `nodemon` → `minimatch` chain. npm's only offered fix downgrades `nodemon`, so it was intentionally not applied. These packages are not part of the production runtime.
- Frontend dependencies currently report 0 vulnerabilities.
- Session tokens are stored in browser storage (localStorage for a normal login, sessionStorage during registration). This requires a strict CSP and an XSS-free frontend; httpOnly cookies are a future hardening option.
- No browser-based end-to-end test exists yet. Frontend verification currently consists of ESLint and a production build.

## Database migrations

- `schema.sql` describes the **latest full schema** and is used only for a fresh database.
- `schema_migrations` records which migration files have been applied.
- `npm run db:migrate` is safe to re-run: applied files are skipped.
- Back up the database before applying migrations to real data.
- Never run destructive migrations against a production database without a tested backup.

## Configuration

Backend variables are documented in `backend/.env.example`; frontend variables in `frontend/.env.example`. Never commit real credentials.

- `CORS_ORIGIN` is a comma-separated list of exact allowed frontend origins. In production, browser requests from any other origin are rejected with `403`.
- Optional rate limits: `RATE_LIMIT_API_MAX` (default 300 per 15 min), `RATE_LIMIT_AUTH_MAX` (default 20 per 15 min), `RATE_LIMIT_UPLOAD_MAX` (default 30 per hour). `RATE_LIMIT_DISABLED=true` is intended only for controlled test runs.
- `UPLOAD_DIR` points uploads at persistent storage; `UPLOAD_QUOTA_BYTES` sets the per-user quota (default 50 MB).
- `TRUST_PROXY` is the number of reverse proxies in front of the API (normally `1` when deployed behind nginx).

Deployment topology, HTTPS, backups, monitoring and rollback are documented in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Deployment note

The application is not deployed yet. Before exposing it publicly: restrict CORS to the deployed frontend origin, serve the API over HTTPS, keep uploads on persistent storage, take database backups, and complete the remaining remediation milestones (single-source content, deployment configuration and monitoring). See `docs/PROGRESS.md` for the current status.
