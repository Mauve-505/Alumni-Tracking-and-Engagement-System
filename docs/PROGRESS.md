# Project Progress Ledger

Product: **AlumLink** · Formal academic title: **Alumni Tracking and Engagement System**

Last updated: 2026-12-09

Status: `DONE` = implemented and verified · `PARTIAL` = implemented, verification blocked · `PENDING` = not started.

## Remediation milestones

| Milestone | Scope | Status |
|---|---|---|
| M0 | Baseline: migration tracking, environment validation, test harness, lint/build green, dependency triage | **DONE** |
| M1 | Perimeter hardening: server-side validation, rate limits, CORS, error mapping | **DONE** |
| M2 | Identity and access control: real authentication, remove `requester_id` trust, public PII removal, certificate/privacy fixes | **DONE** |
| M3 | Data model alignment: PostgreSQL as the single source of truth for content, events, RSVPs and profiles | **DONE** |
| M4 | Privacy, census, surveys and profile completeness | **DONE** |
| M5 | Operational readiness: persistent uploads, deployment configuration, monitoring, backups | **DONE** |
| M6 | Cleanup and documentation | **DONE** |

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

## M1 verification evidence

### SEC-07 - server-side validation
- Zod validation middleware applied to auth, profile updates, employment/education writes, posts, events, RSVPs, attendance, institutions, achievements, surveys, census and administrative mutations.
- Invalid payloads return `400` with `{ error, fields }` before any database access. Verified by automated tests for registration and event creation.

### SEC-08 - rate limiting
- `express-rate-limit@8.7.5` added.
- Global API limiter, stricter auth limiter, and upload limiter are configurable through environment variables.
- Automated test confirms the third request returns `429` when `RATE_LIMIT_AUTH_MAX=2`.

### SEC-10 - CORS
- Exact-origin allowlist from `CORS_ORIGIN`; disallowed browser origins receive `403`.
- Automated test confirms the allowed origin receives the CORS header and a foreign origin is rejected.

### CQ-03 - error handling
- JSON 404 handler added.
- PostgreSQL error codes map to safe `400`/`409` responses.
- Request IDs are returned in `X-Request-Id` and included in server error logs.

### Test results (actual)
| Check | Result |
|---|---|
| `npm test` without `DATABASE_URL` | 5 passed, 1 skipped |
| `npm test` with disposable `_test` database | 6 passed, 0 failed |
| Alumni workflow (register/login/profile/employment/education) | `201/200/200/201/201` |
| Admin workflow (post/event/public list/invalid post/verify/empty bulk) | `201/201/200/400/200/400` |

The temporary PostgreSQL 18.6 cluster (port 55433) was removed after testing. No production or development database was accessed.

## M2 verification evidence

### Authentication and authorization (SEC-01, SEC-02, SEC-09, SEC-12, DEP-01)
- Login and registration issue an 8-hour HS256 JWT (Bearer). `JWT_SECRET` is required at startup.
- `requireAuth` loads the user and profile from PostgreSQL and rejects revoked `token_version`; `requireAdmin` and `requireAlumniProfile` gate roles; `optionalAuth` supports public pages that behave differently for admins.
- Logout increments `users.token_version`, revoking all existing tokens.
- `wmsu_demo_admin` and localStorage role-based admin bypasses were removed.
- No `requester_id` remains in authorization code (verified by repository search; comments and deliberate forged-ID tests excluded).

### Privacy and ownership (SEC-03, SEC-04, SEC-05, SEC-06, FUNC-10)
- Public profile views omit `user_id`, email, phone and address; pending/rejected profiles are hidden from non-owners.
- `can_edit` is computed server-side.
- Certificates are owner/admin only.
- Census, RSVP and survey-answer identity is derived from the session.
- Registration certificate upload uses the signed token issued at registration.

### Admin bootstrap (FUNC-05, DB-06, DEP-02)
- `npm run admin:create` creates or promotes an administrator. Verified idempotent; rejects passwords under 12 characters.

### Migration 001
- Fresh setup includes `users.token_version` (`NOT NULL DEFAULT 0`).
- Restored database with `000`/`002` already recorded: only `001` applied; existing user/profile preserved; second run was a no-op.
- Failed-migration probe rolled back with no ledger row.

