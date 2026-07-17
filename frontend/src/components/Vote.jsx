import { useState, useEffect } from "react";
import { getElections, getCandidates, castVote } from "../services/api";

export default function Vote({ token }) {
  const [election, setElection] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [hasVoted, setHasVoted] = useState(false);

  useEffect(() => {
    const fetchElectionAndCandidates = async () => {
      setLoading(true);
      setError("");
      try {
        // 1. Fetch elections and find the OPEN one
        const electionsRes = await getElections(token);
        const openElections = electionsRes.data.filter(e => e.status === "OPEN");

        if (openElections.length === 0) {
          setElection(null);
          setLoading(false);
          return;
        }

        if (openElections.length > 1) {
          console.warn("Multiple open elections found. Using the first one.");
        }

        const activeElection = openElections[0];
        setElection(activeElection);

        // 2. Fetch candidates for this election
        const candidatesRes = await getCandidates(activeElection._id, token);
        setCandidates(candidatesRes.data);
      } catch (err) {
        setError("Failed to load election information.");
      } finally {
        setLoading(false);
      }
    };

    fetchElectionAndCandidates();
  }, [token]);

  const handleSelectCandidate = (candidate) => {
    if (hasVoted) return;
    setSelectedCandidate(candidate);
    setShowConfirm(true);
  };

  const handleCancelVote = () => {
    setSelectedCandidate(null);
    setShowConfirm(false);
  };

  const handleConfirmVote = async () => {
    if (!election || !selectedCandidate || submitting) return;
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      await castVote(election._id, selectedCandidate._id, token);
      setSuccess("Your vote has been cast successfully!");
      setHasVoted(true);
      setShowConfirm(false);
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) {
        setError("You have already voted in this election.");
        setHasVoted(true);
        setShowConfirm(false);
      } else {
        setError("Unable to cast vote right now.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div style={styles.loading}>Loading election details...</div>;
  }

  if (!election) {
    return (
      <div style={styles.noElection}>
        <h2>No Active Election</h2>
        <p>There is no active election right now. Please check back later.</p>
      </div>
    );
  }

  if (candidates.length === 0) {
    return (
      <div style={styles.container}>
        <h2 style={styles.title}>{election.title}</h2>
        {election.description && <p style={styles.description}>{election.description}</p>}
        {error && <div role="alert" style={styles.errorBanner}>{error}</div>}
        <div style={styles.noCandidates}>
          <p>Candidates for this election haven't been added yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>{election.title}</h2>
      {election.description && <p style={styles.description}>{election.description}</p>}

      {/* Error/Success Banners */}
      {error && <div role="alert" style={styles.errorBanner}>{error}</div>}
      {success && <div role="status" style={styles.successBanner}>{success}</div>}

      {/* Confirmation Step */}
      {showConfirm && selectedCandidate && (
        <div style={styles.confirmBox}>
          <h3>Confirm Your Selection</h3>
          <p>
            Are you sure you want to cast your vote for <strong>{selectedCandidate.name}</strong>?
          </p>
          <div style={styles.buttonGroup}>
            <button
              id="confirm-vote"
              disabled={submitting}
              onClick={handleConfirmVote}
              style={styles.confirmBtn}
            >
              {submitting ? "Submitting..." : "Confirm Vote"}
            </button>
            <button
              id="cancel-vote"
              disabled={submitting}
              onClick={handleCancelVote}
              style={styles.cancelBtn}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Candidate Card Grid */}
      <div style={styles.grid}>
        {candidates.map((cand) => {
          const isSelected = selectedCandidate?._id === cand._id;
          return (
            <div
              key={cand._id}
              onClick={() => handleSelectCandidate(cand)}
              style={{
                ...styles.card,
                ...(isSelected ? styles.selectedCard : {}),
                ...(hasVoted ? styles.disabledCard : {}),
              }}
            >
              {cand.photo ? (
                <img
                  src={cand.photo}
                  alt={cand.name}
                  style={styles.photo}
                />
              ) : (
                <div style={styles.photoPlaceholder}>
                  {cand.name.charAt(0)}
                </div>
              )}
              <h3 style={styles.candName}>{cand.name}</h3>
              {cand.party && <span style={styles.partyBadge}>{cand.party}</span>}
              {cand.description && <p style={styles.candDesc}>{cand.description}</p>}

              <button
                disabled={hasVoted}
                style={{
                  ...styles.voteBtn,
                  ...(isSelected ? styles.selectedVoteBtn : {}),
                  ...(hasVoted ? styles.disabledVoteBtn : {}),
                }}
              >
                {isSelected ? "Selected" : "Select Candidate"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: "800px",
    margin: "0 auto",
    padding: "20px",
    fontFamily: "inherit",
  },
  title: {
    fontSize: "2rem",
    marginBottom: "8px",
    color: "#333",
  },
  description: {
    fontSize: "1.1rem",
    color: "#666",
    marginBottom: "24px",
  },
  loading: {
    textAlign: "center",
    padding: "40px",
    fontSize: "1.2rem",
  },
  noElection: {
    textAlign: "center",
    padding: "40px",
    border: "1px solid #ddd",
    borderRadius: "8px",
    backgroundColor: "#f9f9f9",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
    gap: "20px",
    marginTop: "20px",
  },
  card: {
    border: "1px solid #ddd",
    borderRadius: "8px",
    padding: "16px",
    textAlign: "center",
    cursor: "pointer",
    transition: "transform 0.2s, border-color 0.2s, box-shadow 0.2s",
    backgroundColor: "#fff",
  },
  selectedCard: {
    borderColor: "#007bff",
    boxShadow: "0 0 0 3px rgba(0,123,255,0.25)",
    transform: "translateY(-4px)",
  },
  disabledCard: {
    cursor: "not-allowed",
    opacity: 0.7,
  },
  photo: {
    width: "120px",
    height: "120px",
    borderRadius: "50%",
    objectFit: "cover",
    marginBottom: "12px",
  },
  photoPlaceholder: {
    width: "120px",
    height: "120px",
    borderRadius: "50%",
    backgroundColor: "#e0e0e0",
    color: "#555",
    fontSize: "2.5rem",
    fontWeight: "bold",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 12px",
  },
  candName: {
    fontSize: "1.3rem",
    margin: "8px 0 4px",
  },
  partyBadge: {
    display: "inline-block",
    backgroundColor: "#f1f3f5",
    color: "#495057",
    padding: "4px 8px",
    borderRadius: "4px",
    fontSize: "0.85rem",
    fontWeight: "500",
    marginBottom: "8px",
  },
  candDesc: {
    fontSize: "0.95rem",
    color: "#555",
    marginBottom: "16px",
    height: "3.6em",
    overflow: "hidden",
    textOverflow: "ellipsis",
    display: "-webkit-box",
    WebkitLineClamp: 3,
    WebkitBoxOrient: "vertical",
  },
  voteBtn: {
    width: "100%",
    padding: "10px",
    backgroundColor: "#007bff",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    fontWeight: "600",
    cursor: "pointer",
  },
  selectedVoteBtn: {
    backgroundColor: "#28a745",
  },
  disabledVoteBtn: {
    backgroundColor: "#6c757d",
    cursor: "not-allowed",
  },
  confirmBox: {
    backgroundColor: "#fff3cd",
    border: "1px solid #ffeeba",
    color: "#856404",
    padding: "16px",
    borderRadius: "8px",
    marginBottom: "24px",
  },
  buttonGroup: {
    display: "flex",
    gap: "12px",
    marginTop: "12px",
  },
  confirmBtn: {
    padding: "8px 16px",
    backgroundColor: "#28a745",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    fontWeight: "600",
    cursor: "pointer",
  },
  cancelBtn: {
    padding: "8px 16px",
    backgroundColor: "#6c757d",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    fontWeight: "600",
    cursor: "pointer",
  },
  errorBanner: {
    padding: "12px 16px",
    backgroundColor: "#f8d7da",
    border: "1px solid #f5c6cb",
    color: "#721c24",
    borderRadius: "4px",
    marginBottom: "20px",
  },
  successBanner: {
    padding: "12px 16px",
    backgroundColor: "#d4edda",
    border: "1px solid #c3e6cb",
    color: "#155724",
    borderRadius: "4px",
    marginBottom: "20px",
  },
  noCandidates: {
    padding: "20px",
    border: "1px dashed #ccc",
    borderRadius: "8px",
    textAlign: "center",
    color: "#666",
    backgroundColor: "#fafafa",
  },
};
