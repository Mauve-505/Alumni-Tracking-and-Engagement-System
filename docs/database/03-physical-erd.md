# Physical ERD - PostgreSQL Implementation

**Level:** Physical - actual PostgreSQL tables, column names, data types, key designations, constraints, defaults and indexes, verified against a live PostgreSQL 18 catalog.

All timestamps are `TIMESTAMP WITHOUT TIME ZONE`. `SERIAL` columns are shown as `integer` with a `SERIAL` comment because PostgreSQL implements them as an integer plus a sequence default.

## A. Identity and profile

```mermaid
erDiagram
    users ||--o| alumni_profiles : "user_id"
    users ||--o{ uploaded_files : "owner_user_id"
    alumni_profiles ||--o{ employment_history : "profile_id"
    alumni_profiles ||--o{ education : "profile_id"
    institutions ||--o{ education : "institution_id"
    alumni_profiles ||--o{ achievements : "profile_id"

    users {
        integer id PK "SERIAL"
        varchar email UK "NOT NULL, max 255"
        varchar password_hash "NOT NULL, max 255"
        varchar role "NOT NULL, default 'alumni', CHECK alumni|admin, max 10"
        integer token_version "NOT NULL, default 0"
        timestamp created_at "default now()"
    }
    alumni_profiles {
        integer id PK "SERIAL"
        integer user_id FK "NOT NULL, UNIQUE, references users ON DELETE CASCADE"
        varchar first_name "NOT NULL, max 100"
        varchar last_name "NOT NULL, max 100"
        varchar middle_name "max 100"
        varchar college "max 150"
        integer graduation_year "CHECK 1900..2100 or NULL"
        varchar program "max 150"
        varchar phone "max 30"
        text address
        text bio
        text photo_url
        text certificate_url
        varchar employment_status "CHECK employed|self_employed|unemployed|further_study or NULL, max 20"
        varchar status "NOT NULL, default 'pending', CHECK pending|verified|rejected, max 10"
        text rejection_reason
        integer reviewed_by FK "references users ON DELETE SET NULL"
        timestamp reviewed_at
        timestamp created_at "default now()"
        timestamp updated_at "default now(), trigger on UPDATE"
    }
    employment_history {
        integer id PK "SERIAL"
        integer profile_id FK "NOT NULL, references alumni_profiles ON DELETE CASCADE"
        varchar company "NOT NULL, max 150"
        varchar position "NOT NULL, max 150"
        varchar industry "max 100"
        date start_date
        date end_date
        boolean is_current "default false"
    }
    institutions {
        integer id PK "SERIAL"
        varchar name UK "NOT NULL, max 200"
        varchar country "NOT NULL, default 'Philippines', max 80"
        timestamp created_at "default now()"
    }
    education {
        integer id PK "SERIAL"
        integer profile_id FK "NOT NULL, references alumni_profiles ON DELETE CASCADE"
        integer institution_id FK "references institutions ON DELETE SET NULL"
        varchar institution "NOT NULL, max 150"
        varchar level "CHECK certificate|diploma|bachelors|masters|doctorate|short_course or NULL, max 20"
        varchar degree "max 150"
        integer year "CHECK 1900..2100 or NULL"
    }
    achievements {
        integer id PK "SERIAL"
        integer profile_id FK "NOT NULL, references alumni_profiles ON DELETE CASCADE"
        varchar title "NOT NULL, max 200"
        text description
        date achievement_date
        text image_url
        boolean is_featured "NOT NULL, default false"
        timestamp created_at "default now()"
    }
    uploaded_files {
        integer id PK "SERIAL"
        integer owner_user_id FK "NOT NULL, references users ON DELETE CASCADE"
        varchar kind "NOT NULL, max 20"
        text path UK "NOT NULL, UNIQUE"
        varchar mime "NOT NULL, max 50"
        integer size_bytes "NOT NULL, CHECK > 0"
        timestamp created_at "NOT NULL, default now()"
    }
```

