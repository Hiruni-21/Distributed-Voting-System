const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const requestLogger = require("./middleware/requestLogger");
const authRoutes = require("./routes/authRoutes");

const app = express();
app.use(requestLogger);

app.use(helmet());

// Allow the React dev-server (and any future origins) to call this service
app.use(cors({
  origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json());

// Rate limiters — applied per route so /health is unaffected
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts. Please try again in 15 minutes." },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many registration attempts. Please try again in 1 hour." },
});

app.use("/auth/login", loginLimiter);
app.use("/auth/register", registerLimiter);
app.use("/auth", authRoutes);

// Liveness probe
app.get("/health", (req, res) => res.json({ status: "ok", service: "auth-service" }));

// Centralized error handler — must be last
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ERROR ${req.method} ${req.path}:`, err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ message: err.message || "Internal server error" });
});

mongoose.connect("mongodb://mongo:27017/voting");

app.listen(4000, () => {
  console.log("Auth Service running on port 4000");
});