### Test results (actual)
| Check | Result |
|---|---|
| `npm test` without database or `JWT_SECRET` | 6 passed, 2 skipped |
| `npm test` with disposable `_test` database and `JWT_SECRET` | 8 passed, 0 failed |
| `npm run lint` (frontend) | PASS |
| `npm run build` (frontend) | PASS |
| `npm audit` frontend | 0 vulnerabilities |
| `npm audit` backend | 2 moderate, dev-only |
| Server startup + `GET /api/health` | PASS (`health: ok`) |
| Missing `JWT_SECRET` startup | Fail-fast, exit 1 with clear message |

Environment: disposable PostgreSQL 18.6 cluster on port 55434, removed after testing. The installed service on port 5432 was never touched.

## M3 verification evidence

### Content model alignment (FUNC-01, FUNC-07, DB-02, DEP-07)
- News, Events, RSVPs, attendance, image uploads and Admin Content Management now use the Express API and PostgreSQL. `contentStore.js` is no longer imported anywhere.
- Added `posts.featured`; `events.status/category/start_time/end_time/rsvp_deadline/organizer/agenda`; `event_rsvps.registered_at`; and `updated_at` columns.
- Migrations `003_content_model_alignment.sql` and `004_integrity_constraints.sql` were applied to a restored M2-state database. Existing posts, events and users were preserved.

### Database integrity (DB-03, DB-04, DB-05, DB-07)
- CHECK constraints now cover graduation/year ranges, employment date order, scheduled posts, event time order, target batch and survey choice options. Negative inserts were rejected as expected.
- Creator foreign keys now use `ON DELETE SET NULL`; a rollback-wrapped test confirmed the post's author becomes NULL when the creator is deleted.
- Added indexes for RSVP/profile, authors, creators, survey responses/answers and audit actors.
- Shared `updated_at` triggers applied to profiles, posts and events.

### Admin functionality (FUNC-04)
- Achievement creation/featuring UI added.
- Institution creation from the education form added for admins.
- Event attendance marking and the admin RSVP roster are wired to the API.
- Post/event image uploads use `POST /api/uploads/image`.

### Test results (actual)
| Check | Result |
|---|---|
| `npm test` without database/secret | 6 passed, 2 skipped |
| `npm test` with disposable `_test` database and `JWT_SECRET` | 8 passed, 0 failed |
| `npm run lint` (frontend) | PASS |
| `npm run build` (frontend) | PASS |
| Content workflow | post create `201` featured, update `200` draft, public list excludes draft |
| Event workflow | create `201`, RSVP `200` (correct profile), `my_response=going`, roster `200` with `registered_at`, attendance `200`, update `200` |

Environment: disposable PostgreSQL 18.6 cluster on port 55435, removed after testing. The installed service on port 5432 was never touched.

## M4 verification evidence

### Census workflow (FUNC-02)
- `census_submissions` stores the complete submitted payload; it no longer overwrites the profile directly.
- Administrators review submissions on `/admin/surveys` and explicitly apply or reject them. Applying maps the payload to profile fields inside a transaction; a second review returns `409`.
- Applying a census is audited through `audit_log`.

### Survey participation (FUNC-03)
- New `/surveys` and `/surveys/:id` pages list open surveys, render single-choice, multiple-choice, text and rating questions, enforce required questions, and submit through `POST /api/surveys/:id/answers`.
- The M4 test exposed a pre-existing JSONB serialization bug in survey choice options (Postgres array literal instead of JSON). It was fixed in `surveyController.createSurvey`.

### Profile completeness (FUNC-06)
- Added `alumni_profiles.middle_name`; it is read and written through the profile API and UI.
- Email is read-only with an explanation that it is the account identity.
- Alumni identifier is read-only and generated from the record.
- `wmsu_profile_extras` now holds only the avatar accent colour; the unused `wmsu_profile` copy was removed.

### Migration 005
- Fresh setup created `middle_name` and `census_submissions`.
- Restored M3-state database with `000`-`004` recorded: only `005` applied; existing user, profile and post were preserved.
- Second run was a no-op.

### Test results (actual)
| Check | Result |
|---|---|
| `npm test` without database/secret | 6 passed, 3 skipped |
| `npm test` with disposable `_test` database and `JWT_SECRET` | **9 passed, 0 failed** |
| `npm run lint` (frontend) | PASS |
| `npm run build` (frontend) | PASS |
| Census review test | submission stored, profile unchanged before review, applied after review, repeat review `409` |
| Survey test | created, answered, results count 1, invalid choice `400` |

Environment: disposable PostgreSQL 18.6 cluster on port 55436, removed after testing. The installed service on port 5432 was never touched.

## M5 verification evidence

