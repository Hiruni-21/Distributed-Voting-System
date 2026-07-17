import { useState, useEffect } from "react";
import { 
  getElections, 
  createElection, 
  updateElection, 
  deleteElection,
  getCandidates,
  createCandidate,
  updateCandidate,
  deleteCandidate
} from "../services/api";

export default function AdminPanel({ token }) {
  const [view, setView] = useState("elections"); // "elections" | "candidates"
  const [elections, setElections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Election Form states
  const [editingElection, setEditingElection] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Candidate states
  const [selectedElection, setSelectedElection] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidateError, setCandidateError] = useState("");
  const [candidateSuccess, setCandidateSuccess] = useState("");

  // Candidate Form states
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [candidateName, setCandidateName] = useState("");
  const [candidateParty, setCandidateParty] = useState("");
  const [candidateSymbol, setCandidateSymbol] = useState("");
  const [candidateDescription, setCandidateDescription] = useState("");
  const [candidatePhoto, setCandidatePhoto] = useState("");

  const fetchElections = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getElections(token);
      const sorted = res.data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setElections(sorted);
    } catch (err) {
      setError("Failed to load elections.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchElections();
  }, [token]);

  // Convert Date ISO String to YYYY-MM-DDTHH:MM for datetime-local input
  const toDatetimeLocal = (isoString) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    const tzOffset = date.getTimezoneOffset() * 60000;
    return new Date(date - tzOffset).toISOString().slice(0, 16);
  };

  const handleEdit = (election) => {
    setError("");
    setSuccess("");
    setEditingElection(election);
    setTitle(election.title);
    setDescription(election.description || "");
    setStartDate(toDatetimeLocal(election.startDate));
    setEndDate(toDatetimeLocal(election.endDate));
  };

  const resetForm = () => {
    setEditingElection(null);
    setTitle("");
    setDescription("");
    setStartDate("");
    setEndDate("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!title.trim() || !startDate || !endDate) {
      setError("Title, Start Date, and End Date are required fields.");
      return;
    }

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
      };

      if (editingElection) {
        await updateElection(editingElection._id, payload, token);
        setSuccess("Election updated successfully.");
      } else {
        await createElection(payload, token);
        setSuccess("Election created successfully.");
      }
      resetForm();
      fetchElections();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save election. Check inputs and status rules.");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this election?")) return;
    setError("");
    setSuccess("");
    try {
      await deleteElection(id, token);
      setSuccess("Election deleted successfully.");
      fetchElections();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete election.");
    }
  };

  const handleStatusTransition = async (id, nextStatus) => {
    setError("");
    setSuccess("");
    try {
      await updateElection(id, { status: nextStatus }, token);
      setSuccess(`Election is now ${nextStatus}.`);
      fetchElections();
    } catch (err) {
      setError(err.response?.data?.message || `Failed to transition election status to ${nextStatus}.`);
    }
  };

  // --- CANDIDATE MANAGEMENT HANDLERS ---
  const fetchCandidates = async (electionId) => {
    setCandidatesLoading(true);
    setCandidateError("");
    try {
      const res = await getCandidates(electionId, token);
      setCandidates(res.data);
    } catch (err) {
      setCandidateError("Failed to load candidates.");
    } finally {
      setCandidatesLoading(false);
    }
  };

  const handleSelectElectionForCandidates = (election) => {
    setSelectedElection(election);
    setView("candidates");
    fetchCandidates(election._id);
    resetCandidateForm();
    setCandidateError("");
    setCandidateSuccess("");
  };

  const resetCandidateForm = () => {
    setEditingCandidate(null);
    setCandidateName("");
    setCandidateParty("");
    setCandidateSymbol("");
    setCandidateDescription("");
    setCandidatePhoto("");
  };

  const handleCandidateSubmit = async (e) => {
    e.preventDefault();
    setCandidateError("");
    setCandidateSuccess("");

    if (!candidateName.trim()) {
      setCandidateError("Candidate Name is a required field.");
      return;
    }

    try {
      const payload = {
        name: candidateName.trim(),
        party: candidateParty.trim(),
        symbol: candidateSymbol.trim(),
        description: candidateDescription.trim(),
        photo: candidatePhoto.trim(),
      };

      if (editingCandidate) {
        await updateCandidate(editingCandidate._id, payload, token);
        setCandidateSuccess("Candidate updated successfully.");
      } else {
        await createCandidate(selectedElection._id, payload, token);
        setCandidateSuccess("Candidate added successfully.");
      }
      resetCandidateForm();
      fetchCandidates(selectedElection._id);
    } catch (err) {
      setCandidateError(err.response?.data?.message || "Failed to save candidate. Please verify fields.");
    }
  };

  const handleCandidateEdit = (cand) => {
    setCandidateError("");
    setCandidateSuccess("");
    setEditingCandidate(cand);
    setCandidateName(cand.name);
    setCandidateParty(cand.party || "");
    setCandidateSymbol(cand.symbol || "");
    setCandidateDescription(cand.description || "");
    setCandidatePhoto(cand.photo || "");
  };

  const handleCandidateDelete = async (candId) => {
    if (!window.confirm("Are you sure you want to delete this candidate?")) return;
    setCandidateError("");
    setCandidateSuccess("");
    try {
      await deleteCandidate(candId, token);
      setCandidateSuccess("Candidate deleted successfully.");
      fetchCandidates(selectedElection._id);
    } catch (err) {
      setCandidateError(err.response?.data?.message || "Failed to delete candidate.");
    }
  };

  // --- RENDERING SUB-VIEWS ---
  if (view === "candidates" && selectedElection) {
    const isPending = selectedElection.status === "PENDING";
    return (
      <div style={styles.container}>
        <div style={styles.candidateHeaderRow}>
          <button 
            onClick={() => { setView("elections"); fetchElections(); }} 
            style={styles.backBtn}
          >
            &larr; Back to Elections
          </button>
          <span style={styles.breadcrumb}>Elections / {selectedElection.title} / Candidates</span>
        </div>

        <h2 style={styles.header}>Candidate Management</h2>
        <p style={styles.subheader}>
          Election Status: 
          <span style={{
            ...styles.badge,
            ...(selectedElection.status === "PENDING" ? styles.badgePending : {}),
            ...(selectedElection.status === "OPEN" ? styles.badgeOpen : {}),
            ...(selectedElection.status === "CLOSED" ? styles.badgeClosed : {}),
            marginLeft: "8px"
          }}>
            {selectedElection.status}
          </span>
        </p>

        {/* Alerts */}
        {candidateError && <div role="alert" style={styles.errorAlert}>{candidateError}</div>}
        {candidateSuccess && <div role="status" style={styles.successAlert}>{candidateSuccess}</div>}

        {!isPending && (
          <div style={styles.warningBanner}>
            <strong>Notice:</strong> Candidates can only be created, edited, or deleted while the election is in the <strong>PENDING</strong> stage. Since this election is currently <strong>{selectedElection.status}</strong>, all modification controls are disabled.
          </div>
        )}

        <div style={styles.layout}>
          {/* Left: Candidates List */}
          <div style={styles.listSection}>
            <h3 style={styles.sectionTitle}>Candidates List</h3>
            {candidatesLoading ? (
              <div style={styles.loader}>Loading candidates...</div>
            ) : candidates.length === 0 ? (
              <div style={styles.emptyState}>No candidates have been registered for this election.</div>
            ) : (
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.tr}>
                      <th style={styles.th}>Photo / Symbol</th>
                      <th style={styles.th}>Candidate Information</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.map((cand) => (
                      <tr key={cand._id} style={styles.tableRow}>
                        <td style={styles.td}>
                          <div style={styles.candidateBadgeRow}>
                            {cand.photo ? (
                              <img src={cand.photo} alt={cand.name} style={styles.smallPhoto} />
                            ) : (
                              <div style={styles.smallPhotoPlaceholder}>
                                {cand.name.charAt(0)}
                              </div>
                            )}
                            {cand.symbol && <span style={styles.symbolBadge}>Symbol: {cand.symbol}</span>}
                          </div>
                        </td>
                        <td style={styles.td}>
                          <strong>{cand.name}</strong>
                          {cand.party && <p style={styles.tableParty}>Party: {cand.party}</p>}
                          {cand.description && <p style={styles.tableDesc}>{cand.description}</p>}
                        </td>
                        <td style={styles.td}>
                          <div style={styles.actionRow}>
                            <button
                              onClick={() => handleCandidateEdit(cand)}
                              disabled={!isPending}
                              style={{
                                ...styles.editBtn,
                                ...(!isPending ? styles.disabledActionBtn : {})
                              }}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleCandidateDelete(cand._id)}
                              disabled={!isPending}
                              style={{
                                ...styles.deleteBtn,
                                ...(!isPending ? styles.disabledActionBtn : {})
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right: Candidate Form */}
          <div style={styles.formSection}>
            <h3 style={styles.sectionTitle}>
              {editingCandidate ? "Edit Candidate" : "Add New Candidate"}
            </h3>
            {isPending ? (
              <form onSubmit={handleCandidateSubmit} style={styles.form}>
                <div style={styles.formGroup}>
                  <label htmlFor="cand-name" style={styles.label}>Candidate Name *</label>
                  <input
                    id="cand-name"
                    type="text"
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="e.g. Jane Doe"
                    style={styles.input}
                    required
                  />
                </div>

                <div style={styles.formGroup}>
                  <label htmlFor="cand-party" style={styles.label}>Political Party</label>
                  <input
                    id="cand-party"
                    type="text"
                    value={candidateParty}
                    onChange={(e) => setCandidateParty(e.target.value)}
                    placeholder="e.g. Independent"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label htmlFor="cand-symbol" style={styles.label}>Symbol</label>
                  <input
                    id="cand-symbol"
                    type="text"
                    value={candidateSymbol}
                    onChange={(e) => setCandidateSymbol(e.target.value)}
                    placeholder="e.g. Star, Sun"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label htmlFor="cand-photo" style={styles.label}>Photo URL</label>
                  <input
                    id="cand-photo"
                    type="text"
                    value={candidatePhoto}
                    onChange={(e) => setCandidatePhoto(e.target.value)}
                    placeholder="e.g. https://example.com/photo.png"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label htmlFor="cand-desc" style={styles.label}>Description / Manifesto</label>
                  <textarea
                    id="cand-desc"
                    value={candidateDescription}
                    onChange={(e) => setCandidateDescription(e.target.value)}
                    placeholder="Candidate bio or summary of values..."
                    style={styles.textarea}
                    rows={4}
                  />
                </div>

                <div style={styles.formActions}>
                  <button type="submit" style={styles.submitBtn}>
                    {editingCandidate ? "Save Candidate" : "Add Candidate"}
                  </button>
                  {editingCandidate && (
                    <button type="button" onClick={resetCandidateForm} style={styles.cancelBtn}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <div style={styles.lockedState}>
                <p>Form locked.</p>
                <p style={styles.lockedStateSub}>You cannot add or edit candidates when election status is not PENDING.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.header}>Admin Control Panel</h2>
      <p style={styles.subheader}>Manage elections, configure candidates, and direct voting lifecycles.</p>

      {/* Alerts */}
      {error && <div role="alert" style={styles.errorAlert}>{error}</div>}
      {success && <div role="status" style={styles.successAlert}>{success}</div>}

      <div style={styles.layout}>
        {/* Left column: list of elections */}
        <div style={styles.listSection}>
          <h3 style={styles.sectionTitle}>Elections Overview</h3>
          {loading ? (
            <div style={styles.loader}>Loading elections...</div>
          ) : elections.length === 0 ? (
            <div style={styles.emptyState}>No elections have been created yet.</div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.tr}>
                    <th style={styles.th}>Election Title</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Timeline</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {elections.map((elec) => {
                    const isPending = elec.status === "PENDING";
                    const isOpen = elec.status === "OPEN";
                    return (
                      <tr key={elec._id} style={styles.tableRow}>
                        <td style={styles.td}>
                          <strong>{elec.title}</strong>
                          {elec.description && <p style={styles.tableDesc}>{elec.description}</p>}
                        </td>
                        <td style={styles.td}>
                          <span style={{
                            ...styles.badge,
                            ...(elec.status === "PENDING" ? styles.badgePending : {}),
                            ...(elec.status === "OPEN" ? styles.badgeOpen : {}),
                            ...(elec.status === "CLOSED" ? styles.badgeClosed : {}),
                          }}>
                            {elec.status}
                          </span>
                        </td>
                        <td style={styles.td}>
                          <span style={styles.dateLabel}>Start:</span> {new Date(elec.startDate).toLocaleString()}<br />
                          <span style={styles.dateLabel}>End:</span> {new Date(elec.endDate).toLocaleString()}
                        </td>
                        <td style={styles.td}>
                          <div style={styles.actionRow}>
                            <button
                              onClick={() => handleSelectElectionForCandidates(elec)}
                              style={styles.candidatesBtn}
                            >
                              Candidates
                            </button>
                            {isPending && (
                              <>
                                <button
                                  onClick={() => handleEdit(elec)}
                                  style={styles.editBtn}
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => handleDelete(elec._id)}
                                  style={styles.deleteBtn}
                                >
                                  Delete
                                </button>
                                <button
                                  onClick={() => handleStatusTransition(elec._id, "OPEN")}
                                  style={styles.openBtn}
                                >
                                  Open
                                </button>
                              </>
                            )}
                            {isOpen && (
                              <button
                                onClick={() => handleStatusTransition(elec._id, "CLOSED")}
                                style={styles.closeBtn}
                              >
                                Close Election
                              </button>
                            )}
                            {!isPending && !isOpen && (
                              <span style={styles.finalText}>Finalized</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right column: create/edit form */}
        <div style={styles.formSection}>
          <h3 style={styles.sectionTitle}>
            {editingElection ? "Edit Election Details" : "Create New Election"}
          </h3>
          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.formGroup}>
              <label htmlFor="election-title" style={styles.label}>Election Title *</label>
              <input
                id="election-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Presidential Election 2026"
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <label htmlFor="election-desc" style={styles.label}>Description</label>
              <textarea
                id="election-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Details or rules of the election..."
                style={styles.textarea}
                rows={3}
              />
            </div>

            <div style={styles.formGroup}>
              <label htmlFor="election-start" style={styles.label}>Start Date & Time *</label>
              <input
                id="election-start"
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <label htmlFor="election-end" style={styles.label}>End Date & Time *</label>
              <input
                id="election-end"
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formActions}>
              <button type="submit" style={styles.submitBtn}>
                {editingElection ? "Update Election" : "Create Election"}
              </button>
              {editingElection && (
                <button type="button" onClick={resetForm} style={styles.cancelBtn}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: "1200px",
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
  layout: {
    display: "flex",
    gap: "30px",
    flexWrap: "wrap",
  },
  listSection: {
    flex: "2",
    minWidth: "600px",
  },
  formSection: {
    flex: "1",
    minWidth: "320px",
    backgroundColor: "#f8f9fa",
    padding: "24px",
    borderRadius: "8px",
    border: "1px solid #e9ecef",
    alignSelf: "flex-start",
  },
  sectionTitle: {
    fontSize: "1.35rem",
    color: "#343a40",
    marginBottom: "20px",
    borderBottom: "2px solid #dee2e6",
    paddingBottom: "8px",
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
  tableWrapper: {
    border: "1px solid #dee2e6",
    borderRadius: "8px",
    overflow: "hidden",
    backgroundColor: "#fff",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "left",
  },
  th: {
    backgroundColor: "#f1f3f5",
    color: "#495057",
    padding: "12px 16px",
    fontWeight: "600",
    fontSize: "0.95rem",
    borderBottom: "2px solid #dee2e6",
  },
  td: {
    padding: "16px",
    borderBottom: "1px solid #dee2e6",
    fontSize: "0.95rem",
    verticalAlign: "middle",
  },
  tableRow: {
    transition: "background-color 0.15s",
    "&:hover": {
      backgroundColor: "#f8f9fa",
    },
  },
  tableDesc: {
    margin: "4px 0 0 0",
    fontSize: "0.85rem",
    color: "#6c757d",
  },
  badge: {
    display: "inline-block",
    padding: "4px 10px",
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
  dateLabel: {
    fontWeight: "600",
    color: "#6c757d",
    fontSize: "0.85rem",
  },
  actionRow: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
    alignItems: "center",
  },
  editBtn: {
    padding: "6px 12px",
    backgroundColor: "#007bff",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  deleteBtn: {
    padding: "6px 12px",
    backgroundColor: "#dc3545",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  openBtn: {
    padding: "6px 12px",
    backgroundColor: "#28a745",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  closeBtn: {
    padding: "6px 12px",
    backgroundColor: "#6c757d",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  candidatesBtn: {
    padding: "6px 12px",
    backgroundColor: "#17a2b8",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  finalText: {
    color: "#6c757d",
    fontSize: "0.85rem",
    fontStyle: "italic",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  label: {
    fontSize: "0.9rem",
    fontWeight: "600",
    color: "#495057",
  },
  input: {
    padding: "10px",
    border: "1px solid #ced4da",
    borderRadius: "4px",
    fontSize: "0.95rem",
    outline: "none",
    transition: "border-color 0.15s",
    "&:focus": {
      borderColor: "#007bff",
    },
  },
  textarea: {
    padding: "10px",
    border: "1px solid #ced4da",
    borderRadius: "4px",
    fontSize: "0.95rem",
    outline: "none",
    fontFamily: "inherit",
    resize: "vertical",
  },
  formActions: {
    display: "flex",
    gap: "10px",
    marginTop: "8px",
  },
  submitBtn: {
    flex: "1",
    padding: "10px",
    backgroundColor: "#28a745",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    fontWeight: "600",
    cursor: "pointer",
  },
  cancelBtn: {
    padding: "10px",
    backgroundColor: "#6c757d",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    fontWeight: "600",
    cursor: "pointer",
  },
  errorAlert: {
    padding: "12px 16px",
    backgroundColor: "#f8d7da",
    border: "1px solid #f5c6cb",
    color: "#721c24",
    borderRadius: "4px",
    marginBottom: "20px",
  },
  successAlert: {
    padding: "12px 16px",
    backgroundColor: "#d4edda",
    border: "1px solid #c3e6cb",
    color: "#155724",
    borderRadius: "4px",
    marginBottom: "20px",
  },
  candidateHeaderRow: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    marginBottom: "24px",
  },
  backBtn: {
    padding: "8px 16px",
    backgroundColor: "#6c757d",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "600",
  },
  breadcrumb: {
    fontSize: "1rem",
    color: "#6c757d",
    fontWeight: "500",
  },
  warningBanner: {
    padding: "16px",
    backgroundColor: "#fff3cd",
    border: "1px solid #ffeeba",
    color: "#856404",
    borderRadius: "8px",
    marginBottom: "24px",
    fontSize: "0.95rem",
    lineHeight: "1.5",
  },
  candidateBadgeRow: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    alignItems: "center",
  },
  smallPhoto: {
    width: "50px",
    height: "50px",
    borderRadius: "50%",
    objectFit: "cover",
  },
  smallPhotoPlaceholder: {
    width: "50px",
    height: "50px",
    borderRadius: "50%",
    backgroundColor: "#e0e0e0",
    color: "#555",
    fontSize: "1.2rem",
    fontWeight: "bold",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  symbolBadge: {
    backgroundColor: "#e9ecef",
    color: "#495057",
    padding: "2px 6px",
    borderRadius: "4px",
    fontSize: "0.75rem",
    fontWeight: "500",
  },
  tableParty: {
    margin: "4px 0 0 0",
    fontSize: "0.85rem",
    color: "#495057",
    fontWeight: "500",
  },
  disabledActionBtn: {
    backgroundColor: "#ced4da",
    color: "#6c757d",
    cursor: "not-allowed",
  },
  lockedState: {
    padding: "30px 20px",
    border: "1px dashed #ced4da",
    borderRadius: "8px",
    textAlign: "center",
    backgroundColor: "#f8f9fa",
    color: "#6c757d",
  },
  lockedStateSub: {
    fontSize: "0.85rem",
    color: "#868e96",
    marginTop: "8px",
  },
};