| Table | PK | Foreign keys (delete rule) | Unique / CHECK | Non-key indexes |
|---|---|---|---|---|
| `users` | `id` | - | `email UNIQUE`; `role IN ('alumni','admin')` | `users_email_key` (unique) |
| `alumni_profiles` | `id` | `user_id → users` CASCADE; `reviewed_by → users` SET NULL | `user_id UNIQUE`; status/employment status enums; graduation year range | `idx_profiles_status`, `idx_profiles_college`, `idx_profiles_year` |
| `employment_history` | `id` | `profile_id → alumni_profiles` CASCADE | end date ≥ start date | `idx_employment_profile` |
| `institutions` | `id` | - | `name UNIQUE` | - |
| `education` | `id` | `profile_id → alumni_profiles` CASCADE; `institution_id → institutions` SET NULL | level enum; year range | `idx_education_profile` |
| `achievements` | `id` | `profile_id → alumni_profiles` CASCADE | - | `idx_achievements_featured` |
| `uploaded_files` | `id` | `owner_user_id → users` CASCADE | `path UNIQUE`; `size_bytes > 0` | `idx_uploaded_files_owner` |

## B. Content and engagement

```mermaid
erDiagram
    users o|--o{ posts : "author_id"
    users o|--o{ events : "created_by"
    events ||--o{ event_rsvps : "event_id"
    alumni_profiles ||--o{ event_rsvps : "profile_id"

    users {
        integer id PK
    }
    alumni_profiles {
        integer id PK
    }
    posts {
        integer id PK "SERIAL"
        integer author_id FK "references users ON DELETE SET NULL"
        varchar title "NOT NULL, max 200"
        text content "NOT NULL"
        varchar type "NOT NULL, default 'news', CHECK news|update, max 10"
        varchar category "max 50"
        text image_url
        boolean featured "NOT NULL, default false"
        varchar status "NOT NULL, default 'published', CHECK draft|scheduled|published, max 10"
        timestamp scheduled_at
        timestamp published_at "default now()"
        timestamp updated_at "default now(), trigger on UPDATE"
    }
    events {
        integer id PK "SERIAL"
        varchar title "NOT NULL, max 200"
        text description
        varchar location "max 200"
        timestamp event_date "NOT NULL"
        time start_time
        time end_time
        date rsvp_deadline
        varchar category "max 50"
        varchar organizer "max 150"
        jsonb agenda
        text image_url
        varchar target_college "max 150"
        integer target_batch "CHECK 1900..2200 or NULL"
        varchar status "NOT NULL, default 'published', CHECK draft|published, max 10"
        integer created_by FK "references users ON DELETE SET NULL"
        timestamp created_at "default now()"
        timestamp updated_at "default now(), trigger on UPDATE"
    }
    event_rsvps {
        integer id PK "SERIAL"
        integer event_id FK "NOT NULL, references events ON DELETE CASCADE"
        integer profile_id FK "NOT NULL, references alumni_profiles ON DELETE CASCADE"
        varchar response "NOT NULL, CHECK going|maybe|declined, max 10"
        boolean attended "NOT NULL, default false"
        timestamp registered_at "NOT NULL, default now()"
    }
```

| Table | PK | Foreign keys (delete rule) | Unique / CHECK | Non-key indexes |
|---|---|---|---|---|
| `posts` | `id` | `author_id → users` SET NULL | type/status enums; scheduled post requires `scheduled_at` | `idx_posts_status(status, scheduled_at)`, `idx_posts_author` |
| `events` | `id` | `created_by → users` SET NULL | status enum; end time > start time; target batch range | `idx_events_date`, `idx_events_creator` |
| `event_rsvps` | `id` | `event_id → events` CASCADE; `profile_id → alumni_profiles` CASCADE | `UNIQUE(event_id, profile_id)`; response enum | `idx_rsvps_event`, `idx_rsvps_profile` |

## C. Surveys and census