### Uploads (SEC-11, DEP-05)
- `UPLOAD_DIR` configures the storage root; the default preserves local development.
- `uploaded_files` records owner, kind, path, MIME type and size.
- Per-user quota is enforced before writing (`413` when exceeded), ownership is checked (`403` for another profile), and admin image uploads are recorded.
- Automated upload test: photo `200`, certificate `201`, metadata rows correct, cross-user `403`, over-quota `413`, admin image `201`.

### Deployment configuration (DEP-04, DEP-06, DEP-08, DEP-09, DEP-10)
- `TRUST_PROXY` support for correct client IPs and rate limiting behind a reverse proxy.
- Added `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, `.github/workflows/ci.yml` and `docs/DEPLOYMENT.md`.
- Nginx serves the SPA and proxies `/api` and `/uploads`; the frontend build supports an empty `VITE_API_URL` for same-origin deployment.
- Deployment documentation covers HTTPS, persistent uploads, database backups/restore drills, monitoring, rollback and a pre-deployment checklist.

### Migration 006
- Fresh setup created `uploaded_files`.
- Restored M4-state database with `000`-`005` recorded: only `006` applied; existing post/profile preserved.
- Second run was a no-op.

### Test results (actual)
| Check | Result |
|---|---|
| `npm test` without database/secret | 6 passed, 4 skipped |
| `npm test` with disposable `_test` database and `JWT_SECRET` | **10 passed, 0 failed** |
| `npm run lint` (frontend) | PASS |
| `npm run build` (frontend) | PASS |
| `npm audit` frontend | 0 vulnerabilities |

Environment: disposable PostgreSQL 18.6 cluster on port 55437, removed after testing. The installed service on port 5432 was never touched.

### Not executed
- Docker image builds and `docker compose up`: Docker is not available in this environment.
- GitHub Actions workflow: cannot be executed locally.
- TLS termination and a real-domain deployment.

## M6 verification evidence

### Naming and routing (FUNC-09)
- Renamed the swapped admin components to `AdminDashboardPage` (`Adminverification.jsx`) and `AdminVerificationPage` (`Admindashboard.jsx`) and updated `main.jsx`.
- Removed the redundant `GET /api/` achievements alias; `GET /api/achievements` remains.

### Dead code (CQ-04)
- Confirmed unused: `contentStore.js`, `home.jsx`, `App.css`, `home.css`, `landing-page.css`.
- With owner approval, all five were deleted. No other file was removed.
- Post-deletion verification: no references remain, `npm run lint` passed and `npm run build` passed.
- `docs/LEGACY.md` records the removed files and reasons.

### Documentation (CQ-06, CQ-07)
- README documents request/upload/rate limits and points to the latest executed results.
- Frontend lint and production build were re-run after the naming changes: PASS.
- Backend no-database suite: 6 passed, 4 skipped.

## Database documentation (defense deliverable)

Created under `docs/database/`:

| File | Content |
|---|---|
| `README.md` | Model levels, domain grouping, design decisions, inventory |
| `01-conceptual-erd.md` | Business entities and relationships |
| `02-logical-erd.md` | Attributes, PK/FK/UK, cardinalities, four readable projections |
| `03-physical-erd.md` | PostgreSQL types, keys, constraints, indexes, triggers by domain |
| `04-data-dictionary.md` | All 17 tables and 136 columns with type, key, nullability, default and description |

Validation against a live PostgreSQL 18 catalog:

- 17/17 tables and 136/136 columns documented; no missing or extra entries.
- 0 data-type mismatches and 0 nullability mismatches.
- 47 key constraints checked (PK/FK/UNIQUE); 0 missing key designations.
- 20/20 custom indexes present in the physical ERD.
- Every table appears in both the logical and physical ERD documents.
- All Mermaid code fences are balanced.
- Mermaid diagrams were not rendered by a diagram engine (unavailable in this environment).

## Final-phase browser verification

Date: 2026-12-09

**Method:** temporary Playwright-core scripts drove the installed Chrome against the real Vite frontend (`localhost:5173`), the Express API (`localhost:5050`) and a disposable PostgreSQL 18.6 cluster (port 55439). Playwright was installed with `--no-save`; `npm ci` restored the committed lockfile afterwards. No browser-test harness was committed.

**Result:** **26/26 browser checks passed, 0 uncaught page errors.**

Verified through the actual UI:

- Landing page.
- Three-phase registration and certificate upload.
- Alumni login.
- Profile edit persistence after reload.
- Admin login.
- Admin verification of an alumni.
- Directory visibility and name search.
- Event RSVP.
- Survey participation.
- Census submission and admin application.
- Logout and session clearing.
- Employment record creation.
- Education record creation with institution creation.
- Achievement creation.
- News post creation through the admin UI.
- Attendance marking.
- Admin records editing.
- Admin dashboard statistics.
- Profile photo upload.
- Admin Content Management rendering database content.

Not browser-tested (covered by API tests or still unverified):

- Event creation form and survey creation form (verified through the API instead).
- Admin rejection and bulk verification.
- Admin content image upload (the upload API is covered by `uploads.test.js`).
- Responsive layout and accessibility across device sizes.

**Backend suite:** 10/10 passed against the disposable test database. **Frontend:** ESLint and the locked production build pass. No application code was changed during this phase; the two browser failures encountered were test-data issues (digits in a name field and a missing required graduation year), not application defects.

## Final-phase UI fixes (from owner screenshots)

- **Directory:** the filter bar had six controls in a five-column grid; it now uses six columns with shrink-safe controls and collapses to two/one columns. Cards show the real profile status (`verified`, `pending`, `rejected`) instead of always "Verified".
- **Admin forms:** shared styling for inputs, selects and text areas; disabled primary buttons no longer render as an odd pink.
- **Create Post modal:** the wrapping form now participates in the modal flex layout and the body has `min-height: 0`, so long post forms scroll instead of being clipped. Verified `scrollTop` moved to 274.
- **Navbar:** `body { overflow-x: hidden }` in four stylesheets created a scroll container that disabled sticky positioning. Changed to `overflow-x: clip`, and imported the named `Navbar` directly instead of the unused layout wrapper. Verified navbar `top = 0` after scrolling 800 px.
- **Surveys page:** removed the negative top margin that pulled the heading under the navbar; added a proper empty-state card.
- **Achievements:** added a dedicated stylesheet for the admin form and list.
- **Login:** compact brand block, shorter heading, sign-up action moved below the login button, and the login button now uses the crimson brand colour.

Verification: Chrome at 1440x900 and 390x844 against the running application; no page errors, no directory/admin-tab horizontal overflow, modal scrolls, navbar stays sticky. `npm run lint` and `npm run build` pass.

## Final-phase admin and home fixes

- **Home news image:** the Home page news card never rendered `image_url`; it now shows the selected post image (verified `naturalWidth > 0`).
- **Verification confirmation:** individual verify/revoke/reject and bulk verify now require a browser confirmation before the API call. Verified that dismissing the dialog leaves the profile pending and accepting proceeds.
- **Admin sidebar:** replaced the per-page tab rows with a shared sidebar (Dashboard, Verification, Alumni Records, Surveys & Census, Content Management, Audit Log, Back to site) across all admin pages.
- **Audit log:** added `/admin/audit-log`, reading the existing admin-only `GET /api/admin/audit-log` endpoint and displaying time, actor, action, target and details.

Verification (Chrome): 6/6 checks passed - image loaded, sidebar links present, audit rows rendered, confirmation cancelled, confirmation accepted, temporary test account removed.

## Final-phase mobile and census fixes

- **Census login gate:** anonymous visitors to `/survey` now see a "Log in to take the census" card with Log in / Create an account links instead of a form they cannot submit. Submission remains protected by the API.
- **Duplicate mobile header removed:** the Events and News pages rendered a second sticky header containing only a menu button, on top of the global navbar. Removed from both pages along with its now-unused state/imports.
- Verified in Chrome at 414x896: no duplicate header, hero still renders, zero horizontally overflowing elements; census gate shown and form hidden for anonymous users.

## Production deployment preparation (Render + Vercel)

- Added `render.yaml` (Render PostgreSQL + Express web service) and `frontend/vercel.json` (SPA rewrite for deep links).
- Backend now binds explicitly to `0.0.0.0` so Render can route to it.
- `docs/DEPLOYMENT.md` now contains the full Render + Vercel runbook: environment variable names, database initialization, admin bootstrap, CORS ordering, smoke tests and free-tier limitations.
- Local validation (**not** a production deployment):
  - Backend test suite against a disposable PostgreSQL database: 10/10 passed.
  - Production-mode server (`NODE_ENV=production`, `PORT=5060`, `TRUST_PROXY=1`): `/api/health` returned `ok`; admin login returned role `admin` with a token.
  - Frontend ESLint and production build: passed.
- Security checks: only `.env.example` files are tracked; no JWT or database secrets appear in tracked source or frontend code; CORS is exact-origin; protected endpoints are covered by authorization tests; API errors are generic in production.
- **Blocked:** this environment has no Vercel or Render CLI, API credentials, or dashboard access. No production services, URLs or database were created. The owner must connect the GitHub repository in both dashboards using the documented steps.
- Known free-tier limitation: Render's filesystem is ephemeral, so uploads need object storage, a paid persistent disk, or database-backed storage.

## Production deployment (Vercel + Render)

- Frontend deployed to Vercel: `https://alumlink-frontend-kappa.vercel.app`.
- Backend deployed to Render: `https://alumlink-api.onrender.com`.
- Render PostgreSQL schema initialized with `db:setup`; first administrator created.
- `CORS_ORIGIN` corrected to the exact Vercel origin (a trailing slash caused a `403 Origin not allowed`).
- Raw `alert()` errors on login/registration replaced with inline, human-readable banners; network failures now read "Unable to reach the server..." instead of "Failed to fetch".
- Production smoke test (Chrome): 9/9 passed - inline error with no browser alert, admin login, admin sidebar, direct `/admin/records` navigation, directory, audit log, no page errors, no non-aborted network failures.
- Known limitations: Render free filesystem is ephemeral for uploads; free services spin down when idle. The database password was shared in chat during setup and should be rotated.

