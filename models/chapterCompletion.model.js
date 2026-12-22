const mongoose = require("mongoose");

const chapterCompletionSchema = new mongoose.Schema({
  className: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  book: { type: String, default: "", trim: true },
  syllabus: { type: String, required: true, trim: true },
  chapter: { type: String, required: true, trim: true },
  language: { type: String, default: "English" },
  questionCount: { type: Number, default: 10, min: 5, max: 20 },
  confidence: { type: String, enum: ["Easy", "Average", "Difficult", ""], default: "" },
  remarks: { type: String, default: "" },
  teacher: { type: require("mongoose").Schema.Types.ObjectId, ref: "User", required: true, index: true },
  createdBy: { type: String, required: true },
  completedBy: { type: String, required: true },
  status: { type: String, enum: ["Generating", "Assessment Ready", "Generation Failed"], default: "Generating" },
  paper: { type: mongoose.Schema.Types.ObjectId, ref: "Paper", default: null },
  generationError: { type: String, default: "" },
}, { timestamps: true });

// One common generated paper per teacher + Learning Cycle identity.
chapterCompletionSchema.index({ teacher: 1, className: 1, syllabus: 1, subject: 1, book: 1, chapter: 1 }, { unique: true });
module.exports = mongoose.model("ChapterCompletion", chapterCompletionSchema);
