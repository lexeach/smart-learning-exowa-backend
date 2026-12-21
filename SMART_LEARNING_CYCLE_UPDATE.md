# Smart Learning Cycle API update

## Added endpoints
- `GET /api/learning-cycle` — authenticated user's chapter completion and assessment history.
- `POST /api/learning-cycle` — mark a child chapter complete and synchronously generate one initial paper. Body: `childId`, `subject`, `syllabus`, `chapter`, optional `language`, `questionCount` (5/10/15/20), `confidence`, `remarks`.
- `POST /api/learning-cycle/:id/retry` — retry a failed initial assessment generation.

## Behaviour
- One initial assessment per child + subject + syllabus + chapter. A unique compound index prevents duplicate records.
- Paper is generated using the existing `getGenerateQuestion` utility and saved using the existing Paper model.
- Student still starts the paper manually from the existing Paper page.
- Current user model supports `parent`, `student`, and `admin`, but this code only enables completion entry for parent/admin because the current data model does not provide a reliable student-to-Child mapping or teacher role. Teacher/student entry requires role/relationship mapping before safely enabling it.
- Notifications are currently represented by the Learning Cycle history/status UI (Assessment Ready / Generation Failed). Push/email delivery is not included.
