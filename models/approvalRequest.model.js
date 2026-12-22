const mongoose = require("mongoose");

const approvalRequestSchema = new mongoose.Schema({
  requestType: { type: String, enum: ["teacher_signup", "parent_teacher_connection", "child_teacher_enrollment", "school_signup"], required: true, index: true },
  requester: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  targetUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  child: { type: mongoose.Schema.Types.ObjectId, ref: "Child", default: null, index: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "School", default: null },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  status: { type: String, enum: ["pending", "approved", "rejected", "cancelled"], default: "pending", index: true },
  note: { type: String, default: "", trim: true },
  decisionNote: { type: String, default: "", trim: true },
  decidedAt: { type: Date, default: null },
}, { timestamps: true });
approvalRequestSchema.index({ requestType: 1, requester: 1, targetUser: 1, child: 1, status: 1 });

module.exports = mongoose.model("ApprovalRequest", approvalRequestSchema);
