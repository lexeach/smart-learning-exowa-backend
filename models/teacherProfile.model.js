const mongoose = require("mongoose");

const teachingCombinationSchema = new mongoose.Schema({
  className: { type: String, trim: true, required: true },
  syllabus: { type: String, trim: true, required: true },
  subject: { type: String, trim: true, required: true },
  // Book is deliberately stored separately from the uniqueness identity.
  book: { type: String, trim: true, required: true },
  active: { type: Boolean, default: true },
}, { _id: false });

const teacherProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "School", default: null, index: true },
  subjects: [{ type: mongoose.Schema.Types.ObjectId, ref: "Subject" }],
  grades: [{ type: String, trim: true }],
  bio: { type: String, default: "" },
  teachingCombinations: { type: [teachingCombinationSchema], default: [] },
}, { timestamps: true });

module.exports = mongoose.model("TeacherProfile", teacherProfileSchema);
