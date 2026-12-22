/**
 * Additive index migration for teacher-scoped Learning Cycle identities.
 * Run once after deploying Phase 5: node scripts/migrate-learning-cycle-teacher-index.js
 * It intentionally does not delete or rewrite any ChapterCompletion records.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const ChapterCompletion = require("../models/chapterCompletion.model");
(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
    const collection = ChapterCompletion.collection;
    const indexes = await collection.indexes();
    const legacy = indexes.find(index => index.unique && index.key?.className === 1 && index.key?.syllabus === 1 && index.key?.subject === 1 && index.key?.chapter === 1 && !index.key?.teacher);
    if (legacy) await collection.dropIndex(legacy.name);
    await collection.createIndex({ teacher: 1, className: 1, syllabus: 1, subject: 1, chapter: 1 }, { unique: true, name: "teacher_learning_cycle_identity_unique" });
    console.log("Learning Cycle teacher-scoped index is ready. Existing records were preserved.");
  } catch (error) {
    console.error("Learning Cycle index migration failed:", error);
    process.exitCode = 1;
  } finally { await mongoose.disconnect(); }
})();
