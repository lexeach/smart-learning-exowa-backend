/**
 * One-time index migration. Run from backend root:
 * node scripts/migrate-learning-cycle-teacher-index.js
 * Existing ChapterCompletion documents are not modified or deleted.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const ChapterCompletion = require("../models/chapterCompletion.model");
(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
    const collection = ChapterCompletion.collection;
    const key = { teacher: 1, className: 1, syllabus: 1, subject: 1, chapter: 1 };
    let indexes = await collection.indexes();
    const legacy = indexes.find(index => index.unique && index.key?.className === 1 && index.key?.syllabus === 1 && index.key?.subject === 1 && index.key?.chapter === 1 && !index.key?.teacher);
    if (legacy) {
      await collection.dropIndex(legacy.name);
      console.log(`[Phase 5 migration] Removed legacy index: ${legacy.name}`);
    }
    indexes = await collection.indexes();
    const existing = indexes.find(index => index.unique === true && Object.keys(index.key || {}).length === Object.keys(key).length && Object.entries(key).every(([field, direction]) => index.key[field] === direction));
    if (existing) {
      console.log(`[Phase 5 migration] Reusing existing teacher index: ${existing.name}`);
    } else {
      await collection.createIndex(key, { unique: true });
      console.log("[Phase 5 migration] Created teacher-scoped unique index.");
    }
    console.log("[Phase 5 migration] SUCCESS: teacher-scoped Learning Cycle index is ready. Existing documents were preserved.");
  } catch (error) {
    console.error("Learning Cycle index migration failed:", error);
    process.exitCode = 1;
  } finally { await mongoose.disconnect(); }
})();
