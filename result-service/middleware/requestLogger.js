/**
 * Lightweight request logger middleware.
 * Logs: timestamp  method  path  status  response-time
 * No external dependency — uses process.hrtime for sub-ms precision.
 */
module.exports = function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const level = res.statusCode >= 500 ? "ERROR" :
                  res.statusCode >= 400 ? "WARN"  : "INFO";
    console.log(
      `[${new Date().toISOString()}] ${level} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(2)}ms`
    );
  });

  next();
};
