const express = require("express");
const Vote = require("../models/Vote");

const router = express.Router();

// Get final results
router.get("/results", async (req, res, next) => {
  try {
    const results = await Vote.aggregate([
      { $group: { _id: "$candidate", votes: { $sum: 1 } } }
    ]);

    res.json(results);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
