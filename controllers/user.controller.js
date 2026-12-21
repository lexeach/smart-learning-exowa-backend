const asyncHandler = require("express-async-handler");
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");

/**
 * Generate JWT Token
 */
const generateToken = (id, role) => {
  return jwt.sign(
    {
      id,
      role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    }
  );
};

/**
 * @desc Register User
 * @route POST /api/users/register
 * @access Public
 */
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, mobile, role } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error("Please fill all required fields.");
  }

  // Email format validation
  const emailRegex =
    /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

  if (!emailRegex.test(email)) {
    res.status(400);
    throw new Error("Invalid email address.");
  }

  // Password validation
  if (password.length < 6) {
    res.status(400);
    throw new Error("Password must be at least 6 characters.");
  }

  // Existing user
  const userExists = await User.findOne({
    email: email.toLowerCase(),
  });

  if (userExists) {
    res.status(409);
    throw new Error("Email already registered.");
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    mobile,
    // Public registration must never be able to create an administrator.
    role: role === "student" ? "student" : "parent",
  });

  const token = generateToken(user._id, user.role);

  res.status(201).json({
    success: true,
    message: "Registration successful",

    token,

    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      childProfile: user.childProfile || null,
      isVerified: user.isVerified,
      isActive: user.isActive,
    },
  });
});

/**
 * @desc Login User
 * @route POST /api/users/login
 * @access Public
 */
const loginUser = asyncHandler(async (req, res) => {
  const { email, username, loginId, password } = req.body;
  const identifier = String(loginId || username || email || "").trim().toLowerCase();

  if (!identifier || !password) {
    res.status(400);
    throw new Error("Login ID and Password are required.");
  }

  const user = await User.findOne({
    $or: [{ email: identifier }, { childLoginId: identifier }],
  }).select("+password").populate("childProfile", "name age grade owner parent isDeleted");

  if (!user) {
    res.status(401);
    throw new Error("Invalid email or password.");
  }

  const isMatch = await user.matchPassword(password);

  if (!isMatch) {
    res.status(401);
    throw new Error("Invalid email or password.");
  }

  if (!user.isActive) {
    res.status(403);
    throw new Error("Your account is disabled.");
  }

  user.lastLogin = new Date();
  await user.save();

  const token = generateToken(user._id, user.role);

  res.status(200).json({
    success: true,
    message: "Login successful",

    token,

    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      childProfile: user.childProfile || null,
      isVerified: user.isVerified,
      isActive: user.isActive,
      lastLogin: user.lastLogin,
    },
  });
});

/**
 * @desc Get Logged-in User
 * @route GET /api/users/profile
 * @access Private
 */
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    res.status(404);
    throw new Error("User not found.");
  }

  res.status(200).json({
    success: true,
    user,
  });
});

/**
 * @desc Update Profile
 * @route PUT /api/users/profile
 * @access Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    res.status(404);
    throw new Error("User not found.");
  }

  user.name = req.body.name || user.name;
  user.mobile = req.body.mobile || user.mobile;

  if ((req.user.role === "child" || req.user.role === "student") && req.body.password) {
    res.status(403); throw new Error("Child password is managed by the parent.");
  }
  if (req.body.password && req.body.password.length >= 6) {
    user.password = req.body.password;
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",

    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
    },
  });
});
const getUsers = asyncHandler(async (req, res) => {
  try {
    const users = await User.find({})
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: users,
      total: users.length,
    });
  } catch (error) {
    res.status(500);
    throw new Error(error.message);
  }
});
module.exports = {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  getUsers,
};