## Final-phase access, dialogs and RSVP verification

- Removed every native browser dialog: verification/bulk verify, record deletion, history deletion and census review now use the in-app `ConfirmDialog`; authentication errors remain inline. Repository search finds no `window.confirm/alert/prompt`.
- Added administrator account disable/enable:
  - Migration `007_user_account_access.sql` adds `users.is_active`.
  - Disabled accounts are blocked at login and by existing tokens; disabling increments `token_version`.
  - `PATCH /api/admin/records/:id/access` is admin-only and audited as `account_disabled` / `account_enabled`.
  - Records UI offers Disable/Enable, and stacks into action cards below 760px so actions stay visible on phones.
- RSVP cancellation now deletes the RSVP row, and attendee counts exclude `declined`, so the count goes back down.
- Admin sidebar collapses at 900px.
- Production verification against the deployed app: **17/17 passed** - account disable blocks token and login, re-enable restores login, RSVP count `1 → 0` on cancel, custom confirm dialogs for disable and verify, no native dialogs, mobile sidebar renders and record actions stay in the viewport.
- Migration 007 was applied to the Render PostgreSQL database before the backend redeploy.

## Final-phase spotlight cleanup

- Removed the hardcoded “Dr. Maria Santos” Alumni Spotlight from both the landing page and the alumni Home page.
- The Spotlight now uses the most recent **featured news post** (`posts.featured`) from `GET /api/posts`; it hides when no post is featured.
- Moved the Home-page Spotlight to the first content section, above Latest News. It remains the first highlight card on the landing page.
- Verified in production with a temporary featured post: landing shows it as the first card; Home Spotlight is above Latest News (`top 548` vs `805`); 0 page errors. The temporary post was removed afterward.

