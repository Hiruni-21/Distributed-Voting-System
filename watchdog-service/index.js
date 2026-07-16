const express = require("express");
const axios = require("axios");
const cors = require("cors");
const helmet = require("helmet");
const requestLogger = require("./middleware/requestLogger");

const app = express();
app.use(requestLogger);
app.use(helmet());
app.use(cors({ origin: ["http://localhost:3000", "http://127.0.0.1:3000"] }));
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok", service: "watchdog-service" }));

const PRIMARY = "http://voting-primary:5000";
const BACKUP = "http://voting-backup:5000";

let activeServer = PRIMARY;

// Health check every 5 seconds
setInterval(async () => {
  try {
    await axios.get(`${PRIMARY}/health`, { timeout: 2000 });
    activeServer = PRIMARY;
    console.log("Primary server is alive");
  } catch {
    activeServer = BACKUP;
    console.log("Primary down. Switched to backup");
  }
}, 5000);

// Proxy vote requests
app.post("/votes/vote", async (req, res, next) => {
  try {
    const response = await axios.post(
      `${activeServer}/votes/vote`,
      req.body,
      { headers: req.headers }
    );
    res.send(response.data);
  } catch (err) {
    next(err);
  }
});

// Centralized error handler — must be last
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ERROR ${req.method} ${req.path}:`, err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ message: err.message || "Internal server error" });
});

app.listen(6000, () => {
  console.log("Watchdog running on port 6000");
});
