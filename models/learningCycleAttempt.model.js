const mongoose = require("mongoose");
const attemptSchema = new mongoose.Schema({
  completion: { type: mongoose.Schema.Types.ObjectId, ref: "ChapterCompletion", required: true, index: true },
  paper: { type: mongoose.Schema.Types.ObjectId, ref: "Paper", required: true },
  child: { type: mongoose.Schema.Types.ObjectId, ref: "Child", required: true },
  status: { type: String, enum: ["Ready", "In Progress", "Submitted", "Evaluated"], default: "Ready" },
  answers: { type: [mongoose.Schema.Types.Mixed], default: [] },
  totalQuestions: { type: Number, default: 0 },
  correct: { type: Number, default: 0 },
  wrong: { type: Number, default: 0 },
  accuracy: { type: Number, default: 0 },
  timeTaken: { type: Number, default: 0 },
  submittedAt: { type: Date, default: null },
}, { timestamps: true });
attemptSchema.index({ completion: 1, child: 1 }, { unique: true });
module.exports = mongoose.model("LearningCycleAttempt", attemptSchema);
