const express = require("express");
const mongoose = require("mongoose");
const auth = require("../middleware/authMiddleware");
const Election = require("../models/Election");
const Candidate = require("../models/Candidate");
const Vote = require("../models/Vote");

const router = express.Router();

// Helper to compute aggregate results for a single election
async function computeElectionResults(election) {
  const electionId = election._id;

  // 1. Fetch all candidates for the election
  const candidates = await Candidate.find({ electionId });

  // 2. Count votes grouped by candidate
  const voteCounts = await Vote.aggregate([
    { $match: { electionId } },
    { $group: { _id: "$candidateId", count: { $sum: 1 } } }
  ]);

  const voteMap = {};
  let totalVotes = 0;
  voteCounts.forEach((vc) => {
    if (vc._id) {
      voteMap[vc._id.toString()] = vc.count;
      totalVotes += vc.count;
    }
  });

  // Calculate unattributed votes (votes cast for candidates that no longer exist in db)
  const candidateIdsSet = new Set(candidates.map(c => c._id.toString()));
  let unattributedVotes = 0;
  voteCounts.forEach((vc) => {
    if (vc._id) {
      const cidStr = vc._id.toString();
      if (!candidateIdsSet.has(cidStr)) {
        unattributedVotes += vc.count;
      }
    }
  });

  // 3. Build candidate breakdown list
  const results = candidates.map((cand) => {
    const votes = voteMap[cand._id.toString()] || 0;
    const percentage = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
    return {
      candidate: {
        id: cand._id,
        name: cand.name,
        party: cand.party,
        symbol: cand.symbol,
        photo: cand.photo,
        description: cand.description,
      },
      votes,
      percentage: Number(percentage.toFixed(2)),
    };
  });

  // 4. Calculate winner / tie details
  let winner = null;
  let isTie = false;
  let tiedCandidates = [];

  if (totalVotes > 0) {
    // Sort breakdown candidates in descending order of votes
    const sorted = [...results].sort((a, b) => b.votes - a.votes);
    const maxVotes = sorted[0]?.votes || 0;

    // Filter candidates matching the max vote count
    const topCandidates = sorted.filter((c) => c.votes === maxVotes);

    if (topCandidates.length > 1) {
      isTie = true;
      tiedCandidates = topCandidates.map((tc) => tc.candidate.name);
    } else if (topCandidates.length === 1) {
      winner = topCandidates[0].candidate.name;
    }
  }

  return {
    election: {
      id: election._id,
      title: election.title,
      description: election.description,
      status: election.status,
      startDate: election.startDate,
      endDate: election.endDate,
    },
    totalVotes,
    unattributedVotes,
    winner,
    isTie,
    tiedCandidates,
    results,
  };
}

// GET /results/:electionId — Get rich aggregate results for a single election
router.get("/results/:electionId", auth, async (req, res, next) => {
  try {
    const { electionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(electionId)) {
      const error = new Error("Invalid election ID format.");
      error.status = 400;
      return next(error);
    }

    const election = await Election.findById(electionId);
    if (!election) {
      return res.status(404).json({ message: "Election not found." });
    }

    const report = await computeElectionResults(election);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

// GET /api/results — Get aggregate results for all CLOSED elections (legacy/compatibility)
router.get("/api/results", auth, async (req, res, next) => {
  try {
    const closedElections = await Election.find({ status: "CLOSED" });
    if (!closedElections || closedElections.length === 0) {
      return res.json([]);
    }

    const reports = [];
    for (const election of closedElections) {
      const report = await computeElectionResults(election);
      reports.push(report);
    }

    res.json(reports);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
