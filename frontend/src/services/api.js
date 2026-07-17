import axios from "axios";

// --- Authentication API ---
export const login = (data) => axios.post("/auth/login", data);

// --- Legacy Voting API (Deprecated) ---
// DEPRECATED: remove once frontend Vote.jsx is migrated to castVote()
export const vote = (data, token) =>
  axios.post("/votes/vote", data, {
    headers: { Authorization: `Bearer ${token}` },
  });

// --- New Voting & Election API ---
export const getElections = (token) =>
  axios.get("/elections", {
    headers: { Authorization: `Bearer ${token}` },
  });

export const getElectionById = (id, token) =>
  axios.get(`/elections/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const getCandidates = (electionId, token) =>
  axios.get(`/elections/${electionId}/candidates`, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const createElection = (data, token) =>
  axios.post("/admin/elections", data, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const updateElection = (id, data, token) =>
  axios.put(`/admin/elections/${id}`, data, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const deleteElection = (id, token) =>
  axios.delete(`/admin/elections/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const createCandidate = (electionId, data, token) =>
  axios.post(`/admin/elections/${electionId}/candidates`, data, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const updateCandidate = (id, data, token) =>
  axios.put(`/admin/candidates/${id}`, data, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const deleteCandidate = (id, token) =>
  axios.delete(`/admin/candidates/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const castVote = (electionId, candidateId, token) =>
  axios.post(
    "/votes",
    { electionId, candidateId },
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

// --- Results API ---
export const getResults = (electionId, token) =>
  axios.get(`/results/${electionId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const getAllClosedResults = (token) =>
  axios.get("/api/results", {
    headers: { Authorization: `Bearer ${token}` },
  });
