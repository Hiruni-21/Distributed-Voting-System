const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const requestLogger = require("./middleware/requestLogger");
const resultRoutes = require("./routes/resultRoutes");

const app = express();
app.use(requestLogger);
app.use(helmet());
app.use(cors({ origin: ["http://localhost:3000", "http://127.0.0.1:3000"] }));
app.use("/api", resultRoutes);

// Liveness probe
app.get("/health", (req, res) => res.json({ status: "ok", service: "result-service" }));

// Centralized error handler — must be last
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ERROR ${req.method} ${req.path}:`, err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ message: err.message || "Internal server error" });
});

mongoose.connect("mongodb://mongo:27017/voting");

app.listen(7000, () => {
  console.log("Result Service running on port 7000");
});
