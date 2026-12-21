require("dotenv").config();
const mongoose = require("mongoose");
const Paper = require("../models/paper.model");
(async () => {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
  await mongoose.connect(process.env.MONGO_URI);
  const learningCycle = await Paper.updateMany(
    { learningCycleCompletionId: { $ne: null }, generationSource: { $ne: "learning_cycle" } },
    { $set: { generationSource: "learning_cycle" } }
  );
  const manual = await Paper.updateMany(
    { $or: [{ generationSource: { $exists: false } }, { generationSource: null }] },
    { $set: { generationSource: "manual" } }
  );
  console.log(JSON.stringify({ learningCycleUpdated: learningCycle.modifiedCount, manualUpdated: manual.modifiedCount }));
  await mongoose.disconnect();
})().catch(async (error) => { console.error(error); await mongoose.disconnect(); process.exit(1); });
