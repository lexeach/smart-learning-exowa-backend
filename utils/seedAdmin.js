const User = require("../models/user.model");

/**
 * Creates the first administrator on a fresh database.
 * Password hashing is handled by the User model's pre-save hook.
 * Idempotent: subsequent application starts do not create duplicates.
 */
const seedAdmin = async () => {
  const adminName = (process.env.ADMIN_NAME || "Exowa Administrator").trim();
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@exowa.local").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || adminPassword.length < 10) {
    throw new Error("ADMIN_PASSWORD must be set in backend/.env and contain at least 10 characters.");
  }

  const existing = await User.findOne({ email: adminEmail }).select("+password");
  if (existing) {
    if (existing.role !== "admin") {
      throw new Error(`ADMIN_EMAIL ${adminEmail} is already registered to a non-admin account. Choose a different ADMIN_EMAIL.`);
    }
    console.log(`Default admin already exists: ${adminEmail}`);
    return existing;
  }

  const admin = await User.create({
    name: adminName,
    email: adminEmail,
    password: adminPassword,
    role: "admin",
    isVerified: true,
    isActive: true,
  });

  console.log("========================================");
  console.log("Default Exowa Admin created successfully");
  console.log(`Admin email: ${adminEmail}`);
  console.log("Use ADMIN_PASSWORD from backend/.env to log in.");
  console.log("========================================");
  return admin;
};

module.exports = seedAdmin;
