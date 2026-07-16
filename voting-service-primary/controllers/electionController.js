const mongoose = require("mongoose");
const Election = require("../models/Election");
const Candidate = require("../models/Candidate");

exports.getElections = async (req, res, next) => {
  try {
    const { status } = req.query;

    const filter = {};
    if (status) {
      filter.status = status;
    } else {
      // Default to returning only OPEN and CLOSED elections
      filter.status = { $in: ["OPEN", "CLOSED"] };
    }

    const elections = await Election.find(filter);
    res.json(elections);
  } catch (err) {
    next(err);
  }
};

exports.getElectionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid election ID format.");
      error.status = 400;
      return next(error);
    }

    const election = await Election.findById(id);
    if (!election) {
      return res.status(404).json({ message: "Election not found." });
    }

    res.json(election);
  } catch (err) {
    next(err);
  }
};

exports.getCandidates = async (req, res, next) => {
  try {
    const { id } = req.params; // electionId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid election ID format.");
      error.status = 400;
      return next(error);
    }

    const election = await Election.findById(id);
    if (!election) {
      return res.status(404).json({ message: "Election not found." });
    }

    const candidates = await Candidate.find({ electionId: id });
    res.json(candidates);
  } catch (err) {
    next(err);
  }
};
