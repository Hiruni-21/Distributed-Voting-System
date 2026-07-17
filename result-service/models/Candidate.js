const mongoose = require("mongoose");

const candidateSchema = new mongoose.Schema({
  electionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Election",
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 100,
  },
  party: {
    type: String,
    trim: true,
    maxlength: 100,
  },
  symbol: {
    type: String,
    trim: true,
    maxlength: 100,
  },
  photo: {
    type: String,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000,
  },
}, {
  timestamps: true,
});

// Enforce unique candidate names per election
candidateSchema.index({ electionId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Candidate", candidateSchema);
