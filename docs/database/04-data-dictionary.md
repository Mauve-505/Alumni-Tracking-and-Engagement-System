# Data Dictionary

Complete column-level dictionary for the implemented PostgreSQL schema, verified against a live PostgreSQL 18 catalog.

Legend: **PK** primary key · **FK** foreign key · **UK** unique key · `-` no default.

## users

Login accounts for alumni and administrators.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('users_id_seq')` | Surrogate account identifier. |
| `email` | `character varying(255)` | UK | No | - | Login identity. Normalized to lower case by the application. |
| `password_hash` | `character varying(255)` | - | No | - | bcrypt hash; never a plaintext password. |
| `role` | `character varying(10)` | - | No | `'alumni'::character varying` | Authorization role: `alumni` or `admin`. |
| `token_version` | `integer` | - | No | `0` | Incremented on logout to revoke every issued JWT for the account. |
| `created_at` | `timestamp without time zone` | - | Yes | `now()` | Account creation timestamp. |

## alumni_profiles

Personal, academic and verification data for an alumni account.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('alumni_profiles_id_seq')` | Surrogate profile identifier. |
| `user_id` | `integer` | FK → `users.id`, UK | No | - | Owning account; one profile per user. Deleted with the account. |
| `first_name` | `character varying(100)` | - | No | - | Given name. |
| `last_name` | `character varying(100)` | - | No | - | Family name. |
| `middle_name` | `character varying(100)` | - | Yes | - | Middle name or initial. |
| `college` | `character varying(150)` | - | Yes | - | WMSU college or department. |
| `graduation_year` | `integer` | - | Yes | - | Graduation batch; CHECK 1900-2100 when present. |
| `program` | `character varying(150)` | - | Yes | - | Degree program or course. |
| `phone` | `character varying(30)` | - | Yes | - | Contact number. Private in public API responses. |
| `address` | `text` | - | Yes | - | Postal or current address. Private. |
| `bio` | `text` | - | Yes | - | Professional summary shown on the profile. |
| `photo_url` | `text` | - | Yes | - | Public relative path to the profile photo. |
| `certificate_url` | `text` | - | Yes | - | Private relative path to the graduation certificate. |
| `employment_status` | `character varying(20)` | - | Yes | - | CHECK `employed`, `self_employed`, `unemployed`, `further_study`. |
| `status` | `character varying(10)` | - | No | `'pending'::character varying` | Verification state: `pending`, `verified`, `rejected`. |
| `rejection_reason` | `text` | - | Yes | - | Explanation entered by an administrator on rejection. |
| `reviewed_by` | `integer` | FK → `users.id` | Yes | - | Administrator who reviewed the profile; set to NULL if that user is deleted. |
| `reviewed_at` | `timestamp without time zone` | - | Yes | - | Time of the last verification decision. |
| `created_at` | `timestamp without time zone` | - | Yes | `now()` | Profile creation timestamp. |
| `updated_at` | `timestamp without time zone` | - | Yes | `now()` | Last update; maintained by `trg_alumni_profiles_updated_at` on UPDATE. |

## employment_history

Repeatable employment records for an alumni profile.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('employment_history_id_seq')` | Surrogate record identifier. |
| `profile_id` | `integer` | FK → `alumni_profiles.id` | No | - | Owning profile; deleted with it. |
| `company` | `character varying(150)` | - | No | - | Employer or organization. |
| `position` | `character varying(150)` | - | No | - | Job title or role. |
| `industry` | `character varying(100)` | - | Yes | - | Industry classification. |
| `start_date` | `date` | - | Yes | - | Employment start date. |
| `end_date` | `date` | - | Yes | - | Employment end date; CHECK end ≥ start when both exist. |
| `is_current` | `boolean` | - | Yes | `false` | Marks the current position; the API clears `end_date` when true. |

## institutions

Reference list of schools and universities.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('institutions_id_seq')` | Surrogate institution identifier. |
| `name` | `character varying(200)` | UK | No | - | Official institution name. |
| `country` | `character varying(80)` | - | No | `'Philippines'::character varying` | Country of the institution. |
| `created_at` | `timestamp without time zone` | - | Yes | `now()` | Row creation timestamp. |

## education

