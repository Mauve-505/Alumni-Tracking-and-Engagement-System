# Logical ERD

**Level:** Logical - attributes, primary keys, foreign keys, unique keys and cardinalities. Database-specific types and indexes are intentionally omitted.

The logical model is split into four readable projections. Together they cover every domain table. Stub entities (`users`, `alumni_profiles`) are repeated only as relationship anchors. `schema_migrations` is infrastructure and is included in the final projection.

## A. Identity and profile

```mermaid
erDiagram
    users ||--o| alumni_profiles : "has"
    users ||--o{ uploaded_files : "owns"
    alumni_profiles ||--o{ employment_history : "has"
    alumni_profiles ||--o{ education : "has"
    institutions ||--o{ education : "is named in"
    alumni_profiles ||--o{ achievements : "earns"

    users {
        integer id PK
        varchar email UK
        varchar password_hash
        varchar role
        integer token_version
        timestamp created_at
    }
    alumni_profiles {
        integer id PK
        integer user_id FK "UNIQUE; references users"
        varchar first_name
        varchar last_name
        varchar middle_name
        varchar college
        integer graduation_year
        varchar program
        varchar phone
        text address
        text bio
        text photo_url
        text certificate_url
        varchar employment_status
        varchar status
        text rejection_reason
        integer reviewed_by FK "references users; nullable"
        timestamp reviewed_at
        timestamp created_at
        timestamp updated_at
    }
    employment_history {
        integer id PK
        integer profile_id FK "references alumni_profiles"
        varchar company
        varchar position
        varchar industry
        date start_date
        date end_date
        boolean is_current
    }
    institutions {
        integer id PK
        varchar name UK
        varchar country
        timestamp created_at
    }
    education {
        integer id PK
        integer profile_id FK "references alumni_profiles"
        integer institution_id FK "references institutions; nullable"
        varchar institution
        varchar level
        varchar degree
        integer year
    }
    achievements {
        integer id PK
        integer profile_id FK "references alumni_profiles"
        varchar title
        text description
        date achievement_date
        text image_url
        boolean is_featured
        timestamp created_at
    }
    uploaded_files {
        integer id PK
        integer owner_user_id FK "references users"
        varchar kind
        text path UK
        varchar mime
        integer size_bytes
        timestamp created_at
    }
```

`reviewed_by` is a second relationship from `users` to `alumni_profiles`. It is shown as an FK attribute rather than a second line to keep the diagram readable.

## B. Content and engagement

```mermaid
erDiagram
    users o|--o{ posts : "authors (nullable)"
    users o|--o{ events : "organizes (nullable)"
    events ||--o{ event_rsvps : "receives"
    alumni_profiles ||--o{ event_rsvps : "responds"

    users {
        integer id PK
    }
    alumni_profiles {
        integer id PK
    }
    posts {
        integer id PK
        integer author_id FK "references users; nullable"
        varchar title
        text content
        varchar type
        varchar category
        text image_url
        boolean featured
        varchar status
        timestamp scheduled_at
        timestamp published_at
        timestamp updated_at
    }
    events {
        integer id PK
        varchar title
        text description
        varchar location
        timestamp event_date
        time start_time
        time end_time
        date rsvp_deadline
        varchar category
        varchar organizer
        json agenda
        text image_url
        varchar target_college
        integer target_batch
        varchar status
        integer created_by FK "references users; nullable"
        timestamp created_at
        timestamp updated_at
    }
    event_rsvps {
        integer id PK
        integer event_id FK "references events"
        integer profile_id FK "references alumni_profiles"
        varchar response
        boolean attended
        timestamp registered_at
    }
```

The pair `(event_id, profile_id)` is unique: one RSVP per alumni per event.

## C. Surveys and census

```mermaid
erDiagram
    users o|--o{ surveys : "creates (nullable)"
    surveys ||--o{ survey_questions : "contains"
    surveys ||--o{ survey_responses : "collects"
    survey_responses ||--o{ survey_answers : "includes"
    survey_questions ||--o{ survey_answers : "is answered by"
    alumni_profiles ||--o{ survey_responses : "submits"
    alumni_profiles ||--o{ census_submissions : "submits"
    users o|--o{ census_submissions : "reviews (nullable)"

    users {
        integer id PK
    }
    alumni_profiles {
        integer id PK
    }
    surveys {
        integer id PK
        varchar title
        text description
        varchar status
        timestamp opens_at
        timestamp closes_at
        integer created_by FK "references users; nullable"
        timestamp created_at
    }
    survey_questions {
        integer id PK
        integer survey_id FK "references surveys"
        text question_text
        varchar question_type
        json options
        boolean is_required
        integer position
    }
    survey_responses {
        integer id PK
        integer survey_id FK "references surveys"
        integer profile_id FK "references alumni_profiles"
        timestamp submitted_at
    }
    survey_answers {
        integer id PK
        integer response_id FK "references survey_responses"
        integer question_id FK "references survey_questions"
        json answer
    }
    census_submissions {
        integer id PK
        integer profile_id FK "references alumni_profiles"
        json payload
        varchar status
        text review_note
        integer reviewed_by FK "references users; nullable"
        timestamp reviewed_at
        timestamp created_at
    }
```

Unique rules: one response per `(survey_id, profile_id)` and one answer per `(response_id, question_id)`.

## D. Audit and infrastructure

```mermaid
erDiagram
    users o|--o{ audit_log : "performs (nullable)"

    users {
        integer id PK
    }
    audit_log {
        integer id PK
        integer actor_id FK "references users; nullable"
        varchar action
        varchar target_type
        integer target_id
        json details
        timestamp created_at
    }
    schema_migrations {
        text version PK
        timestamp applied_at
    }
```

`schema_migrations` has no foreign keys; it records which migration files have been applied.

## Cardinality summary

| Parent | Child | Cardinality | Nullability |
|---|---|---|---|
| users | alumni_profiles | 1 : 0..1 | child `user_id` required, unique |
| users | posts | 1 : 0..N | child `author_id` nullable |
| users | events | 1 : 0..N | child `created_by` nullable |
| users | surveys | 1 : 0..N | child `created_by` nullable |
| users | uploaded_files | 1 : 0..N | child owner required |
| users | audit_log | 1 : 0..N | child actor nullable |
| alumni_profiles | employment_history | 1 : 0..N | required |
| alumni_profiles | education | 1 : 0..N | required |
| institutions | education | 1 : 0..N | optional |
| alumni_profiles | achievements | 1 : 0..N | required |
| events | event_rsvps | 1 : 0..N | required |
| alumni_profiles | event_rsvps | 1 : 0..N | required |
| surveys | survey_questions | 1 : 0..N | required |
| surveys | survey_responses | 1 : 0..N | required |
| survey_responses | survey_answers | 1 : 0..N | required |
| survey_questions | survey_answers | 1 : 0..N | required |
| alumni_profiles | census_submissions | 1 : 0..N | required |
