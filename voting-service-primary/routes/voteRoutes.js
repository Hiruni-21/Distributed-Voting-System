const express = require("express");
const auth = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminOnly");
const voterOnly = require("../middleware/voterOnly");

const adminController = require("../controllers/adminController");
const electionController = require("../controllers/electionController");
const voteController = require("../controllers/voteController");

const router = express.Router();

// --- Admin Elections & Candidates Route Definitions ---
router.post("/admin/elections", auth, adminOnly, adminController.createElection);
router.put("/admin/elections/:id", auth, adminOnly, adminController.updateElection);
router.delete("/admin/elections/:id", auth, adminOnly, adminController.deleteElection);

router.post("/admin/elections/:id/candidates", auth, adminOnly, adminController.createCandidate);
router.put("/admin/candidates/:id", auth, adminOnly, adminController.updateCandidate);
router.delete("/admin/candidates/:id", auth, adminOnly, adminController.deleteCandidate);

// --- Authenticated Election & Candidate Read Route Definitions ---
router.get("/elections", auth, electionController.getElections);
router.get("/elections/:id", auth, electionController.getElectionById);
router.get("/elections/:id/candidates", auth, electionController.getCandidates);

// --- Voting Route Definitions ---
router.post("/votes", auth, voterOnly, voteController.castVote);

// DEPRECATED: remove once frontend Vote.jsx is migrated to POST /votes with { electionId, candidateId }
router.post("/votes/vote", auth, voterOnly, voteController.castVote);

module.exports = router;
