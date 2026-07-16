import axios from "axios";

export const login = (data) => axios.post("/auth/login", data);

export const vote = (data, token) =>
  axios.post("/votes/vote", data, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const getResults = () => axios.get("/api/results");
