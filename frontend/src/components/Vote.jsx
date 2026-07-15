import { useState, useMemo } from "react";
import { vote } from "../services/api";
import { validateTextField } from "../utils/validation";

export default function Vote({ token }) {
  const [candidate, setCandidate] = useState("");
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Derive error from current candidate value
  const error = useMemo(
    () => validateTextField(candidate, "Candidate name"),
    [candidate]
  );

  const isFormValid = !error;

  const handleVote = async () => {
    setTouched(true);
    if (!isFormValid) return;

    setServerError("");
    setSuccessMessage("");
    try {
      const res = await vote({ candidate }, token);
      setSuccessMessage(
        typeof res.data === "string" ? res.data : "Vote cast successfully!"
      );
      setCandidate("");
      setTouched(false);
    } catch (err) {
      setServerError(err.response?.data || "Vote failed. Please try again.");
    }
  };

  return (
    <div>
      <h2>Cast Your Vote</h2>

      {/* Candidate field */}
      <div>
        <input
          id="vote-candidate"
          placeholder="Candidate Name"
          value={candidate}
          onChange={(e) => setCandidate(e.target.value)}
          onBlur={() => setTouched(true)}
          aria-describedby="candidate-error"
          aria-invalid={touched && !!error}
        />
        {touched && error && (
          <span id="candidate-error" role="alert" style={styles.error}>
            {error}
          </span>
        )}
      </div>

      {/* Server-side error */}
      {serverError && (
        <p role="alert" style={styles.serverError}>
          {serverError}
        </p>
      )}

      {/* Success message */}
      {successMessage && (
        <p role="status" style={styles.success}>
          {successMessage}
        </p>
      )}

      <button
        id="vote-submit"
        onClick={handleVote}
        disabled={!isFormValid}
        aria-disabled={!isFormValid}
      >
        Vote
      </button>
    </div>
  );
}

const styles = {
  error: {
    display: "block",
    color: "#d32f2f",
    fontSize: "0.8rem",
    marginTop: "4px",
  },
  serverError: {
    color: "#d32f2f",
    fontSize: "0.85rem",
    marginBottom: "8px",
  },
  success: {
    color: "#2e7d32",
    fontSize: "0.85rem",
    marginBottom: "8px",
  },
};