Further-education records attached to an alumni profile.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('education_id_seq')` | Surrogate record identifier. |
| `profile_id` | `integer` | FK → `alumni_profiles.id` | No | - | Owning profile; deleted with it. |
| `institution_id` | `integer` | FK → `institutions.id` | Yes | - | Known institution; set to NULL if removed from the reference list. |
| `institution` | `character varying(150)` | - | No | - | Display name, including free-text institutions. |
| `level` | `character varying(20)` | - | Yes | - | CHECK `certificate`, `diploma`, `bachelors`, `masters`, `doctorate`, `short_course`. |
| `degree` | `character varying(150)` | - | Yes | - | Degree or program completed. |
| `year` | `integer` | - | Yes | - | Completion year; CHECK 1900-2100 when present. |

## achievements

Awards and accomplishments belonging to an alumni profile.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('achievements_id_seq')` | Surrogate achievement identifier. |
| `profile_id` | `integer` | FK → `alumni_profiles.id` | No | - | Owning profile; deleted with it. |
| `title` | `character varying(200)` | - | No | - | Short achievement title. |
| `description` | `text` | - | Yes | - | Longer explanation. |
| `achievement_date` | `date` | - | Yes | - | Date the achievement was earned. |
| `image_url` | `text` | - | Yes | - | Optional image path or URL. |
| `is_featured` | `boolean` | - | No | `false` | Whether it is highlighted in the Alumni Spotlight. |
| `created_at` | `timestamp without time zone` | - | Yes | `now()` | Row creation timestamp. |

## uploaded_files

Metadata for files stored under the upload directory.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('uploaded_files_id_seq')` | Surrogate file identifier. |
| `owner_user_id` | `integer` | FK → `users.id` | No | - | Account that uploaded the file; deleted with the account. |
| `kind` | `character varying(20)` | - | No | - | Storage category: `photos`, `certificates` or `images`. |
| `path` | `text` | UK | No | - | Relative path (`kind/filename`) under `UPLOAD_DIR`. |
| `mime` | `character varying(50)` | - | No | - | Detected MIME type. |
| `size_bytes` | `integer` | - | No | - | File size; CHECK greater than zero. Used for quota accounting. |
| `created_at` | `timestamp without time zone` | - | No | `now()` | Upload timestamp. |

## posts

News items and announcements.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('posts_id_seq')` | Surrogate post identifier. |
| `author_id` | `integer` | FK → `users.id` | Yes | - | Author; set to NULL if the account is deleted. |
| `title` | `character varying(200)` | - | No | - | Post headline. |
| `content` | `text` | - | No | - | Full body text. |
| `type` | `character varying(10)` | - | No | `'news'::character varying` | CHECK `news` or `update`. |
| `category` | `character varying(50)` | - | Yes | - | Display category. |
| `image_url` | `text` | - | Yes | - | Optional image path or URL. |
| `featured` | `boolean` | - | No | `false` | Marks a highlighted story. |
| `status` | `character varying(10)` | - | No | `'published'::character varying` | CHECK `draft`, `scheduled`, `published`. |
| `scheduled_at` | `timestamp without time zone` | - | Yes | - | Publication time for scheduled posts; required when status is `scheduled`. |
| `published_at` | `timestamp without time zone` | - | Yes | `now()` | Publication timestamp. |
| `updated_at` | `timestamp without time zone` | - | Yes | `now()` | Last update; maintained by `trg_posts_updated_at`. |

## events

Alumni events, optionally targeted by college or batch.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('events_id_seq')` | Surrogate event identifier. |
| `title` | `character varying(200)` | - | No | - | Event name. |
| `description` | `text` | - | Yes | - | Event details. |
| `location` | `character varying(200)` | - | Yes | - | Venue or online location. |
| `event_date` | `timestamp without time zone` | - | No | - | Event date/time. |
| `start_time` | `time without time zone` | - | Yes | - | Start time of day. |
| `end_time` | `time without time zone` | - | Yes | - | End time; CHECK greater than `start_time` when both exist. |
| `rsvp_deadline` | `date` | - | Yes | - | Last date to respond. |
| `category` | `character varying(50)` | - | Yes | - | Display category. |
| `organizer` | `character varying(150)` | - | Yes | - | Organizing office or chapter. |
| `agenda` | `jsonb` | - | Yes | - | JSON array of agenda items. |
| `image_url` | `text` | - | Yes | - | Optional banner path or URL. |
| `target_college` | `character varying(150)` | - | Yes | - | Optional invitation filter; NULL means everyone. |
| `target_batch` | `integer` | - | Yes | - | Optional batch filter; CHECK 1900-2200 when present. |
| `status` | `character varying(10)` | - | No | `'published'::character varying` | CHECK `draft` or `published`. |
| `created_by` | `integer` | FK → `users.id` | Yes | - | Organizer account; set to NULL if deleted. |
| `created_at` | `timestamp without time zone` | - | Yes | `now()` | Row creation timestamp. |
| `updated_at` | `timestamp without time zone` | - | Yes | `now()` | Last update; maintained by `trg_events_updated_at`. |

## event_rsvps

One response per alumni per event, including attendance.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('event_rsvps_id_seq')` | Surrogate RSVP identifier. |
| `event_id` | `integer` | FK → `events.id` | No | - | Responded event; deleted with it. |
| `profile_id` | `integer` | FK → `alumni_profiles.id` | No | - | Responding alumni; deleted with the profile. |
| `response` | `character varying(10)` | - | No | - | CHECK `going`, `maybe`, `declined`. |
| `attended` | `boolean` | - | No | `false` | Attendance marked by an administrator. |
| `registered_at` | `timestamp without time zone` | - | No | `now()` | Time the RSVP was recorded. |

