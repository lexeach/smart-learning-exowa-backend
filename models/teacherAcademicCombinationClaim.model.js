const mongoose = require("mongoose");

// One Class + Syllabus + Subject owner per school. Book is deliberately excluded.
const teacherAcademicCombinationClaimSchema = new mongoose.Schema({
  school: { type: mongoose.Schema.Types.ObjectId, ref: "School", default: null },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  classKey: { type: String, required: true, trim: true, lowercase: true },
  syllabusKey: { type: String, required: true, trim: true, lowercase: true },
  subjectKey: { type: String, required: true, trim: true, lowercase: true },
  className: { type: String, required: true, trim: true },
  syllabus: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
}, { timestamps: true });

teacherAcademicCombinationClaimSchema.index(
  { school: 1, classKey: 1, syllabusKey: 1, subjectKey: 1 },
  { unique: true, name: "uniq_school_class_syllabus_subject" }
);

module.exports = mongoose.model("TeacherAcademicCombinationClaim", teacherAcademicCombinationClaimSchema);
