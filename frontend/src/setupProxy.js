/**
 * CRA development proxy configuration.
 * This file is loaded automatically by react-scripts — no import needed.
 * Each rule forwards matching browser requests to the correct Docker service,
 * so the browser always talks to localhost:3000 (same origin, no CORS).
 */
const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = function (app) {
  // Auth service  — POST /auth/login, POST /auth/register, etc.
  app.use(
    "/auth",
    createProxyMiddleware({
      target: "http://auth-service:4000",
      changeOrigin: true,
    })
  );

  // Watchdog service — POST /votes/vote, etc.
  app.use(
    "/votes",
    createProxyMiddleware({
      target: "http://watchdog-service:6000",
      changeOrigin: true,
    })
  );

  // Result service — GET /api/results, etc.
  app.use(
    "/api",
    createProxyMiddleware({
      target: "http://result-service:7000",
      changeOrigin: true,
    })
  );
};
