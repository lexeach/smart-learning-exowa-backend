const ChapterCompletion = require("../models/chapterCompletion.model");

/**
 * One-time migration for teacher-scoped Learning Cycle uniqueness.
 * Enabled only when RUN_LEARNING_CYCLE_INDEX_MIGRATION=true.
 * Existing ChapterCompletion documents are not modified or deleted.
 */
module.exports = async function migrateLearningCycleTeacherIndex() {
  const collection = ChapterCompletion.collection;
  const indexes = await collection.indexes();

  const legacy = indexes.find((index) =>
    index.unique &&
    index.key?.className === 1 &&
    index.key?.syllabus === 1 &&
    index.key?.subject === 1 &&
    index.key?.chapter === 1 &&
    !index.key?.teacher
  );

  if (legacy) {
    await collection.dropIndex(legacy.name);
    console.log(`[Phase 5 migration] Removed legacy index: ${legacy.name}`);
  }

  const currentIndexes = await collection.indexes();
  const targetExists = currentIndexes.some((index) =>
    index.name === "teacher_learning_cycle_identity_unique"
  );

  if (!targetExists) {
    await collection.createIndex(
      { teacher: 1, className: 1, syllabus: 1, subject: 1, chapter: 1 },
      { unique: true, name: "teacher_learning_cycle_identity_unique" }
    );
  }

  console.log("[Phase 5 migration] SUCCESS: teacher-scoped Learning Cycle index is ready. Existing documents were preserved.");
};
