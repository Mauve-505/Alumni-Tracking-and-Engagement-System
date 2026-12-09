# Alumni Tracking and Engagement System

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
cp .env.example .env        # then edit DATABASE_URL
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

## Tests

```bash
cd backend
npm test
```

- `health.test.js` runs without a database and checks `GET /api/health` over HTTP.
- `api-smoke.test.js` exercises core public endpoints only when `DATABASE_URL` points to a database whose name ends with `_test`; otherwise it is skipped.

```powershell
$env:DATABASE_URL = "postgresql://postgres@127.0.0.1:5432/alumni_test"
npm test
```

Never point the smoke test at a development or production database. The `_test` suffix guard is intentional.

## Known limitations

- The backend has two moderate npm advisories in the dev-only `nodemon` → `minimatch` chain. npm's only offered fix downgrades `nodemon`, so it was intentionally not applied. These packages are not part of the production runtime.
- Frontend dependencies currently report 0 vulnerabilities.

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

## Deployment note

This project is being prepared for deployment. Review the environment configuration, restrict CORS to the deployed frontend origin, serve the API over HTTPS, and keep uploads on persistent storage. Do not expose the application publicly until the authentication and authorization remediation in the project plan is complete.
