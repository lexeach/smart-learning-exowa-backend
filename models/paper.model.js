const mongoose = require("mongoose");

const paperSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true },
    syllabus: { type: String },
    chapter_from: { type: String },
    //chapter_to: { type: String },
    language: { type: String },
    authorId: { type: String },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    ownerTeacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    file: { type: String },

    // Existing structure (Keep as it is)
    questions: { type: [Object], default: [] },
    answers: { type: [Object], default: [] },

    children: { type: mongoose.Schema.Types.ObjectId, ref: "Child" },
    childrenId: { type: String },
    no_of_question: { type: String },
    className: { type: String },
    url: { type: String },
    otp: { type: Number },

    topics: [{ type: String }],
    topicLimit: { type: Number, default: 1, min: 0 },
    childLimit: { type: Number, default: 1, min: 0 },

    isExplanationGenerated: { type: Boolean, default: false },

    // Unified Paper Management source; legacy records are classified as manual.
    generationSource: { type: String, enum: ["manual", "learning_cycle"], default: "manual", index: true },

    // ===== NEW FIELD =====
    learningCycleCompletionId: { type: mongoose.Schema.Types.ObjectId, ref: "ChapterCompletion", default: null },

    paperStatus: {
      type: String,
      enum: ["Pending", "Completed"],
      default: "Pending",
    },

    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

paperSchema.pre("validate", function (next) {
  if (this.learningCycleCompletionId) this.generationSource = "learning_cycle";
  next();
});

module.exports = mongoose.model("Paper", paperSchema);