Unique pair: (`event_id`, `profile_id`).

## surveys

Survey definitions created by administrators.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('surveys_id_seq')` | Surrogate survey identifier. |
| `title` | `character varying(200)` | - | No | - | Survey title. |
| `description` | `text` | - | Yes | - | Instructions or purpose. |
| `status` | `character varying(10)` | - | No | `'draft'::character varying` | CHECK `draft`, `open`, `closed`. |
| `opens_at` | `timestamp without time zone` | - | Yes | - | Optional opening time. |
| `closes_at` | `timestamp without time zone` | - | Yes | - | Optional closing time. |
| `created_by` | `integer` | FK → `users.id` | Yes | - | Creator; set to NULL if the account is deleted. |
| `created_at` | `timestamp without time zone` | - | Yes | `now()` | Row creation timestamp. |

## survey_questions

Ordered questions belonging to a survey.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('survey_questions_id_seq')` | Surrogate question identifier. |
| `survey_id` | `integer` | FK → `surveys.id` | No | - | Parent survey; deleted with it. |
| `question_text` | `text` | - | No | - | Prompt shown to the alumni. |
| `question_type` | `character varying(20)` | - | No | - | CHECK `single_choice`, `multiple_choice`, `text`, `rating`. |
| `options` | `jsonb` | - | Yes | - | JSON array of choices; required for choice questions. |
| `is_required` | `boolean` | - | No | `true` | Whether an answer is mandatory. |
| `position` | `integer` | - | No | `0` | Display order within the survey. |

## survey_responses

One participation record per alumni per survey.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('survey_responses_id_seq')` | Surrogate response identifier. |
| `survey_id` | `integer` | FK → `surveys.id` | No | - | Answered survey; deleted with it. |
| `profile_id` | `integer` | FK → `alumni_profiles.id` | No | - | Responding alumni; deleted with the profile. |
| `submitted_at` | `timestamp without time zone` | - | Yes | `now()` | Last submission time. |

Unique pair: (`survey_id`, `profile_id`).

## survey_answers

Individual answers within a survey response.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('survey_answers_id_seq')` | Surrogate answer identifier. |
| `response_id` | `integer` | FK → `survey_responses.id` | No | - | Parent response; deleted with it. |
| `question_id` | `integer` | FK → `survey_questions.id` | No | - | Answered question; deleted with it. |
| `answer` | `jsonb` | - | No | - | JSON value: text, number, choice string or array of choices. |

Unique pair: (`response_id`, `question_id`).

## census_submissions

Census updates waiting for administrative review.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('census_submissions_id_seq')` | Surrogate submission identifier. |
| `profile_id` | `integer` | FK → `alumni_profiles.id` | No | - | Submitting alumni; deleted with the profile. |
| `payload` | `jsonb` | - | No | - | Complete submitted census form. |
| `status` | `character varying(10)` | - | No | `'pending'::character varying` | CHECK `pending`, `applied`, `rejected`. |
| `review_note` | `text` | - | Yes | - | Administrator note, especially on rejection. |
| `reviewed_by` | `integer` | FK → `users.id` | Yes | - | Reviewing administrator; set to NULL if deleted. |
| `reviewed_at` | `timestamp without time zone` | - | Yes | - | Review timestamp. |
| `created_at` | `timestamp without time zone` | - | No | `now()` | Submission timestamp. |

## audit_log

Administrative activity trail.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `id` | `integer` | PK | No | `nextval('audit_log_id_seq')` | Surrogate log identifier. |
| `actor_id` | `integer` | FK → `users.id` | Yes | - | Acting user; set to NULL if deleted. |
| `action` | `character varying(60)` | - | No | - | Machine-readable action name. |
| `target_type` | `character varying(40)` | - | Yes | - | Entity type affected. |
| `target_id` | `integer` | - | Yes | - | Entity identifier; intentionally not a foreign key (targets may be deleted). |
| `details` | `jsonb` | - | Yes | - | Optional structured context. |
| `created_at` | `timestamp without time zone` | - | Yes | `now()` | Event timestamp. |

## schema_migrations

Infrastructure ledger maintained by the migration runner. Not part of the business domain.

| Column | Data type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| `version` | `text` | PK | No | - | Migration filename that has been applied. |
| `applied_at` | `timestamp without time zone` | - | No | `now()` | When it was applied. |
