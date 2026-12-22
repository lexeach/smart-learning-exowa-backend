const mongoose = require("mongoose");

const teacherParentSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "School", default: null, index: true },
  status: { type: String, enum: ["pending", "approved", "rejected", "suspended", "ended"], default: "pending", index: true },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
  endedAt: { type: Date, default: null },
}, { timestamps: true });
teacherParentSchema.index({ teacher: 1, parent: 1 }, { unique: true });
teacherParentSchema.index({ parent: 1, status: 1 });

module.exports = mongoose.model("TeacherParent", teacherParentSchema);
