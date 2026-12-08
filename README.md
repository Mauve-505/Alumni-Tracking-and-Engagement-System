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

The current smoke test verifies `GET /api/health` over HTTP and does not require a database. Database-backed tests must use a disposable test database, never the development or production database.

## Database migrations

- `schema.sql` describes the **latest full schema** and is used only for a fresh database.
- `schema_migrations` records which migration files have been applied.
- `npm run db:migrate` is safe to re-run: applied files are skipped.
- Back up the database before applying migrations to real data.
- Never run destructive migrations against a production database without a tested backup.

## Configuration

Backend variables are documented in `backend/.env.example`; frontend variables in `frontend/.env.example`. Never commit real credentials.

## Deployment note

This project is being prepared for deployment. Review the environment configuration, restrict CORS to the deployed frontend origin, serve the API over HTTPS, and keep uploads on persistent storage. Do not expose the application publicly until the authentication and authorization remediation in the project plan is complete.
