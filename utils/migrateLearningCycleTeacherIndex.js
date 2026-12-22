const ChapterCompletion = require("../models/chapterCompletion.model");

/**
 * One-time migration for teacher-scoped Learning Cycle uniqueness.
 * Enabled only when RUN_LEARNING_CYCLE_INDEX_MIGRATION=true.
 * Existing ChapterCompletion documents are not modified or deleted.
 */
module.exports = async function migrateLearningCycleTeacherIndex() {
  const collection = ChapterCompletion.collection;
  const key = { teacher: 1, className: 1, syllabus: 1, subject: 1, chapter: 1 };
  const sameKey = (candidate) =>
    candidate.unique === true &&
    Object.keys(candidate.key || {}).length === Object.keys(key).length &&
    Object.entries(key).every(([field, direction]) => candidate.key[field] === direction);

  let indexes = await collection.indexes();
  const legacy = indexes.find((index) =>
    index.unique && index.key?.className === 1 && index.key?.syllabus === 1 &&
    index.key?.subject === 1 && index.key?.chapter === 1 && !index.key?.teacher
  );

  if (legacy) {
    await collection.dropIndex(legacy.name);
    console.log(`[Phase 5 migration] Removed legacy index: ${legacy.name}`);
  }

  indexes = await collection.indexes();
  const existingTeacherIndex = indexes.find(sameKey);
  if (existingTeacherIndex) {
    console.log(`[Phase 5 migration] Reusing existing teacher index: ${existingTeacherIndex.name}`);
  } else {
    // Let MongoDB use the same generated name as the Mongoose schema index.
    await collection.createIndex(key, { unique: true });
    console.log("[Phase 5 migration] Created teacher-scoped unique index.");
  }

  console.log("[Phase 5 migration] SUCCESS: teacher-scoped Learning Cycle index is ready. Existing documents were preserved.");
};
