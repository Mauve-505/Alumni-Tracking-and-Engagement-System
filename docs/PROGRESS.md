# Project Progress Ledger

Last updated: 2026-12-09

Status: `DONE` = implemented and verified · `PARTIAL` = implemented, verification blocked · `PENDING` = not started.

## Remediation milestones

| Milestone | Scope | Status |
|---|---|---|
| M0 | Baseline: migration tracking, environment validation, test harness, lint/build green, dependency triage | **DONE** |
| M1 | Perimeter hardening: server-side validation, rate limits, CORS, error mapping | PENDING |
| M2 | Identity and access control: real authentication, remove `requester_id` trust, public PII removal, certificate/privacy fixes | PENDING |
| M3 | Data model alignment: PostgreSQL as the single source of truth for content, events, RSVPs and profiles | PENDING |
| M4 | Privacy, census, surveys and profile completeness | PENDING |
| M5 | Operational readiness: persistent uploads, deployment configuration, monitoring, backups | PENDING |
| M6 | Cleanup and documentation | PENDING |

## M0 verification evidence

### Migration tracking (DB-01)
- `schema_migrations` ledger added; migration runner uses a PostgreSQL advisory lock and one transaction per file.
- Fresh database: `db:setup` created 15 public tables (14 application tables + `schema_migrations`) and recorded `000` and `002`.
- Repeated migration: running `db:migrate` twice skipped both applied files with no changes.
- Restored existing database: created from the pre-M0 baseline `schema.sql` with test data and no ledger; the new runner applied `000` and `002`, recorded both, preserved the test user/profile, and the second run was a no-op.
- Failed migration rollback: a temporary `999` migration created a probe table then raised `division by zero`; the run exited 1, the probe table was absent, and no ledger row was written. The temporary file was removed immediately.
- Environment: disposable PostgreSQL 18.6 cluster on port 55432, removed after testing. The installed PostgreSQL service on port 5432 was never touched.

### Environment and documentation (CQ-05, DEP-03)
- `backend/src/config/env.js` validates required startup variables.
- `backend/.env.example` and `frontend/.env.example` added.

### Tests (CQ-01, DEP-12)
- `npm test` without `DATABASE_URL`: 1 passed, 1 skipped.
- `npm test` with a disposable `_test` database: 2 passed, 0 failed.

### Frontend quality (CQ-06)
- `npm run lint`: passed (9 pre-existing errors fixed).
- `npm run build`: passed.

### Dependencies
- Frontend: `npm audit` reports **0 vulnerabilities** after constrained patch/minor updates.
- Backend: **2 moderate, dev-only** advisories remain in `nodemon` → `minimatch`. The only offered fix is a breaking `nodemon` downgrade, so it was not applied. Documented in README.

### Blocked / not applicable
- Nothing in M0 remains blocked after the disposable database setup.
- No production database was accessed or modified.

## Git checkpoints

| Commit | Purpose |
|---|---|
| `4095272` | Baseline before remediation |
| `6deb55e` | M0-A: migration tracking, env validation, test harness |
| `d97d47d` | M0-B: lint fixes, dependency triage, database verification, documentation |
