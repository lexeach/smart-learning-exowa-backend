# Exowa Hierarchy — Phase 5 Release Notes

## Implemented
- Learning Cycle creation is teacher-only and scoped to the authenticated teacher.
- Learning Cycle identity is unique per teacher + grade + syllabus + subject + chapter. Two teachers may independently create the same chapter cycle.
- Only approved TeacherStudent relationships are eligible. The shared question paper is generated once per teacher/cycle; student assignments are separate records.
- Added `PaperAssignment` for teacher, parent, child, paper, source, completion and assignment status. Student answers remain in `LearningCycleAttempt`; shared Paper questions/answers are not used as student answer storage.
- Learning Cycle assessment access and submission require a matching assignment and an eligible child relationship.
- Only the owning teacher can retry a failed Learning Cycle.
- Manual paper creation is teacher-only, requires selected child IDs, validates approved TeacherStudent relationships and grade, and creates one assignment per selected student.
- Teacher paper listing is scoped to `ownerTeacher`; parent and child paper listing includes their assigned papers while retaining legacy parent-authored / child-linked paper visibility.
- Teacher Learning Cycle screen now presents the creation workflow only to teachers; admin remains able to inspect history.
- Historical Paper and assignment records are not deleted when a teacher relationship ends. Assignments retain their original teacher attribution.

## New model
- `models/paperAssignment.model.js`

## Additive schema fields
- `Paper.ownerTeacher`
- `ChapterCompletion.teacher`

## Required deployment step
Run the index migration once after deploying the backend:

```bash
node scripts/migrate-learning-cycle-teacher-index.js
```

This removes only the legacy global unique index on Learning Cycle identity and creates a teacher-scoped unique index. It does not delete or rewrite existing documents. Existing historical ChapterCompletion records are not automatically assigned to a teacher; do not guess their owner. They remain historical records and should be mapped only through a verified ownership process.

## Important limitations / QA
- Backend JS syntax validation is included in this package; a production build and live MongoDB/API/browser integration test were not available in this environment.
- The manual paper API now expects `childId` or `childIds` in the request body. Ensure the manual paper creation form sends the selected assigned student IDs before enabling it for teachers in production.
- Existing Learning Cycle UI was updated for teacher creation; parent/student assessment access remains through the existing assessment routes and assignment checks.
- Phase 6 remains responsible for historical ownership backfill, security/regression testing, gradual enforcement and rollout.
