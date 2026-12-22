const mongoose = require("mongoose");

const teacherProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "School", default: null, index: true },
  subjects: [{ type: mongoose.Schema.Types.ObjectId, ref: "Subject" }],
  grades: [{ type: String, trim: true }],
  teachingCombinations: [{
    className: { type: String, required: true, trim: true },
    syllabus: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    book: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true },
  }],
  bio: { type: String, default: "" },
}, { timestamps: true });

module.exports = mongoose.model("TeacherProfile", teacherProfileSchema);
