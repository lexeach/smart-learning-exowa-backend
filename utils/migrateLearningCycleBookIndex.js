const ChapterCompletion = require("../models/chapterCompletion.model");

// One-time migration: include Book in teacher-scoped Learning Cycle identity.
// Existing documents are preserved; missing book values remain empty strings.
module.exports = async function migrateLearningCycleBookIndex() {
  const collection = ChapterCompletion.collection;
  const oldKey = { teacher: 1, className: 1, syllabus: 1, subject: 1, chapter: 1 };
  const newKey = { teacher: 1, className: 1, syllabus: 1, subject: 1, book: 1, chapter: 1 };
  let indexes = await collection.indexes();
  const same = (idx, key) => idx.unique === true && Object.keys(idx.key || {}).length === Object.keys(key).length && Object.entries(key).every(([k,v]) => idx.key[k] === v);
  const oldIndex = indexes.find(idx => same(idx, oldKey));
  if (oldIndex) {
    await collection.dropIndex(oldIndex.name);
    console.log(`[Learning Cycle Book migration] Removed old index: ${oldIndex.name}`);
  }
  indexes = await collection.indexes();
  if (!indexes.some(idx => same(idx, newKey))) {
    await collection.createIndex(newKey, { unique: true });
    console.log("[Learning Cycle Book migration] Created teacher + class + syllabus + subject + book + chapter unique index.");
  } else {
    console.log("[Learning Cycle Book migration] New Book-aware index already exists.");
  }
  console.log("[Learning Cycle Book migration] SUCCESS. Existing chapter-completion documents were preserved.");
};
