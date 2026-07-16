const express = require("express");
const mongoose = require("mongoose");
const voteRoutes = require("./routes/voteRoutes");

const app = express();
app.use(express.json());

app.use("/votes", voteRoutes);

// Health check endpoint (for Watchdog)
app.get("/health", (req, res) => {
  res.send("OK");
});

// Centralized error handler — must be last
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ERROR ${req.method} ${req.path}:`, err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ message: err.message || "Internal server error" });
});

mongoose.connect("mongodb://mongo:27017/voting");

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Voting Service running on port ${PORT}`);
});
