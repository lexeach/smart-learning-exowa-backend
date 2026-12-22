const mongoose = require("mongoose");
const paperAssignmentSchema = new mongoose.Schema({
  paper: { type: mongoose.Schema.Types.ObjectId, ref: "Paper", required: true, index: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  child: { type: mongoose.Schema.Types.ObjectId, ref: "Child", required: true, index: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  source: { type: String, enum: ["manual", "learning_cycle"], required: true },
  completion: { type: mongoose.Schema.Types.ObjectId, ref: "ChapterCompletion", default: null, index: true },
  status: { type: String, enum: ["assigned", "started", "submitted", "cancelled"], default: "assigned", index: true },
  assignedAt: { type: Date, default: Date.now },
}, { timestamps: true });
paperAssignmentSchema.index({ paper: 1, child: 1 }, { unique: true });
module.exports = mongoose.model("PaperAssignment", paperAssignmentSchema);
