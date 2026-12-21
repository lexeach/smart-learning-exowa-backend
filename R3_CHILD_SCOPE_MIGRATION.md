# R3 Child Profile Scope – Deployment Notes

## What changed

- `R3Factor` remains shared by `paper + questionId`; it stores the question-specific concept tree and on-demand learning content.
- `R3FactorProgress` is now scoped by `paper + questionId + user + child + factorId`.
- Every R3 endpoint accepts `childId` in its JSON body. For Grade-level Learning Cycle papers (`learningCycleCompletionId` is present), `childId` is mandatory.
- The API verifies that the authenticated parent owns the selected, non-deleted Child profile and that the child's grade matches the shared paper's grade.
- Ordinary non-Learning-Cycle papers remain backward compatible: if `childId` is omitted, the legacy per-user scope is used.
- The Learning Cycle assessment page now exposes the R3 dialog for each question and sends the selected `childId` on all R3 calls.

## Existing MongoDB index migration

The previous unique index did not include `child`. It must be removed once, otherwise MongoDB can reject a second child's progress row for the same factor. This operation removes only the index, not any documents.

Run in the application's MongoDB database (mongosh):

```js
db.r3factorprogress.getIndexes()
// If present, remove the old index:
db.r3factorprogress.dropIndex("paper_1_questionId_1_user_1_factorId_1")
```

The updated Mongoose model declares the new unique index named `r3_progress_per_learner`. Confirm it exists after the app starts:

```js
db.r3factorprogress.getIndexes()
```

Do not delete or reset the collection. Existing rows without `child` remain queryable as legacy `child: null` progress.

## R3 request examples

All endpoints use `POST` and the authenticated token:

- `/api/r3-factor/generate`
- `/api/r3-factor/questions`
- `/api/r3-factor/verify`
- `/api/r3-factor/learning-content`
- `/api/r3-factor/expand`

Example body:

```json
{
  "paperId": "PAPER_OBJECT_ID",
  "questionId": "1",
  "questionNumber": 1,
  "childId": "CHILD_OBJECT_ID",
  "factorId": "FACTOR_ID"
}
```

Verification additionally sends `attemptId` and `answers`. The selected child's verification history is stored independently from siblings' history.

## Compatibility / rollout

1. Back up the database.
2. Deploy backend and frontend together.
3. Drop the old unique index as shown above; do not drop the collection.
4. Confirm a parent with two children in the same grade gets separate R3 progress for each child.
5. Confirm a parent cannot send another parent's `childId`.
6. Confirm ordinary Paper R3 calls without `childId` still use the legacy user-level scope.

The old backend does not understand the new child-scoped index or selected-child R3 calls. Roll back the application code only after considering any new child-specific progress rows created after deployment.
