const mongoose = require("mongoose");

const schoolSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, trim: true, uppercase: true, unique: true, sparse: true },
  ownerUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  address: { type: String, default: "", trim: true },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

module.exports = mongoose.model("School", schoolSchema);
