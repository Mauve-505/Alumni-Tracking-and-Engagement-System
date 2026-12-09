# Database Documentation

Official database documentation for **AlumLink**, the Alumni Tracking and Engagement System.

## Sources of truth

| Source | Role |
|---|---|
| `backend/src/config/schema.sql` | Full schema for a new database |
| `backend/src/config/migrations/000-006` | Incremental changes for existing databases |
| Live PostgreSQL 18 catalog | Used to verify every table, column, type, constraint, index and trigger in this documentation |

No table, column or constraint was invented. `schema_migrations` is application infrastructure created by the migration runner; it is documented for completeness but is not part of the business domain.

## Documentation set

| Document | Model | Audience |
|---|---|---|
| [01-conceptual-erd.md](01-conceptual-erd.md) | Conceptual | Business and defense explanation |
| [02-logical-erd.md](02-logical-erd.md) | Logical | Application developers |
| [03-physical-erd.md](03-physical-erd.md) | Physical PostgreSQL | Database engineers |
| [04-data-dictionary.md](04-data-dictionary.md) | Physical detail | Implementation reference |

The three model levels answer different questions:

- **Conceptual:** *What business things exist and how are they related?* No data types or keys.
- **Logical:** *What attributes identify and connect them?* Primary, foreign and unique keys, cardinalities, no database-specific types.
- **Physical:** *How is this actually implemented in PostgreSQL?* Exact types, defaults, checks, indexes and delete rules.

## Verified inventory

- 16 domain tables plus the `schema_migrations` infrastructure table.
- 136 columns.
- 135 `pg_constraint` records, including 20 foreign keys, primary keys, unique keys, CHECK constraints and NOT NULL constraints.
- 44 indexes (primary-key and unique indexes included).
- 3 `BEFORE UPDATE` triggers for `updated_at`.

## Domain grouping

| Domain | Tables |
|---|---|
| Identity and profile | `users`, `alumni_profiles`, `employment_history`, `institutions`, `education`, `achievements`, `uploaded_files` |
| Content and engagement | `posts`, `events`, `event_rsvps` |
| Surveys and census | `surveys`, `survey_questions`, `survey_responses`, `survey_answers`, `census_submissions` |
| Audit and infrastructure | `audit_log`, `schema_migrations` |

## Important design decisions

1. **Account and profile are separate.** `users` owns credentials and the role; `alumni_profiles` owns personal and academic data. The relationship is 1:0..1 (`alumni_profiles.user_id` is unique). Only alumni have profiles; administrators use `users` alone.
2. **Verification is a profile workflow.** `status` (`pending`/`verified`/`rejected`), `rejection_reason`, `reviewed_by` and `reviewed_at` record the decision without deleting data.
3. **Employment and education are repeatable.** Both are 1:N from a profile. Education keeps both an optional normalized `institution_id` and a required display `institution` name, so a free-text institution still works.
4. **Content survives author deletion.** `posts.author_id`, `events.created_by` and `surveys.created_by` use `ON DELETE SET NULL`; the content is preserved while the actor reference disappears.
5. **RSVPs are one per alumni per event.** `event_rsvps` has `UNIQUE (event_id, profile_id)` plus an independent `attended` flag.
6. **Survey answers are flexible.** Questions carry a type (`single_choice`, `multiple_choice`, `text`, `rating`) and JSONB `options`; answers are JSONB, constrained by one response per survey per alumni and one answer per question per response.
7. **Census is staged, not applied directly.** `census_submissions.payload` records the full submission; an administrator applies or rejects it. This replaced the earlier direct profile overwrite.
8. **Uploads are tracked.** `uploaded_files` records ownership, type, path, MIME type and size for quota enforcement and cleanup.
9. **JSONB is used deliberately.** It stores heterogeneous survey options/answers, event agendas, census payloads and audit details. Structured relationships remain normalized relational tables.
10. **Timestamps are `TIMESTAMP WITHOUT TIME ZONE`.** The application treats them as local/institutional time; `updated_at` is maintained by triggers on profiles, posts and events.
11. **No soft deletes.** Deletion behaviour is explicit: owned detail rows cascade from a profile; creator references become `NULL`; the audit actor becomes `NULL`.

## Cardinality notation

Mermaid uses:

- `||` exactly one
- `o|` zero or one
- `}o` zero or many
- `}|` one or many

Example: `users ||--o| alumni_profiles` means one user has zero or one alumni profile.

## Validation

The documentation was checked against the live catalog for every table/column pair, and all Mermaid blocks were checked for balanced fences and known table names. Results are recorded in `docs/PROGRESS.md`. Mermaid was not rendered by a diagram engine in this environment.