```mermaid
erDiagram
    users o|--o{ surveys : "created_by"
    surveys ||--o{ survey_questions : "survey_id"
    surveys ||--o{ survey_responses : "survey_id"
    survey_responses ||--o{ survey_answers : "response_id"
    survey_questions ||--o{ survey_answers : "question_id"
    alumni_profiles ||--o{ survey_responses : "profile_id"
    alumni_profiles ||--o{ census_submissions : "profile_id"
    users o|--o{ census_submissions : "reviewed_by"

    users {
        integer id PK
    }
    alumni_profiles {
        integer id PK
    }
    surveys {
        integer id PK "SERIAL"
        varchar title "NOT NULL, max 200"
        text description
        varchar status "NOT NULL, default 'draft', CHECK draft|open|closed, max 10"
        timestamp opens_at
        timestamp closes_at
        integer created_by FK "references users ON DELETE SET NULL"
        timestamp created_at "default now()"
    }
    survey_questions {
        integer id PK "SERIAL"
        integer survey_id FK "NOT NULL, references surveys ON DELETE CASCADE"
        text question_text "NOT NULL"
        varchar question_type "NOT NULL, CHECK single_choice|multiple_choice|text|rating, max 20"
        jsonb options
        boolean is_required "NOT NULL, default true"
        integer position "NOT NULL, default 0"
    }
    survey_responses {
        integer id PK "SERIAL"
        integer survey_id FK "NOT NULL, references surveys ON DELETE CASCADE"
        integer profile_id FK "NOT NULL, references alumni_profiles ON DELETE CASCADE"
        timestamp submitted_at "default now()"
    }
    survey_answers {
        integer id PK "SERIAL"
        integer response_id FK "NOT NULL, references survey_responses ON DELETE CASCADE"
        integer question_id FK "NOT NULL, references survey_questions ON DELETE CASCADE"
        jsonb answer "NOT NULL"
    }
    census_submissions {
        integer id PK "SERIAL"
        integer profile_id FK "NOT NULL, references alumni_profiles ON DELETE CASCADE"
        jsonb payload "NOT NULL"
        varchar status "NOT NULL, default 'pending', CHECK pending|applied|rejected, max 10"
        text review_note
        integer reviewed_by FK "references users ON DELETE SET NULL"
        timestamp reviewed_at
        timestamp created_at "NOT NULL, default now()"
    }
```

| Table | PK | Foreign keys (delete rule) | Unique / CHECK | Non-key indexes |
|---|---|---|---|---|
| `surveys` | `id` | `created_by → users` SET NULL | status enum | `idx_surveys_creator` |
| `survey_questions` | `id` | `survey_id → surveys` CASCADE | question type enum; choice questions require non-empty JSON array options | - |
| `survey_responses` | `id` | `survey_id → surveys` CASCADE; `profile_id → alumni_profiles` CASCADE | `UNIQUE(survey_id, profile_id)` | `idx_survey_responses_profile` |
| `survey_answers` | `id` | `response_id → survey_responses` CASCADE; `question_id → survey_questions` CASCADE | `UNIQUE(response_id, question_id)` | `idx_survey_answers_question` |
| `census_submissions` | `id` | `profile_id → alumni_profiles` CASCADE; `reviewed_by → users` SET NULL | status enum | `idx_census_status(status, created_at)`, `idx_census_profile` |

## D. Audit and infrastructure

```mermaid
erDiagram
    users o|--o{ audit_log : "actor_id"

    users {
        integer id PK
    }
    audit_log {
        integer id PK "SERIAL"
        integer actor_id FK "references users ON DELETE SET NULL"
        varchar action "NOT NULL, max 60"
        varchar target_type "max 40"
        integer target_id
        jsonb details
        timestamp created_at "default now()"
    }
    schema_migrations {
        text version PK
        timestamp applied_at "NOT NULL, default now()"
    }
```

| Table | PK | Foreign keys (delete rule) | Unique / CHECK | Non-key indexes |
|---|---|---|---|---|
| `audit_log` | `id` | `actor_id → users` SET NULL | - | `idx_audit_created`, `idx_audit_actor` |
| `schema_migrations` | `version` | - | - | - |

## Triggers

| Table | Trigger | Timing / event | Function |
|---|---|---|---|
| `alumni_profiles` | `trg_alumni_profiles_updated_at` | BEFORE UPDATE, row | `set_updated_at()` |
| `posts` | `trg_posts_updated_at` | BEFORE UPDATE, row | `set_updated_at()` |
| `events` | `trg_events_updated_at` | BEFORE UPDATE, row | `set_updated_at()` |

## Physical notes

- Every `id` primary key is a `SERIAL` (`integer` + sequence) except `schema_migrations.version`, which is `text`.
- `event_rsvps`, `survey_responses`, `survey_answers`, `uploaded_files`, `institutions` and `users` carry additional unique indexes beyond their primary keys.
- `census_submissions.payload` and `audit_log.details` are unconstrained JSONB by design; `survey_answers.answer` is JSONB with a NOT NULL requirement; `events.agenda` and `survey_questions.options` are optional JSONB.
- The six `ON DELETE SET NULL` foreign-key columns (`alumni_profiles.reviewed_by`, `posts.author_id`, `events.created_by`, `surveys.created_by`, `audit_log.actor_id`, `census_submissions.reviewed_by`) preserve the child row while removing the actor reference.
