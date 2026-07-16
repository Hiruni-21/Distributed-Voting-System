const Election = require("../models/Election");
const Candidate = require("../models/Candidate");

exports.createElection = async (req, res, next) => {
  try {
    const { title, description, status, startDate, endDate } = req.body;

    if (!title || !startDate || !endDate) {
      return res.status(400).json({ message: "Title, startDate, and endDate are required." });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
      return res.status(400).json({ message: "Invalid dates. startDate must be before endDate." });
    }

    if (status === "OPEN") {
      const activeElection = await Election.findOne({ status: "OPEN" });
      if (activeElection) {
        return res.status(400).json({ message: "Only one election can be OPEN at a time." });
      }
    }

    const election = new Election({
      title,
      description,
      status: status || "PENDING",
      startDate: start,
      endDate: end,
      createdBy: req.user.id,
    });

    await election.save();
    res.status(201).json(election);
  } catch (err) {
    next(err);
  }
};

exports.updateElection = async (req, res, next) => {
  try {
    const election = await Election.findById(req.params.id);
    if (!election) {
      return res.status(404).json({ message: "Election not found." });
    }

    if (election.status === "CLOSED") {
      return res.status(400).json({ message: "A CLOSED election cannot be modified or reopened." });
    }

    const { title, description, status, startDate, endDate } = req.body;

    if (status && status !== election.status) {
      // Validate allowed transitions: PENDING -> OPEN, OPEN -> CLOSED
      const isValidTransition =
        (election.status === "PENDING" && status === "OPEN") ||
        (election.status === "OPEN" && status === "CLOSED");

      if (!isValidTransition) {
        return res.status(400).json({
          message: `Invalid state transition from ${election.status} to ${status}.`,
        });
      }

      if (status === "OPEN") {
        const activeElection = await Election.findOne({ status: "OPEN" });
        if (activeElection) {
          return res.status(400).json({ message: "Only one election can be OPEN at a time." });
        }
      }
      election.status = status;
    }

    if (title !== undefined) election.title = title;
    if (description !== undefined) election.description = description;

    if (startDate !== undefined || endDate !== undefined) {
      const start = startDate ? new Date(startDate) : election.startDate;
      const end = endDate ? new Date(endDate) : election.endDate;
      if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
        return res.status(400).json({ message: "Invalid dates. startDate must be before endDate." });
      }
      election.startDate = start;
      election.endDate = end;
    }

    await election.save();
    res.json(election);
  } catch (err) {
    next(err);
  }
};

exports.deleteElection = async (req, res, next) => {
  try {
    const election = await Election.findById(req.params.id);
    if (!election) {
      return res.status(404).json({ message: "Election not found." });
    }

    if (election.status !== "PENDING") {
      return res.status(400).json({ message: `Only PENDING elections can be deleted (current: ${election.status}).` });
    }

    await election.deleteOne();
    res.json({ message: "Election deleted successfully." });
  } catch (err) {
    next(err);
  }
};

exports.createCandidate = async (req, res, next) => {
  try {
    const election = await Election.findById(req.params.id);
    if (!election) {
      return res.status(404).json({ message: "Election not found." });
    }

    if (election.status !== "PENDING") {
      return res.status(400).json({ message: "Candidates can only be added to PENDING elections." });
    }

    const { name, party, symbol, photo, description } = req.body;
    if (!name) {
      return res.status(400).json({ message: "Candidate name is required." });
    }

    const candidate = new Candidate({
      electionId: election._id,
      name,
      party,
      symbol,
      photo,
      description,
    });

    await candidate.save();
    res.status(201).json(candidate);
  } catch (err) {
    if (err.code === 11000) {
      res.status(409).json({ message: "A candidate with this name already exists in this election." });
    } else {
      next(err);
    }
  }
};

exports.updateCandidate = async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ message: "Candidate not found." });
    }

    const election = await Election.findById(candidate.electionId);
    if (!election) {
      return res.status(404).json({ message: "Associated election not found." });
    }

    if (election.status !== "PENDING") {
      return res.status(400).json({ message: "Candidates can only be modified in PENDING elections." });
    }

    const { name, party, symbol, photo, description } = req.body;

    if (name !== undefined) candidate.name = name;
    if (party !== undefined) candidate.party = party;
    if (symbol !== undefined) candidate.symbol = symbol;
    if (photo !== undefined) candidate.photo = photo;
    if (description !== undefined) candidate.description = description;

    await candidate.save();
    res.json(candidate);
  } catch (err) {
    if (err.code === 11000) {
      res.status(409).json({ message: "A candidate with this name already exists in this election." });
    } else {
      next(err);
    }
  }
};

exports.deleteCandidate = async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ message: "Candidate not found." });
    }

    const election = await Election.findById(candidate.electionId);
    if (!election) {
      return res.status(404).json({ message: "Associated election not found." });
    }

    if (election.status !== "PENDING") {
      return res.status(400).json({ message: "Candidates can only be deleted in PENDING elections." });
    }

    await candidate.deleteOne();
    res.json({ message: "Candidate deleted successfully." });
  } catch (err) {
    next(err);
  }
};
