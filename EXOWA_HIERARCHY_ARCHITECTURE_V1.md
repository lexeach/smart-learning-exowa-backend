# Exowa Hierarchy Architecture Specification v1.0

## Approved decisions
- School/institution is optional. Independent teachers may report directly to Admin.
- One Parent may connect with multiple Teachers.
- Teacher accounts require Admin approval.
- Parent accounts are invited/created through a Teacher and require that Teacher's approval.
- Child profiles remain owned by the Parent. Child's first/primary Teacher approves initial enrollment; additional Teachers approve only their own subject/class association.
- Learning Cycle is Teacher-owned. A Learning Cycle paper is visible only to eligible students assigned to that Teacher.
- Manual papers are created by Teachers for their eligible assigned students.
- When a Parent changes/adds a Teacher, historical records are retained and remain attributable to the original Teacher/relationship.

## Identity and relationship rules
1. User is the authentication identity. Child remains a profile linked to one Parent and one child login identity.
2. TeacherParent represents a many-to-many Parent/Teacher relationship.
3. TeacherStudent represents a teacher-to-child academic enrollment scoped by grade and optional subject.
4. A Parent can have multiple TeacherParent records; a Child can have multiple approved TeacherStudent records.
5. Primary Teacher is an explicit TeacherStudent relationship. It is not inferred from the most recent teacher.
6. Teacher changes must end/suspend a relationship, not delete it. Existing papers, assignments, attempts, results and R3 records remain immutable historical records.
7. Every read/write API must authorize using authenticated user plus active relationship scope. A client-supplied childId or teacherId alone is never trusted.

## Approval rules
- Teacher signup: Admin reviewer.
- Parent invitation/connection: inviting Teacher reviewer.
- Initial Child enrollment: Primary Teacher reviewer.
- Additional Child enrollment: target Teacher reviewer; primary approval is not repeated.
- Rejected/suspended relationships do not grant academic data access.

## Paper and Learning Cycle rules
- LearningCycle belongs to a Teacher and includes grade, syllabus, subject, book and chapter identity.
- One common Paper may be generated per Teacher + LearningCycle version. Paper content is shared; PaperAssignment and Attempt/Result are student-specific.
- Manual Paper belongs to the creating Teacher and is assigned only to that Teacher's eligible students.
- Parent sees consolidated child performance across connected Teachers; each Teacher sees only their own assigned students and teacher-owned academic records.
- R3 remains tied to its existing question/paper identifiers and student attempt context. Do not duplicate shared R3 structure per student or alter verification rules.

## Migration safety
- No destructive migration. Existing User, Child, Paper, Attempt, Result and R3 identifiers remain unchanged.
- Existing Parent-Child links remain authoritative during rollout.
- Existing accounts default to `approvalStatus=not_required`; newly created hierarchy accounts use explicit pending/approved states.
- Backfill TeacherParent/TeacherStudent relationships only after a confirmed teacher mapping exists. Never guess a teacher for historical records.
- Deploy additive schema first, then APIs, then UI, then relationship backfill and enforcement.
- Keep rollback possible by feature flagging new hierarchy enforcement until data and access tests pass.

## Phased implementation
### Phase 1 — Schema foundation (this package)
Add Teacher/School roles and hierarchy status fields to User. Add School, TeacherProfile, TeacherParent, TeacherStudent, ApprovalRequest and AuditLog collections. No existing collections are dropped or rewritten.

### Phase 2 — Onboarding and approval APIs
Implement Admin teacher approval/invitation, Teacher parent invitations, Parent child enrollment requests, primary-teacher approval, and additional subject/class enrollment approval. Add audit events and notifications.

### Phase 3 — Authorization and relationship-scoped APIs
Enforce teacher/parent/child scope across Papers, Paper Assignments, Attempts, Results, Learning Cycle and R3. Derive identity from JWT and database relationships, not request body IDs.

### Phase 4 — Role-specific dashboards and navigation
Build Admin, Teacher, Parent and Child dashboards; optional School dashboard; role-aware navigation and invitation/approval screens.

### Phase 5 — Teacher-owned Learning Cycle and Paper workflows
Move Learning Cycle ownership to Teacher; generate common papers once per teacher/cycle; create per-student assignments and isolated attempts. Teacher creates Manual Papers for eligible students.

### Phase 6 — Migration, QA and rollout
Backfill verified relationships, run security and regression tests, enable hierarchy enforcement gradually, and verify historical data retention.

## Phase 1 scope note
This release is the additive database/schema foundation only. It does not yet activate signup/approval workflows, dashboard pages, or relationship enforcement. Those require the subsequent phases and regression tests.
