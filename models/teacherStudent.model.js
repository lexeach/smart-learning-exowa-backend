const mongoose = require("mongoose");

const teacherStudentSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  child: { type: mongoose.Schema.Types.ObjectId, ref: "Child", required: true, index: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "School", default: null, index: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null },
  grade: { type: String, required: true, trim: true },
  syllabus: { type: String, default: "", trim: true },
  matchedSubjects: [{ type: String, trim: true }],
  connectionSource: { type: String, enum: ["manual", "automatic"], default: "manual" },
  isPrimaryTeacher: { type: Boolean, default: false, index: true },
  status: { type: String, enum: ["pending", "approved", "rejected", "suspended", "ended"], default: "pending", index: true },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  approvedAt: { type: Date, default: null },
  endedAt: { type: Date, default: null },
}, { timestamps: true });
teacherStudentSchema.index({ teacher: 1, child: 1, subject: 1 }, { unique: true });
teacherStudentSchema.index({ child: 1, status: 1 });

module.exports = mongoose.model("TeacherStudent", teacherStudentSchema);
