const User = require("../models/user.model");

/**
 * One-time deployment seed for resetting an existing administrator password.
 *
 * Enable only for the deployment intended to perform the reset:
 *   RESET_ADMIN_PASSWORD=true
 *   ADMIN_EMAIL=admin@exowa.com
 *   ADMIN_PASSWORD=<new strong password>
 *
 * The User model's pre-save hook hashes the password with bcrypt.
 */
const seedAdminPassword = async () => {
  if (String(process.env.RESET_ADMIN_PASSWORD).toLowerCase() !== "true") {
    return false;
  }

  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email) throw new Error("ADMIN_EMAIL is required for the one-time admin password reset.");
  if (!password || password.length < 10) {
    throw new Error("ADMIN_PASSWORD must contain at least 10 characters for the one-time admin password reset.");
  }

  const admin = await User.findOne({ email }).select("+password");
  if (!admin) {
    throw new Error(`Admin password reset stopped: no user found for ${email}. No account was created.`);
  }
  if (admin.role !== "admin") {
    throw new Error(`Admin password reset stopped: ${email} is not an admin. No account was changed.`);
  }

  admin.password = password;
  await admin.save();

  console.log(`ONE-TIME ADMIN PASSWORD RESET SUCCESS: ${email}`);
  console.log("Disable RESET_ADMIN_PASSWORD or remove it from Render Environment now.");
  return true;
};

module.exports = seedAdminPassword;
