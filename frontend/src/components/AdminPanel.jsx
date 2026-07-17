import { useState, useEffect } from "react";
import { getElections, createElection, updateElection, deleteElection } from "../services/api";

export default function AdminPanel({ token }) {
  const [elections, setElections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form states
  const [editingElection, setEditingElection] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const fetchElections = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getElections(token);
      // Sort elections so newer/active ones show first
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
};
