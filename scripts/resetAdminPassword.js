require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/user.model");

const resetAdminPassword = async () => {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email) throw new Error("ADMIN_EMAIL is missing.");
  if (!password || password.length < 10) {
    throw new Error("ADMIN_PASSWORD must be set and contain at least 10 characters.");
  }

  await connectDB();

  try {
    const admin = await User.findOne({ email }).select("+password");
    if (!admin) {
      throw new Error(`No account found for ADMIN_EMAIL: ${email}. No user was changed.`);
    }
    if (admin.role !== "admin") {
      throw new Error(`The account ${email} is not an admin. No user was changed.`);
    }

    // The User model pre-save hook hashes this password using bcrypt.
    admin.password = password;
    await admin.save();

    console.log(`Admin password updated successfully for ${email}.`);
    console.log("The password itself has not been printed.");
  } finally {
    await mongoose.disconnect();
  }
};

resetAdminPassword().catch(async (error) => {
  console.error("Admin password reset failed:", error.message);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
