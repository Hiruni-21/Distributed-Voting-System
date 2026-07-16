const mongoose = require("mongoose");
const Vote = require("../models/Vote");
const Election = require("../models/Election");
const Candidate = require("../models/Candidate");

exports.castVote = async (req, res, next) => {
  try {
    const { electionId, candidateId } = req.body;

    if (!electionId || !candidateId) {
      return res.status(400).json({ message: "electionId and candidateId are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(electionId) || !mongoose.Types.ObjectId.isValid(candidateId)) {
      const error = new Error("Invalid electionId or candidateId format.");
      error.status = 400;
      return next(error);
    }

    const election = await Election.findById(electionId);
    if (!election) {
      return res.status(404).json({ message: "Election not found." });
    }

    if (election.status !== "OPEN") {
      return res.status(400).json({
        message: `Voting is only allowed for OPEN elections (current: ${election.status}).`,
      });
    }

    const candidate = await Candidate.findById(candidateId);
    if (!candidate) {
      return res.status(404).json({ message: "Candidate not found." });
    }

    if (candidate.electionId.toString() !== electionId) {
      return res.status(400).json({ message: "Candidate does not belong to the specified election." });
    }

    const vote = new Vote({
      voterId: req.user.id,
      candidateId,
      electionId,
    });

    await vote.save();
    res.status(200).send("Vote cast successfully");
  } catch (err) {
    if (err.code === 11000) {
      res.status(409).send("You have already voted");
    } else {
      next(err);
    }
  }
};
