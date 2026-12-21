# Exowa Unified Paper + Parent/Child update

## Added backend capabilities
- Child login account linked to an existing Child profile (`User.role=child`, `childProfile`, `parentUser`, `childLoginId`). Passwords use the existing bcrypt pre-save hook.
- Parent-only endpoint to create/reset/activate/deactivate a child's login: `PUT /api/children/:id/login` with `{ "loginId": "...", "password": "...", "isActive": true }`. Existing account can be disabled with `{ "isActive": false }`.
- Login accepts the child Login ID in the existing `email` field or as `loginId`/`username`.
- Parent and child dashboard endpoints: `GET /api/children/dashboard/parent`, `GET /api/children/dashboard/child`, and parent view `GET /api/children/dashboard/child/:id`.
- `showChild` now checks parent ownership; child/student token can retrieve only its linked Child profile.
- Paper model has `generationSource` (`manual` / `learning_cycle`). Learning Cycle papers are classified automatically when `learningCycleCompletionId` is set.
- Paper list accepts `?generationSource=manual` or `?generationSource=learning_cycle`.
- Parent active child context is sent by the frontend as `x-exowa-active-child`; backend verifies ownership before associating a newly generated manual paper with that child.
- Existing paper detail reads require authentication and enforce owner/assigned-child access; update/delete are restricted to the paper owner or admin.

## Deployment / migration
1. Deploy backend code first.
2. Set normal existing Render environment variables; no new secret is required.
3. Run `node scripts/migrate-unified-paper-source.js` once against the intended MongoDB database. It marks records with `learningCycleCompletionId` as `learning_cycle` and missing source values as `manual`; it does not delete records.
4. Deploy frontend.
5. In Children Management, Parent selects **Manage Login** and creates a unique Login ID and initial password for each child. Existing child profiles remain intact.
6. Child logs in using the Login ID in the existing User ID field.

## Important scope / verification notes
- Existing child profiles do not automatically receive login credentials; Parent must create them.
- Parent dashboard currently provides child cards and paper-count summary; it does not yet calculate a full marks/accuracy/time consolidated analytics report.
- Child dashboard currently displays class, paper count, and recent papers. Deep isolation across every legacy Learning Cycle / R3 endpoint and every attempt/submission endpoint still needs endpoint-by-endpoint authorization testing before production use.
- The frontend dependency installation/build did not complete in this environment, so no successful Vite production build is claimed. Backend JavaScript syntax checks passed. MongoDB integration, real login, and Render/Netlify end-to-end tests have not been run.
