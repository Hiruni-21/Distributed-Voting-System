const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const router = express.Router();

// Read secrets from environment; fall back to dev-only placeholders so the
// service can start without a .env file during local development.
const JWT_SECRET = process.env.JWT_SECRET || "dev_jwt_secret_do_not_use_in_prod";
const ADMIN_SECRET = process.env.ADMIN_SECRET || "dev_admin_secret_do_not_use_in_prod";

// POST /auth/register — create a new voter account
router.post("/register", async (req, res, next) => {
  try {
    const { name, username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "Username and password are required." });
    }

    const existing = await User.findOne({ username });
    if (existing) {
      return res.status(409).json({ message: "An account with that email already exists." });
    }

    const hashed = await bcrypt.hash(password, 10);
    // Requests with the correct ADMIN_SECRET header are promoted to ADMIN role
    const isAdmin = req.headers["x-admin-secret"] === ADMIN_SECRET;
    const user = new User({ name, username, password: hashed, role: isAdmin ? "ADMIN" : "VOTER" });
    await user.save();

    res.status(201).json({ message: "Account created successfully." });
  } catch (err) {
    next(err);
  }
});

// POST /auth/login — validate credentials and return a JWT
router.post("/login", async (req, res, next) => {
  try {
    const user = await User.findOne({ username: req.body.username });
    if (!user) return res.status(401).json({ message: "User not found." });

    const valid = await bcrypt.compare(req.body.password, user.password);
    if (!valid) return res.status(401).json({ message: "Invalid password." });

    const token = jwt.sign(
      { id: user._id, role: user.role },
      JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({ token });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
