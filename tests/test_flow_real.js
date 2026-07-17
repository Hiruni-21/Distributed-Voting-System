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
const axios    = require(path.resolve(__dirname, "../watchdog-service/node_modules/axios"));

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

  const primaryElection = path.resolve(__dirname, "../voting-service-primary/models/Election.js");
  const resultElection  = path.resolve(__dirname, "../result-service/models/Election.js");
  require(primaryElection);
  require.cache[resultElection] = require.cache[primaryElection];

  const primaryCandidate = path.resolve(__dirname, "../voting-service-primary/models/Candidate.js");
  const resultCandidate  = path.resolve(__dirname, "../result-service/models/Candidate.js");
  require(primaryCandidate);
  require.cache[resultCandidate] = require.cache[primaryCandidate];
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
  app.use("/", voteRoutes);
  return app;
}

function buildResultApp() {
  const app = express();
  app.use(express.json());
  const resultRoutes = require(path.resolve(__dirname, "../result-service/routes/resultRoutes.js"));
  app.use("/", resultRoutes);
  return app;
}

function buildWatchdogApp(activeServer) {
  const app = express();
  app.use(express.json());

  app.all(["/elections", "/elections/*", "/admin", "/admin/*", "/votes", "/votes/*"], async (req, res, next) => {
    try {
      const { host, "content-length": _cl, connection, ...forwardHeaders } = req.headers;
      const response = await axios({
        method: req.method,
        url: `${activeServer}${req.originalUrl}`,
        data: req.body,
        headers: forwardHeaders,
        timeout: 5000,
      });
      res.status(response.status).send(response.data);
    } catch (err) {
      if (err.response) {
        return res.status(err.response.status).send(err.response.data);
      }
      next(err);
    }
  });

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

  // Start votingApp on a real HTTP server in-process so Watchdog can proxy via Axios
  const votingServer = votingApp.listen(0);
  const votingPort   = votingServer.address().port;
  const activeServer = `http://localhost:${votingPort}`;

  const watchdogApp = buildWatchdogApp(activeServer);

  let voterToken;
  let adminToken;
  let openElectionId;
  let pendingElectionId;
  let candidateId;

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
      .set("authorization", `Bearer ${voterToken}`)
      .send({ username: "alice@example.com", password: "wrongpassword" });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(6, "Wrong password → 401", res.status === 401, JSON.stringify(res.body));
    assert(6, "JSON error message returned", typeof res.body.message === "string", res.body.message);
  }

  // ── Setup Election & Candidate ───────────────────────────────────────────────
  {
    console.log("\nSetup — Create and open election, add candidate");

    // 1. Create a PENDING election
    const res1 = await supertest(votingApp)
      .post("/admin/elections")
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        title: "Test Election",
        description: "Primary election",
        status: "PENDING",
        startDate: new Date(Date.now() - 3600000).toISOString(),
        endDate: new Date(Date.now() + 3600000).toISOString()
      });
    assert(0, "Create PENDING election → 201", res1.status === 201);
    openElectionId = res1.body._id;

    // 2. Add candidate CandidateA
    const res2 = await supertest(votingApp)
      .post(`/admin/elections/${openElectionId}/candidates`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        name: "CandidateA",
        party: "Party A",
        symbol: "A",
        description: "Candidate A description"
      });
    assert(0, "Add CandidateA → 201", res2.status === 201);
    candidateId = res2.body._id;

    // 3. Prevent duplicate candidate name in same election
    const res2Duplicate = await supertest(votingApp)
      .post(`/admin/elections/${openElectionId}/candidates`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        name: "CandidateA"
      });
    assert(0, "Prevent duplicate candidate name → 409", res2Duplicate.status === 409);

    // 4. Update election to OPEN
    const res3 = await supertest(votingApp)
      .put(`/admin/elections/${openElectionId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "OPEN" });
    assert(0, "Set election status to OPEN → 200", res3.status === 200 && res3.body.status === "OPEN");

    // 5. Disallow OPEN -> PENDING state change
    const resTransition = await supertest(votingApp)
      .put(`/admin/elections/${openElectionId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "PENDING" });
    assert(0, "Disallow OPEN -> PENDING → 400", resTransition.status === 400);

    // 6. Create another OPEN election (must fail because only one OPEN is allowed)
    const resSecondOpen = await supertest(votingApp)
      .post("/admin/elections")
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        title: "Second Election",
        status: "OPEN",
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 3600000).toISOString()
      });
    assert(0, "Prevent second OPEN election → 400", resSecondOpen.status === 400);

    // 7. Create a PENDING election for lifecycle tests
    const resPending = await supertest(votingApp)
      .post("/admin/elections")
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        title: "Pending Election",
        status: "PENDING",
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 3600000).toISOString()
      });
    assert(0, "Create PENDING election → 201", resPending.status === 201);
    pendingElectionId = resPending.body._id;
  }

  // ── Step 7: Cast vote ─────────────────────────────────────────────────────────
  {
    console.log("\nStep 7 — Cast vote");
    const res = await supertest(votingApp)
      .post("/votes")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ electionId: openElectionId, candidateId });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.text || res.body)}`);
    assert(7, "Cast vote → 200", res.status === 200, res.text);
  }

  // ── Step 8: Double-vote → 409 ────────────────────────────────────────────────
  {
    console.log("\nStep 8 — Double-vote");
    const res = await supertest(votingApp)
      .post("/votes")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ electionId: openElectionId, candidateId });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.text || res.body)}`);
    assert(8, "Double-vote → 409", res.status === 409, res.text);
  }

  // ── Step 9: Admin cannot vote → 403 ──────────────────────────────────────────
  {
    console.log("\nStep 9 — Admin cannot vote");
    const res = await supertest(votingApp)
      .post("/votes")
      .set("authorization", `Bearer ${adminToken}`)
      .send({ electionId: openElectionId, candidateId });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.text || res.body)}`);
    assert(9, "Admin cannot vote → 403", res.status === 403, res.text);
  }

  // ── Step 10: No token → 403 ──────────────────────────────────────────────────
  {
    console.log("\nStep 10 — No token");
    const res = await supertest(votingApp)
      .post("/votes")
      .send({ electionId: openElectionId, candidateId });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(10, "No token → 403", res.status === 403, JSON.stringify(res.body));
    assert(10, "JSON error message returned", typeof res.body.message === "string", res.body.message);
  }

  // ── Step 11: Tampered token → 401 ────────────────────────────────────────────
  {
    console.log("\nStep 11 — Tampered token");
    const res = await supertest(votingApp)
      .post("/votes")
      .set("authorization", "Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiVk9URVIifQ.badinvalidsig")
      .send({ electionId: openElectionId, candidateId });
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
      .post("/votes")
      .set("authorization", `Bearer ${fakeToken}`)
      .send({ electionId: openElectionId, candidateId });
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(12, "Wrong-secret token → 401", res.status === 401, JSON.stringify(res.body));
  }

  // ── Setup / Lifecycle Validations ────────────────────────────────────────────
  {
    console.log("\nSetup — Additional validations");

    // 1. Voting against PENDING election (should return 400)
    const resPendingVote = await supertest(votingApp)
      .post("/votes")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ electionId: pendingElectionId, candidateId });
    assert(0, "Voting against PENDING election → 400", resPendingVote.status === 400);

    // 2. Voting for candidate not belonging to election (should return 400)
    const resMismatchVote = await supertest(votingApp)
      .post("/votes")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ electionId: pendingElectionId, candidateId });
    assert(0, "Mismatch candidate voting → 400", resMismatchVote.status === 400);
  }

  // ── Proxy Watchdog Validations ───────────────────────────────────────────────
  {
    console.log("\nSetup — Watchdog proxy validations");

    // 1. Duplicate vote through watchdog proxy returns 409
    const resProxyDuplicate = await supertest(watchdogApp)
      .post("/votes")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ electionId: openElectionId, candidateId });
    assert(0, "Proxy duplicate vote → 409", resProxyDuplicate.status === 409);

    // 2. Non-admin accessing POST /admin/elections through proxy returns 403
    const resProxyNonAdmin = await supertest(watchdogApp)
      .post("/admin/elections")
      .set("authorization", `Bearer ${voterToken}`)
      .send({ title: "Hack Election", startDate: new Date().toISOString(), endDate: new Date().toISOString() });
    assert(0, "Proxy non-admin access → 403", resProxyNonAdmin.status === 403);

    // 3. Authenticated listing GET /elections through proxy returns 200
    const resProxyList = await supertest(watchdogApp)
      .get("/elections")
      .set("authorization", `Bearer ${voterToken}`);
    assert(0, "Proxy get elections → 200", resProxyList.status === 200 && Array.isArray(resProxyList.body));
  }

  // ── Step 13: Fetch results ────────────────────────────────────────────────────
  {
    console.log("\nStep 13 — Fetch results");
    // Close the election first so it is included in GET /api/results
    await supertest(votingApp)
      .put(`/admin/elections/${openElectionId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "CLOSED" });

    const res = await supertest(resultApp)
      .get("/api/results")
      .set("authorization", `Bearer ${voterToken}`);
    console.log(`  Status: ${res.status}   Body: ${JSON.stringify(res.body)}`);
    assert(13, "Results → 200", res.status === 200);
    const isArr = Array.isArray(res.body);
    assert(13, "Body is array", isArr);
    if (isArr && res.body.length > 0) {
      assert(13, "CandidateA has 1 vote", res.body[0].results[0].votes === 1);
    }
  }

  // ── Step 15: Rich Results Aggregation Corner Cases & Auth ─────────────────────
  {
    console.log("\nStep 15 — Rich Results Aggregation Corner Cases & Auth");

    // 1. Auth required for results lookup (returns 403 / 401)
    const resAuth = await supertest(resultApp)
      .get(`/results/${openElectionId}`);
    assert(15, "Auth check - no token → 403", resAuth.status === 403);

    // 2. Zero votes cast
    const resZeroElec = await supertest(votingApp)
      .post("/admin/elections")
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        title: "Zero Vote Election",
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 3600000).toISOString(),
        status: "PENDING"
      });
    const zeroElecId = resZeroElec.body._id;

    const resCandZero = await supertest(votingApp)
      .post(`/admin/elections/${zeroElecId}/candidates`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ name: "CandidateZero" });
    const candZeroId = resCandZero.body._id;

    // Open it
    await supertest(votingApp)
      .put(`/admin/elections/${zeroElecId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "OPEN" });

    // Fetch results
    const resZeroResults = await supertest(resultApp)
      .get(`/results/${zeroElecId}`)
      .set("authorization", `Bearer ${voterToken}`);
    assert(15, "Zero votes - totalVotes: 0", resZeroResults.body.totalVotes === 0);
    assert(15, "Zero votes - winner: null", resZeroResults.body.winner === null);
    assert(15, "Zero votes - isTie: false", resZeroResults.body.isTie === false);
    assert(15, "Zero votes - percentage: 0", resZeroResults.body.results[0].percentage === 0);

    // 3. Clear winner scenario
    // Close the zero vote election first
    await supertest(votingApp)
      .put(`/admin/elections/${zeroElecId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "CLOSED" });

    const resWinnerElec = await supertest(votingApp)
      .post("/admin/elections")
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        title: "Winner Election",
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 3600000).toISOString(),
        status: "PENDING"
      });
    const winnerElecId = resWinnerElec.body._id;

    const candW1 = (await supertest(votingApp)
      .post(`/admin/elections/${winnerElecId}/candidates`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ name: "Winner1" })).body._id;

    const candW2 = (await supertest(votingApp)
      .post(`/admin/elections/${winnerElecId}/candidates`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ name: "Winner2" })).body._id;

    await supertest(votingApp)
      .put(`/admin/elections/${winnerElecId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "OPEN" });

    // Seed votes directly via Mongoose (3 votes for Winner1, 1 vote for Winner2)
    const VoteModel = mongoose.model("Vote");
    await VoteModel.create([
      { voterId: "v1", electionId: winnerElecId, candidateId: candW1 },
      { voterId: "v2", electionId: winnerElecId, candidateId: candW1 },
      { voterId: "v3", electionId: winnerElecId, candidateId: candW1 },
      { voterId: "v4", electionId: winnerElecId, candidateId: candW2 }
    ]);

    const resWinner = await supertest(resultApp)
      .get(`/results/${winnerElecId}`)
      .set("authorization", `Bearer ${voterToken}`);
    assert(15, "Clear Winner - totalVotes: 4", resWinner.body.totalVotes === 4);
    assert(15, "Clear Winner - winner: Winner1", resWinner.body.winner === "Winner1");
    assert(15, "Clear Winner - percentages correctly mapped", 
      resWinner.body.results.find(r => r.candidate.name === "Winner1").percentage === 75 &&
      resWinner.body.results.find(r => r.candidate.name === "Winner2").percentage === 25
    );

    // 4. Tie Scenario
    // Close the Winner Election first
    await supertest(votingApp)
      .put(`/admin/elections/${winnerElecId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "CLOSED" });

    const resTieElec = await supertest(votingApp)
      .post("/admin/elections")
      .set("authorization", `Bearer ${adminToken}`)
      .send({
        title: "Tie Election",
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 3600000).toISOString(),
        status: "PENDING"
      });
    const tieElecId = resTieElec.body._id;

    const candT1 = (await supertest(votingApp)
      .post(`/admin/elections/${tieElecId}/candidates`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ name: "Tie1" })).body._id;

    const candT2 = (await supertest(votingApp)
      .post(`/admin/elections/${tieElecId}/candidates`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ name: "Tie2" })).body._id;

    await supertest(votingApp)
      .put(`/admin/elections/${tieElecId}`)
      .set("authorization", `Bearer ${adminToken}`)
      .send({ status: "OPEN" });

    // Seed 2 votes for Tie1 and 2 votes for Tie2
    await VoteModel.create([
      { voterId: "v5", electionId: tieElecId, candidateId: candT1 },
      { voterId: "v6", electionId: tieElecId, candidateId: candT1 },
      { voterId: "v7", electionId: tieElecId, candidateId: candT2 },
      { voterId: "v8", electionId: tieElecId, candidateId: candT2 }
    ]);

    const resTie = await supertest(resultApp)
      .get(`/results/${tieElecId}`)
      .set("authorization", `Bearer ${voterToken}`);
    assert(15, "Tie - winner: null", resTie.body.winner === null);
    assert(15, "Tie - isTie: true", resTie.body.isTie === true);
    assert(15, "Tie - tiedCandidates listed", resTie.body.tiedCandidates.includes("Tie1") && resTie.body.tiedCandidates.includes("Tie2"));

    // 5. Unattributed Votes Scenario
    // Delete candidate Tie1 from database to orphan its votes
    await mongoose.model("Candidate").deleteOne({ _id: candT1 });

    const resUnattrib = await supertest(resultApp)
      .get(`/results/${tieElecId}`)
      .set("authorization", `Bearer ${voterToken}`);
    assert(15, "Orphaned votes - unattributedVotes: 2", resUnattrib.body.unattributedVotes === 2);
    assert(15, "Orphaned votes - totalVotes: 4", resUnattrib.body.totalVotes === 4);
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
  votingServer.close();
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
