const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");
const User = require("../models/user.model");

/**
 * Protect Routes
 * Verify JWT Token
 */
const protect = asyncHandler(async (req, res, next) => {
  let token;

  // Check Authorization Header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer ")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];

      // Verify Token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get Logged-in User
      req.user = await User.findById(decoded.id).select("-password").populate("childProfile", "name age grade owner parent isDeleted");

      if (!req.user) {
        res.status(401);
        throw new Error("User not found.");
      }

      if (!req.user.isActive) {
        res.status(403);
        throw new Error("Your account has been disabled.");
      }

      // Enforce hierarchy approval for newly onboarded accounts. Legacy accounts
      // with not_required remain compatible until they are explicitly migrated.
      if (["teacher", "parent", "child", "student"].includes(req.user.role) &&
          ["pending", "rejected", "suspended"].includes(req.user.approvalStatus)) {
        res.status(403);
        throw new Error(`Account access is ${req.user.approvalStatus}. Please contact your approving ${req.user.role === "teacher" ? "admin" : "teacher"}.`);
      }

      next();
    } catch (error) {
      console.error("JWT Error:", error.message);

      res.status(401);

      if (error.name === "TokenExpiredError") {
        throw new Error("Session expired. Please login again.");
      }

      if (error.name === "JsonWebTokenError") {
        throw new Error("Invalid authentication token.");
      }

      throw new Error("Authentication failed.");
    }
  }

  if (!token) {
    res.status(401);
    throw new Error("No authentication token provided.");
  }
});

/**
 * Role-Based Authorization
 * Example: authorize("admin")
 * Example: authorize("admin", "parent")
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      res.status(403);
      throw new Error("You are not authorized to access this resource.");
    }

    next();
  };
};
const adminAuth = authorize("admin");
module.exports = {
  auth: protect,
  protect,
  authorize,
  adminAuth,
};