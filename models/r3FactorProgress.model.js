const mongoose = require("mongoose");

const r3FactorProgressSchema = new mongoose.Schema({
  paper: { type: mongoose.Schema.Types.ObjectId, ref: "Paper", required: true },
  // Existing per-paper question reference (questionNumber for current plain-object questions).
  questionId: { type: String, required: true },
  questionIndex: { type: Number, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  // Selected learner profile. Required for shared Grade-level Learning Cycle papers;
  // null preserves the legacy per-user scope for ordinary papers.
  child: { type: mongoose.Schema.Types.ObjectId, ref: "Child", default: null },
  factorId: { type: String, required: true },
  score: { type: Number, default: 0 },
  totalQuestions: { type: Number, default: 3 },
  status: { type: String, enum: ["Pending", "Completed"], default: "Pending" },
  attempts: { type: Number, default: 0 },
  lastAttemptAt: { type: Date, default: null },
  // User-specific active set; correctness is kept server-side until submission.
  activeQuestionSet: { type: mongoose.Schema.Types.Mixed, default: null },
  attemptHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
}, { timestamps: true });

r3FactorProgressSchema.index({ paper: 1, questionId: 1, user: 1, child: 1, factorId: 1 }, { unique: true, partialFilterExpression: { questionId: { $type: 'string' } }, name: "r3_progress_per_learner" });
module.exports = mongoose.model("R3FactorProgress", r3FactorProgressSchema);
