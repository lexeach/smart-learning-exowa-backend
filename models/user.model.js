const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    mobile: {
      type: String,
      default: "",
      trim: true,
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false,
    },

    role: {
      type: String,
      enum: ["parent", "student", "child", "teacher", "school", "admin"],
      default: "parent",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    // Hierarchy onboarding state. Existing accounts remain active by default;
    // newly invited accounts are created with an explicit pending state.
    approvalStatus: {
      type: String,
      enum: ["not_required", "pending", "approved", "rejected", "suspended"],
      default: "not_required",
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    schoolProfile: { type: mongoose.Schema.Types.ObjectId, ref: "School", default: null, index: true },

    // Child login accounts are linked to exactly one existing Child profile.
    childLoginId: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    childProfile: { type: mongoose.Schema.Types.ObjectId, ref: "Child", default: undefined },
    parentUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },

    lastLogin: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Hash password before saving
 */
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);

  next();
});

/**
 * Compare Password
 */
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// One child login per Child profile; parent/admin accounts are not indexed by null values.
userSchema.index({ childProfile: 1 }, { unique: true, partialFilterExpression: { childProfile: { $type: "objectId" } } });

module.exports = mongoose.model("User", userSchema);