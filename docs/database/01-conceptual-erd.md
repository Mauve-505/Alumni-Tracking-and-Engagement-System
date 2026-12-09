# Conceptual ERD

**Level:** Conceptual - business entities and relationships only. No attributes, data types or keys.

## Diagram

```mermaid
erDiagram
    USER_ACCOUNT ||--o| ALUMNI_PROFILE : "has"
    USER_ACCOUNT ||--o{ NEWS_POST : "authors"
    USER_ACCOUNT ||--o{ ALUMNI_EVENT : "organizes"
    USER_ACCOUNT ||--o{ SURVEY : "creates"
    USER_ACCOUNT ||--o{ UPLOADED_FILE : "owns"
    USER_ACCOUNT ||--o{ AUDIT_ENTRY : "performs"

    ALUMNI_PROFILE ||--o{ EMPLOYMENT_RECORD : "has"
    ALUMNI_PROFILE ||--o{ EDUCATION_RECORD : "has"
    ALUMNI_PROFILE ||--o{ ACHIEVEMENT : "earns"
    ALUMNI_PROFILE ||--o{ EVENT_RSVP : "responds"
    ALUMNI_PROFILE ||--o{ SURVEY_RESPONSE : "submits"
    ALUMNI_PROFILE ||--o{ CENSUS_SUBMISSION : "submits"

    INSTITUTION ||--o{ EDUCATION_RECORD : "is named in"

    ALUMNI_EVENT ||--o{ EVENT_RSVP : "receives"

    SURVEY ||--o{ SURVEY_QUESTION : "contains"
    SURVEY ||--o{ SURVEY_RESPONSE : "collects"
    SURVEY_RESPONSE ||--o{ SURVEY_ANSWER : "includes"
    SURVEY_QUESTION ||--o{ SURVEY_ANSWER : "is answered by"
```

## Business entities

| Conceptual entity | Business meaning | Physical table |
|---|---|---|
| USER_ACCOUNT | A person who can sign in, with a role of alumni or administrator | `users` |
| ALUMNI_PROFILE | The alumni record attached to an account | `alumni_profiles` |
| EMPLOYMENT_RECORD | A job held by an alumni | `employment_history` |
| EDUCATION_RECORD | Further education completed by an alumni | `education` |
| INSTITUTION | A school or university used by education records | `institutions` |
| ACHIEVEMENT | An award or accomplishment of an alumni | `achievements` |
| NEWS_POST | A news item or announcement | `posts` |
| ALUMNI_EVENT | An event organized for alumni | `events` |
| EVENT_RSVP | An alumni response to an event, with attendance | `event_rsvps` |
| SURVEY | A questionnaire created by an administrator | `surveys` |
| SURVEY_QUESTION | A question inside a survey | `survey_questions` |
| SURVEY_RESPONSE | One alumni's participation in a survey | `survey_responses` |
| SURVEY_ANSWER | One answer inside a response | `survey_answers` |
| CENSUS_SUBMISSION | A census update awaiting administrative review | `census_submissions` |
| UPLOADED_FILE | A stored file owned by a user | `uploaded_files` |
| AUDIT_ENTRY | A record of an administrative action | `audit_log` |

`INSTITUTION` participates only through education records. `UPLOADED_FILE` is owned by an account rather than a profile because administrators also upload content images.

## Relationship explanations

- **User → Alumni profile (1:0..1).** An account may have one alumni profile. Administrators normally have none. The profile cannot exist without an account.
- **User → Content (1:N).** A user may author many posts, organize many events and create many surveys. Content is retained if the account is removed, so the physical creator reference is nullable.
- **Profile → Employment/Education/Achievements (1:N).** These are repeatable details owned by one profile. Deleting the profile removes the details.
- **Institution → Education (1:N).** An education record may reference a known institution; it always keeps the institution name for display.
- **Profile ↔ Event (M:N through RSVP).** Many alumni can respond to many events; each response is unique per pair and carries attendance.
- **Survey structure.** A survey has many questions and many responses. A response has many answers, each tied to one question of that survey.
- **Profile → Census submission (1:N).** An alumni may submit census updates over time; each is reviewed before it changes the profile.
- **Administrator review.** Administrators review profiles and census submissions. This is the same `USER_ACCOUNT` entity related again to `ALUMNI_PROFILE`/`CENSUS_SUBMISSION` through `reviewed_by`. It is described in text rather than drawn twice to avoid crossing lines.
