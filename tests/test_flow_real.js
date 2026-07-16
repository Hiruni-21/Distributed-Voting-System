/**
 * Real integration test — Distributed Voting System
 * ====================================================
 * Uses the ACTUAL Express apps from:
 *   - auth-service/routes/authRoutes.js
 *   - voting-service-primary/routes/voteRoutes.js  (+ real authMiddleware.js)
 *   - result-service/routes/resultRoutes.js
 *
 * Uses mongodb-memory-server so a real in-process MongoDB runs — no Docker needed.
 * Uses supertest to fire real HTTP requests through the real middleware stack.
 * Zero code is reimplemented — every require() points at the real source files.
 *
 * Run from repo root:
 *   cd tests && npm install && npm test
 *   — or —
 *   npm test --prefix tests
 */

"use strict";

const path   = require("path");
const Module = require("module");

// ── Resolve deps from tests/node_modules (test tooling lives here only) ────────
const testModules         = path.resolve(__dirname, "node_modules");
// Service node_modules contain the runtime deps (express, mongoose, jwt, bcrypt)
const authServiceModules  = path.resolve(__dirname, "../auth-service/node_modules");
const votingModules       = path.resolve(__dirname, "../voting-service-primary/node_modules");

// Prepend service node_modules so require() inside service source files resolves
// their own deps (express, mongoose, etc.) correctly.
Module.globalPaths.unshift(authServiceModules, votingModules);

// ── Test tooling comes from tests/node_modules ─────────────────────────────────
const { MongoMemoryServer } = require(path.join(testModules, "mongodb-memory-server"));
const supertest             = require(path.join(testModules, "supertest"));

// ── Runtime deps shared across services come from auth-service/node_modules ────
const mongoose = require(path.join(authServiceModules, "mongoose"));
const express  = require(path.join(authServiceModules, "express"));

// ── Set secrets before any service module loads them ──────────────────────────
process.env.JWT_SECRET   = "test_jwt_secret_for_integration_tests";
process.env.ADMIN_SECRET = "test_admin_secret";

// ── Share ONE mongoose instance across all services ───────────────────────────
// Each service's node_modules has its own mongoose copy. We override require.cache
// for every path that would resolve to "mongoose" so all models register on the
// same connection we open to the memory server below.
function injectSharedMongoose() {
  const fakeEntry = {
    id: "mongoose", filename: "mongoose", loaded: true, children: [], exports: mongoose, paths: [],
  };
  const searchDirs = [
    authServiceModules,
    votingModules,
    path.resolve(__dirname, "../result-service/node_modules"),
    path.resolve(__dirname, "../voting-service-backup/node_modules"),
  ];
  for (const dir of searchDirs) {
    const main = path.join(dir, "mongoose", "index.js");
    require.cache[main] = { ...fakeEntry, id: main, filename: main };
  }
}

// ── Pre-load Vote model once, alias result-service's path to it ───────────────
// Both voting-service-primary and result-service define a "Vote" model.
// With a shared mongoose instance both would call mongoose.model("Vote", schema)
// which throws OverwriteModelError on the second call. We load the canonical copy
// first and alias the other path to the same cached module.
function deduplicateModels() {
  const primaryVote = path.resolve(__dirname, "../voting-service-primary/models/Vote.js");
  const resultVote  = path.resolve(__dirname, "../result-service/models/Vote.js");
  require(primaryVote);  // registers "Vote" model
  require.cache[resultVote] = require.cache[primaryVote];  // no-op re-register
}

// ── Build real Express apps by requiring actual source files ───────────────────
function buildAuthApp() {
  const app = express();
  app.use(express.json());
  const authRoutes = require(path.resolve(__dirname, "../auth-service/routes/authRoutes.js"));
  app.use("/auth", authRoutes);
  return app;
}

function buildVotingApp() {
  const app = express();
  app.use(express.json());
  const voteRoutes = require(path.resolve(__dirname, "../voting-service-primary/routes/voteRoutes.js"));
  app.use("/votes", voteRoutes);
  return app;
}

function buildResultApp() {
  const app = express();
  app.use(express.json());
  const resultRoutes = require(path.resolve(__dirname, "../result-service/routes/resultRoutes.js"));
  app.use("/api", resultRoutes);
  return app;
}

