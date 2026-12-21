# Smart Learning Cycle – Grade-level common assessment update

## Architecture
- ChapterCompletion is a grade-level record (className + syllabus + subject + chapter unique key).
- One shared Paper contains the immutable generated question set and is linked through learningCycleCompletionId.
- LearningCycleAttempt stores each child's answers, status, marks, accuracy and time separately.
- Parent access is checked against Child.parent; grade eligibility is checked against Child.grade. Admin can access all profiles.
- Shared Paper submissions through the legacy `/api/papers/answer` endpoint are rejected. Use `/api/learning-cycle/:id/submit` with childId instead.
- Existing non-Learning-Cycle paper answer flow is unchanged.

## Endpoints
- GET `/api/learning-cycle/students?grade=<grade>` – parent-owned profiles.
- GET `/api/learning-cycle` – grade-level chapter completion records.
- POST `/api/learning-cycle` – create common assessment.
- POST `/api/learning-cycle/:id/retry` – retry failed generation.
- GET `/api/learning-cycle/:id/assessment?childId=<child>` – fetch shared questions and create/reuse the child's attempt.
- POST `/api/learning-cycle/:id/submit` – evaluate and save child-specific attempt.

## Important limitations / next integration
- R3 factor definitions remain keyed by shared Paper + question. R3 progress is now keyed by authenticated User + selected Child profile; all R3 endpoints validate and accept childId for Grade-level Learning Cycle papers. See R3_CHILD_SCOPE_MIGRATION.md for the one-time index migration.
- This update provides per-child assessment attempt, marks and learning insight summary. It does not yet create a complete persisted subject/topic insight report or connect the SLC attempt screen to the recursive R3 dialog.
- Existing child-specific ChapterCompletion records from earlier SLC builds are not migrated automatically. Back up the database and plan a migration before deploying over a database containing those records.
- No database reset/drop operation is included.