## Final-phase survey, news and achievement fixes

- **Survey page:** replaced the reused census styling with a compact dedicated layout. A single-choice question is now 149px tall, the radio and label are 10px apart, and there is no horizontal overflow (verified locally at 1024x768).
- **News images:** featured posts no longer span the full grid or use a taller image. Production check measured equal card widths (353px vs 353px) and equal image heights (210px vs 210px).
- **Alumni detail:** the header now shows the uploaded profile photo instead of initials. Verified in production with an uploaded PNG.
- **Achievements:** alumni can now add achievements to their own profile; marking an achievement as featured remains admin-only. Production check: own create `201` with `is_featured=false`, self-feature `403`, admin feature succeeds.
- Backend suite: **11/11 passed** on a fresh database. Frontend ESLint and production build pass.

## Git checkpoints

| Commit | Purpose |
|---|---|
| `4095272` | Baseline before remediation |
| `6deb55e` | M0-A: migration tracking, env validation, test harness |
| `d97d47d` | M0-B: lint fixes, dependency triage, database verification, documentation |
| `9d5adcb` | M1: validation, rate limiting, strict CORS, error mapping |
| `2f97acc` | M2: signed sessions, server-side authorization, privacy fixes, admin bootstrap |
| `6eb1783` | M3: PostgreSQL content model, admin content UIs, integrity constraints |
| `44a41a0` | M4: profile persistence, census review workflow, alumni survey participation |
| `a5b6e7b` | M5: upload quotas/metadata, storage config, containers, CI, deployment runbook |
| `05c19fe` | M6: naming cleanup, legacy-file inventory, verification documentation |