// ── Logging helper ─────────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function assert(step, label, condition, detail) {
  if (condition) {
    console.log(`  ✅ ${label}${detail ? " — " + detail : ""}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}${detail ? " — " + detail : ""}`);
    failed++;
  }
}

// ── Main ───────────────────────────────────────────────────────────────────────
async function run() {
  // 1. Start in-process MongoDB
  console.log("\nStarting mongodb-memory-server...");
  const mongod = await MongoMemoryServer.create();
  const uri    = mongod.getUri();
  console.log(`MongoDB URI: ${uri}\n`);

  // 2. Connect the shared mongoose instance
  await mongoose.connect(uri);

  // 3. Inject shared mongoose into all service module resolution paths
  injectSharedMongoose();

  // 4. Register Vote model once; alias result-service's model path
  deduplicateModels();

  // 5. Build apps (route files require()d here for the first time)
  const authApp   = buildAuthApp();
  const votingApp = buildVotingApp();
  const resultApp = buildResultApp();

  let voterToken;
  let adminToken;

  // ── Step 1: Register a voter ─────────────────────────────────────────────────
  {
    console.log("\nStep 1 — Register voter");
    const res = await supertest(authApp)
      .post("/auth/register")
      .send({ name: "Alice Voter", username: "alice@example.com", password: "password123" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(1, "Register voter → 201", res.status === 201, JSON.stringify(res.body));
    assert(1, "Success message present", res.body.message === "Account created successfully.");
  }

  // ── Step 2: Register an admin (x-admin-secret header) ────────────────────────
  {
    console.log("\nStep 2 — Register admin");
    const res = await supertest(authApp)
      .post("/auth/register")
      .set("x-admin-secret", process.env.ADMIN_SECRET)
      .send({ name: "Bob Admin", username: "bob@example.com", password: "adminpass1" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(2, "Register admin → 201", res.status === 201, JSON.stringify(res.body));
  }

  // ── Step 3: Duplicate registration → 409 ─────────────────────────────────────
  {
    console.log("\nStep 3 — Duplicate register");
    const res = await supertest(authApp)
      .post("/auth/register")
      .send({ name: "Alice Again", username: "alice@example.com", password: "password123" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(3, "Duplicate register → 409", res.status === 409, JSON.stringify(res.body));
  }

  // ── Step 4: Login as voter → JWT ─────────────────────────────────────────────
  {
    console.log("\nStep 4 — Login as voter");
    const res = await supertest(authApp)
      .post("/auth/login")
      .send({ username: "alice@example.com", password: "password123" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(4, "Login voter → 200", res.status === 200);
    assert(4, "Response contains token", typeof res.body.token === "string");

    voterToken = res.body.token;
    const payload = JSON.parse(Buffer.from(voterToken.split(".")[1], "base64url").toString());
    console.log(`  JWT payload: ${JSON.stringify(payload)}`);
    assert(4, "JWT role=VOTER", payload.role === "VOTER", `role=${payload.role}`);
    assert(4, "JWT has exp (8h expiry)", Number.isInteger(payload.exp), `exp=${payload.exp}`);
  }

  // ── Step 5: Login as admin → JWT ─────────────────────────────────────────────
  {
    console.log("\nStep 5 — Login as admin");
    const res = await supertest(authApp)
      .post("/auth/login")
      .send({ username: "bob@example.com", password: "adminpass1" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(5, "Login admin → 200", res.status === 200);
    assert(5, "Response contains token", typeof res.body.token === "string");

    adminToken = res.body.token;
    const payload = JSON.parse(Buffer.from(adminToken.split(".")[1], "base64url").toString());
    console.log(`  JWT payload: ${JSON.stringify(payload)}`);
    assert(5, "JWT role=ADMIN", payload.role === "ADMIN", `role=${payload.role}`);
  }

  // ── Step 6: Wrong password → 401 ─────────────────────────────────────────────
  {
    console.log("\nStep 6 — Wrong password");
    const res = await supertest(authApp)
      .post("/auth/login")
      .send({ username: "alice@example.com", password: "wrongpassword" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(6, "Wrong password → 401", res.status === 401, JSON.stringify(res.body));
    assert(6, "JSON error message returned", typeof res.body.message === "string", res.body.message);
  }

  // ── Step 7: Cast vote ─────────────────────────────────────────────────────────
  {
    console.log("\nStep 7 — Cast vote");
    const res = await supertest(votingApp)
      .post("/votes/vote")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ candidate: "CandidateA" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.text || res.body)}`);
    assert(7, "Cast vote → 200", res.status === 200, res.text);
  }

  // ── Step 8: Double-vote → 409 ────────────────────────────────────────────────
  {
    console.log("\nStep 8 — Double-vote");
    const res = await supertest(votingApp)
      .post("/votes/vote")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ candidate: "CandidateB" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.text || res.body)}`);
    assert(8, "Double-vote → 409", res.status === 409, res.text);
  }

  // ── Step 9: Admin cannot vote → 403 ──────────────────────────────────────────
  {
    console.log("\nStep 9 — Admin cannot vote");
    const res = await supertest(votingApp)
      .post("/votes/vote")
      .set("authorization", `Bearer ${adminToken}`)
      .send({ candidate: "CandidateA" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.text || res.body)}`);
    assert(9, "Admin cannot vote → 403", res.status === 403, res.text);
  }

  // ── Step 10: No token → 403 ──────────────────────────────────────────────────
  {
    console.log("\nStep 10 — No token");
    const res = await supertest(votingApp)
      .post("/votes/vote")
      .send({ candidate: "CandidateA" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(10, "No token → 403", res.status === 403, JSON.stringify(res.body));
    assert(10, "JSON error message returned", typeof res.body.message === "string", res.body.message);
  }

  // ── Step 11: Tampered token → 401 ────────────────────────────────────────────
  {
    console.log("\nStep 11 — Tampered token");
    const res = await supertest(votingApp)
      .post("/votes/vote")
      .set("authorization", "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiVk9URVIifQ.badinvalidsig")
      .send({ candidate: "CandidateA" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(11, "Tampered token → 401", res.status === 401, JSON.stringify(res.body));
    assert(11, "JSON error message returned", typeof res.body.message === "string", res.body.message);
  }

  // ── Step 12: Token signed with wrong secret → 401 ────────────────────────────
  {
    console.log("\nStep 12 — Token with wrong secret");
    const jwt       = require(path.join(authServiceModules, "jsonwebtoken"));
    const fakeToken = jwt.sign({ id: "fake", role: "VOTER" }, "wrong_secret");
    const res = await supertest(votingApp)
      .post("/votes/vote")
      .set("authorization", `Bearer ${fakeToken}`)
      .send({ candidate: "CandidateA" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(12, "Wrong-secret token → 401", res.status === 401, JSON.stringify(res.body));
  }

  // ── Step 13: Fetch results ────────────────────────────────────────────────────
  {
    console.log("\nStep 13 — Fetch results");
    const res = await supertest(resultApp).get("/api/results");
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(13, "Results → 200", res.status === 200);
    const isArr = Array.isArray(res.body);
    assert(13, "Body is array", isArr);
    if (isArr) {
      const candA = res.body.find(x => x._id === "CandidateA");
      assert(13, "CandidateA has 1 vote", candA && candA.votes === 1, JSON.stringify(candA));
    }
  }

  // ── Step 14: Missing body fields → 400 ───────────────────────────────────────
  {
    console.log("\nStep 14 — Missing body fields");
    const res = await supertest(authApp)
      .post("/auth/register")
      .send({ name: "No Password User" }); // no username, no password
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(14, "Missing fields → 400", res.status === 400, JSON.stringify(res.body));
  }

  // ── Teardown ──────────────────────────────────────────────────────────────────
  await mongoose.disconnect();
  await mongod.stop();

  // ── Report ────────────────────────────────────────────────────────────────────
  console.log("\n══════════════════════════════════════════════════════");
  console.log(`  Results: ${passed} passed, ${failed} failed`);
  if (failed === 0) {
    console.log("  All assertions passed against REAL source files. ✅");
  } else {
    console.log("  ❌ Some assertions failed — see above.");
  }
  console.log("══════════════════════════════════════════════════════\n");

  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error("\n❌ Uncaught error:", err);
  process.exit(1);
});
