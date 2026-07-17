import { useEffect, useState } from "react";
import { getElections, getResults } from "../services/api";

export default function Result({ token }) {
  const [elections, setElections] = useState([]);
  const [selectedElectionId, setSelectedElectionId] = useState("");
  const [resultsData, setResultsData] = useState(null);
  
  const [loadingElections, setLoadingElections] = useState(true);
  const [loadingResults, setLoadingResults] = useState(false);
  const [error, setError] = useState("");

  // 1. Load all elections on mount
  useEffect(() => {
    const fetchElections = async () => {
      setLoadingElections(true);
      setError("");
      try {
        const res = await getElections(token);
        setElections(res.data);
        if (res.data.length > 0) {
          // Default to the first election in the list
          setSelectedElectionId(res.data[0]._id);
        }
      } catch (err) {
        setError("Failed to load elections list.");
      } finally {
        setLoadingElections(false);
      }
    };
    fetchElections();
  }, [token]);

  // 2. Load results when selected election changes
  useEffect(() => {
    if (!selectedElectionId) {
      setResultsData(null);
      return;
    }

    const fetchElectionResults = async () => {
      setLoadingResults(true);
      setError("");
      try {
        const res = await getResults(selectedElectionId, token);
        setResultsData(res.data);
      } catch (err) {
        setError("Failed to load results for this election.");
      } finally {
        setLoadingResults(false);
      }
    };
    fetchElectionResults();
  }, [selectedElectionId, token]);

  const handleElectionChange = (e) => {
    setSelectedElectionId(e.target.value);
  };

  if (loadingElections) {
    return <div style={styles.loader}>Loading election registry...</div>;
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.header}>Elections Results Portal</h2>
      <p style={styles.subheader}>View aggregated statistics, candidate breakdowns, and winner declarations.</p>

      {error && <div role="alert" style={styles.errorAlert}>{error}</div>}

      {/* Election Selector */}
      {elections.length === 0 ? (
        <div style={styles.emptyState}>No elections are currently registered.</div>
      ) : (
        <div style={styles.selectorGroup}>
          <label htmlFor="election-select" style={styles.selectLabel}>Select Election:</label>
          <select 
            id="election-select" 
            value={selectedElectionId} 
            onChange={handleElectionChange}
            style={styles.select}
          >
            {elections.map((elec) => (
              <option key={elec._id} value={elec._id}>
                {elec.title} ({elec.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {loadingResults && <div style={styles.loader}>Loading election stats...</div>}

      {/* Results details */}
      {!loadingResults && resultsData && (
        <div style={styles.resultsWrapper}>
          {/* Metadata banner */}
          <div style={styles.metaBanner}>
            <div style={styles.metaMain}>
              <h3 style={styles.electionTitle}>{resultsData.election.title}</h3>
              {resultsData.election.description && (
                <p style={styles.electionDesc}>{resultsData.election.description}</p>
              )}
            </div>
            <div style={styles.metaSide}>
              <span style={{
                ...styles.badge,
                ...(resultsData.election.status === "PENDING" ? styles.badgePending : {}),
                ...(resultsData.election.status === "OPEN" ? styles.badgeOpen : {}),
                ...(resultsData.election.status === "CLOSED" ? styles.badgeClosed : {}),
              }}>
                {resultsData.election.status}
              </span>
              <div style={styles.timeline}>
                <span>Timeline:</span>
                <p style={styles.timelineDate}>Start: {new Date(resultsData.election.startDate).toLocaleString()}</p>
                <p style={styles.timelineDate}>End: {new Date(resultsData.election.endDate).toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Stats Overview cards */}
          <div style={styles.statsGrid}>
            <div style={styles.statCard}>
              <h4 style={styles.statLabel}>Total Votes Cast</h4>
              <div style={styles.statValue}>{resultsData.totalVotes}</div>
              {resultsData.unattributedVotes > 0 && (
                <div style={styles.statSubText}>
                  Includes {resultsData.unattributedVotes} unattributed vote(s)
                </div>
              )}
            </div>

            <div style={styles.statCard}>
              <h4 style={styles.statLabel}>Election Outcome</h4>
              <div style={styles.statValue}>
                {resultsData.totalVotes === 0 ? (
                  <span style={styles.noVotesLabel}>No Votes Cast</span>
                ) : resultsData.isTie ? (
                  <span style={styles.tieLabel}>Tie</span>
                ) : (
                  <span style={styles.winnerLabel}>{resultsData.winner}</span>
                )}
              </div>
              {resultsData.isTie && resultsData.tiedCandidates?.length > 0 && (
                <div style={styles.statSubText}>
                  Tied: {resultsData.tiedCandidates.join(" vs ")}
                </div>
              )}
              {resultsData.totalVotes > 0 && !resultsData.isTie && (
                <div style={styles.statSubText}>Declared Winner</div>
              )}
            </div>
          </div>

          {/* Candidates breakdown */}
          <h3 style={styles.breakdownHeader}>Candidate Breakdowns</h3>
          {resultsData.results.length === 0 ? (
            <div style={styles.noCandidatesState}>
              No candidates were configured for this election.
            </div>
          ) : (
            <div style={styles.cardsGrid}>
              {resultsData.results
                .sort((a, b) => b.votes - a.votes)
                .map((res) => (
                  <div key={res.candidate.id} style={styles.candidateCard}>
                    <div style={styles.cardHeader}>
                      {res.candidate.photo ? (
                        <img src={res.candidate.photo} alt={res.candidate.name} style={styles.photo} />
                      ) : (
                        <div style={styles.photoPlaceholder}>
                          {res.candidate.name.charAt(0)}
                        </div>
                      )}
                      <div style={styles.candidateMeta}>
                        <h4 style={styles.candidateName}>{res.candidate.name}</h4>
                        <div style={styles.badgeRow}>
                          {res.candidate.party && (
                            <span style={styles.partyBadge}>{res.candidate.party}</span>
                          )}
                          {res.candidate.symbol && (
                            <span style={styles.symbolBadge}>Symbol: {res.candidate.symbol}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={styles.resultsMetric}>
                      <div style={styles.metricRow}>
                        <span style={styles.metricLabel}>Votes Cast</span>
                        <strong style={styles.metricValue}>{res.votes}</strong>
                      </div>
                      <div style={styles.metricRow}>
                        <span style={styles.metricLabel}>Percentage</span>
                        <strong style={styles.metricValue}>{res.percentage.toFixed(1)}%</strong>
                      </div>

                      {/* Progress Bar */}
                      <div style={styles.progressContainer}>
                        <div 
                          style={{
                            ...styles.progressBar,
                            width: `${res.percentage}%`
                          }} 
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    maxWidth: "960px",
    margin: "0 auto",
    padding: "30px 20px",
    fontFamily: "inherit",
  },
  header: {
    fontSize: "2.2rem",
    color: "#212529",
    marginBottom: "5px",
  },
  subheader: {
    fontSize: "1.05rem",
    color: "#6c757d",
    marginBottom: "30px",
  },
  loader: {
    padding: "30px",
    textAlign: "center",
    color: "#495057",
  },
  emptyState: {
    padding: "40px",
    textAlign: "center",
    border: "1px dashed #ced4da",
    borderRadius: "8px",
    color: "#6c757d",
    backgroundColor: "#fff",
  },
  selectorGroup: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "30px",
    backgroundColor: "#f8f9fa",
    padding: "16px 20px",
    borderRadius: "8px",
    border: "1px solid #dee2e6",
  },
  selectLabel: {
    fontSize: "1rem",
    fontWeight: "600",
    color: "#343a40",
  },
  select: {
    padding: "8px 12px",
    borderRadius: "4px",
    border: "1px solid #ced4da",
    fontSize: "0.95rem",
    outline: "none",
    flex: "1",
    cursor: "pointer",
    backgroundColor: "#fff",
  },
  resultsWrapper: {
    display: "flex",
    flexDirection: "column",
    gap: "24px",
  },
  metaBanner: {
    display: "flex",
    justifyContent: "space-between",
    gap: "20px",
    backgroundColor: "#fff",
    border: "1px solid #dee2e6",
    borderRadius: "8px",
    padding: "24px",
    flexWrap: "wrap",
  },
  metaMain: {
    flex: "2",
    minWidth: "280px",
  },
  metaSide: {
    flex: "1",
    minWidth: "200px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    alignItems: "flex-end",
  },
  electionTitle: {
    fontSize: "1.75rem",
    margin: "0 0 8px 0",
    color: "#212529",
  },
  electionDesc: {
    margin: 0,
    color: "#6c757d",
    lineHeight: "1.5",
  },
  badge: {
    display: "inline-block",
    padding: "6px 12px",
    borderRadius: "30px",
    fontSize: "0.8rem",
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  badgePending: {
    backgroundColor: "#ffeeba",
    color: "#856404",
  },
  badgeOpen: {
    backgroundColor: "#d4edda",
    color: "#155724",
  },
  badgeClosed: {
    backgroundColor: "#e2e3e5",
    color: "#383d41",
  },
  timeline: {
    textAlign: "right",
    fontSize: "0.85rem",
    color: "#495057",
  },
  timelineDate: {
    margin: "2px 0 0 0",
    fontWeight: "500",
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: "20px",
  },
  statCard: {
    backgroundColor: "#fff",
    border: "1px solid #dee2e6",
    borderRadius: "8px",
    padding: "24px",
    textAlign: "center",
    boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
  },
  statLabel: {
    margin: "0 0 12px 0",
    fontSize: "1rem",
    color: "#6c757d",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  statValue: {
    fontSize: "2.2rem",
    fontWeight: "bold",
    color: "#212529",
    marginBottom: "8px",
  },
  statSubText: {
    fontSize: "0.85rem",
    color: "#6c757d",
  },
  noVotesLabel: {
    color: "#6c757d",
    fontSize: "1.8rem",
  },
  tieLabel: {
    color: "#fd7e14",
    fontSize: "2rem",
  },
  winnerLabel: {
    color: "#28a745",
  },
  breakdownHeader: {
    fontSize: "1.4rem",
    color: "#343a40",
    margin: "12px 0 4px 0",
  },
  noCandidatesState: {
    padding: "30px",
    textAlign: "center",
    border: "1px dashed #ced4da",
    borderRadius: "8px",
    color: "#6c757d",
  },
  cardsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
    gap: "20px",
  },
  candidateCard: {
    backgroundColor: "#fff",
    border: "1px solid #dee2e6",
    borderRadius: "8px",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
  },
  cardHeader: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
  },
  photo: {
    width: "60px",
    height: "60px",
    borderRadius: "50%",
    objectFit: "cover",
  },
  photoPlaceholder: {
    width: "60px",
    height: "60px",
    borderRadius: "50%",
    backgroundColor: "#e9ecef",
    color: "#495057",
    fontSize: "1.5rem",
    fontWeight: "bold",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  candidateMeta: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    flex: "1",
  },
  candidateName: {
    fontSize: "1.15rem",
    margin: 0,
    color: "#212529",
  },
  badgeRow: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },
  partyBadge: {
    backgroundColor: "#f1f3f5",
    color: "#495057",
    padding: "2px 6px",
    borderRadius: "4px",
    fontSize: "0.75rem",
    fontWeight: "500",
  },
  symbolBadge: {
    backgroundColor: "#e8f4fd",
    color: "#007bff",
    padding: "2px 6px",
    borderRadius: "4px",
    fontSize: "0.75rem",
    fontWeight: "500",
  },
  resultsMetric: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    backgroundColor: "#f8f9fa",
    padding: "12px 16px",
    borderRadius: "6px",
  },
  metricRow: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "0.9rem",
  },
  metricLabel: {
    color: "#6c757d",
  },
  metricValue: {
    color: "#212529",
  },
  progressContainer: {
    width: "100%",
    height: "6px",
    backgroundColor: "#e9ecef",
    borderRadius: "3px",
    overflow: "hidden",
    marginTop: "4px",
  },
  progressBar: {
    height: "100%",
    backgroundColor: "#007bff",
  },
  errorAlert: {
    padding: "12px 16px",
    backgroundColor: "#f8d7da",
    border: "1px solid #f5c6cb",
    color: "#721c24",
    borderRadius: "4px",
    marginBottom: "20px",
  },
};
