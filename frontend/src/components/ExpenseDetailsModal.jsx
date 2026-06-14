import { useEffect, useState } from "react";
import { api } from "../services/api";

const DOCUMENT_TYPES = [
  "Receipt",
  "Attendee List",
  "Invite/Event Details",
  "Approval",
  "Other",
];

function ExpenseDetailsModal({ expenseId, onClose }) {
  const [expense, setExpense] = useState(null);
  const [commentData, setCommentData] = useState({
    commenter_name: "Packet User",
    message: "",
  });

  const [documentData, setDocumentData] = useState({
    document_type: "Receipt",
    uploaded_by: "Packet User",
    description: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadingDocument, setUploadingDocument] = useState(false);

  const [loading, setLoading] = useState(true);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchExpenseDetails = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/expenses/${expenseId}`);
      setExpense(response.data);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Failed to load packet details.");
    } finally {
      setLoading(false);
    }
  };

  const handleCommentChange = (event) => {
    const { name, value } = event.target;

    setCommentData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleDocumentChange = (event) => {
    const { name, value } = event.target;

    setDocumentData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleAddComment = async (event) => {
    event.preventDefault();

    if (!commentData.message.trim()) {
      return;
    }

    try {
      setCommentSubmitting(true);

      await api.post(`/expenses/${expenseId}/comments`, {
        commenter_name: commentData.commenter_name,
        message: commentData.message,
      });

      setCommentData((prev) => ({
        ...prev,
        message: "",
      }));

      await fetchExpenseDetails();
    } catch (err) {
      console.error(err);
      alert("Failed to add comment.");
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleFileChange = (event) => {
    setSelectedFile(event.target.files[0]);
  };

  const handleDocumentUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      alert("Please select a packet file first.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("document_type", documentData.document_type);
    formData.append("uploaded_by", documentData.uploaded_by);
    formData.append("description", documentData.description);

    try {
      setUploadingDocument(true);

      await api.post(`/expenses/${expenseId}/documents`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setSelectedFile(null);
      setDocumentData((prev) => ({
        ...prev,
        description: "",
      }));

      const fileInput = document.getElementById("packet-document-input");
      if (fileInput) {
        fileInput.value = "";
      }

      await fetchExpenseDetails();
    } catch (err) {
      console.error(err);
      alert("Failed to upload document.");
    } finally {
      setUploadingDocument(false);
    }
  };

  useEffect(() => {
    fetchExpenseDetails();
  }, [expenseId]);

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <p className="eyebrow">File upload workspace</p>
            <h2>Upload Files & Packet Details</h2>
          </div>
          <button className="secondary-button" onClick={onClose}>
            Close
          </button>
        </div>

        {loading && <p>Loading details...</p>}
        {error && <p className="error-message">{error}</p>}

        {!loading && expense && (
          <>
            <div className="packet-hero">
              <div>
                <span className="status-badge">{expense.status}</span>
                <h3>{expense.vendor_name}</h3>
                <p>{expense.event_name || expense.packet_notes || "No event details added yet."}</p>
              </div>
              <div className="completion-ring">
                <strong>{expense.checklist.completion_percent}%</strong>
                <span>complete</span>
              </div>
            </div>

            <div className="checklist-grid">
              {[
                ["Receipt", expense.checklist.receipt],
                ["Attendees / Invite", expense.checklist.attendees_or_invite],
                ["Event Details", expense.checklist.event_details],
                ["Approval", expense.checklist.approval],
                ["Budget", expense.checklist.budget],
              ].map(([label, isDone]) => (
                <div className={`checklist-item ${isDone ? "done" : "missing"}`} key={label}>
                  <strong>{isDone ? "Done" : "Missing"}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>

            <div className="details-grid">
              <div>
                <strong>Purchase Date</strong>
                <p>{expense.purchase_date || "-"}</p>
              </div>
              <div>
                <strong>Amount</strong>
                <p>${expense.amount.toFixed(2)}</p>
              </div>
              <div>
                <strong>Location</strong>
                <p>{expense.location || "-"}</p>
              </div>
              <div>
                <strong>Requester</strong>
                <p>{expense.requester_name || "-"}</p>
              </div>
              <div>
                <strong>Cardholder</strong>
                <p>{expense.cardholder_name || "-"}</p>
              </div>
              <div>
                <strong>Department</strong>
                <p>{expense.department || "-"}</p>
              </div>
              <div>
                <strong>Budget Code</strong>
                <p>{expense.budget_code}</p>
              </div>
              <div>
                <strong>Attendees Required</strong>
                <p>{expense.attendees_required}</p>
              </div>
              <div>
                <strong>Budget Holder Info</strong>
                <p>{expense.budget_holder_information || "-"}</p>
              </div>
              <div>
                <strong>Department Approval</strong>
                <p>{expense.department_approval || "-"}</p>
              </div>
            </div>

            {expense.packet_notes && (
              <div className="note-box">
                <strong>Packet Notes / Folder Path</strong>
                <p>{expense.packet_notes}</p>
              </div>
            )}

            <div className="modal-section">
              <h3>Upload Receipt, Attendee List, Invite, or Approval</h3>

              <form onSubmit={handleDocumentUpload} className="document-upload-form">
                <div className="form-grid compact">
                  <div className="form-field">
                    <label>Document Type</label>
                    <select
                      name="document_type"
                      value={documentData.document_type}
                      onChange={handleDocumentChange}
                    >
                      {DOCUMENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Uploaded By</label>
                    <input
                      type="text"
                      name="uploaded_by"
                      value={documentData.uploaded_by}
                      onChange={handleDocumentChange}
                    />
                  </div>

                  <div className="form-field full-width">
                    <label>Description</label>
                    <input
                      type="text"
                      name="description"
                      value={documentData.description}
                      onChange={handleDocumentChange}
                      placeholder="Receipt from email, invite from Drive, approval screenshot..."
                    />
                  </div>
                </div>

                <div className="file-row">
                  <input
                    id="packet-document-input"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx"
                    onChange={handleFileChange}
                  />

                  <button type="submit" disabled={uploadingDocument}>
                    {uploadingDocument ? "Uploading..." : "Upload Document"}
                  </button>
                </div>
              </form>

              {selectedFile && (
                <p className="selected-file">
                  Selected file: <strong>{selectedFile.name}</strong>
                </p>
              )}
            </div>

            <div className="modal-section">
              <h3>Packet Documents</h3>

              {expense.documents.length === 0 ? (
                <p>No packet documents uploaded yet.</p>
              ) : (
                <div className="document-list">
                  {expense.documents.map((document) => (
                    <div key={document.id} className="document-item">
                      <div>
                        <span className="document-type">{document.document_type}</span>
                        <strong>{document.original_filename}</strong>
                        <p>{document.description || document.content_type || "No description"}</p>

                        {document.extracted_vendor && (
                          <p>
                            <strong>OCR Vendor:</strong> {document.extracted_vendor}
                          </p>
                        )}

                        {document.extracted_amount && (
                          <p>
                            <strong>OCR Amount:</strong> ${document.extracted_amount.toFixed(2)}
                          </p>
                        )}

                        {document.extracted_date && (
                          <p>
                            <strong>OCR Date:</strong> {document.extracted_date}
                          </p>
                        )}

                        <small>
                          Uploaded by {document.uploaded_by || "Unknown"} on{" "}
                          {new Date(document.uploaded_at).toLocaleString()}
                        </small>
                      </div>

                      <a
                        className="receipt-link"
                        href={`http://127.0.0.1:8000/uploads/${document.stored_filename}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View File
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-section">
              <h3>Add Comment</h3>

              <form onSubmit={handleAddComment} className="comment-form">
                <input
                  type="text"
                  name="commenter_name"
                  value={commentData.commenter_name}
                  onChange={handleCommentChange}
                  placeholder="Your name"
                />

                <textarea
                  name="message"
                  value={commentData.message}
                  onChange={handleCommentChange}
                  placeholder="Add a clarification, missing document note, or packet handoff update..."
                  rows="3"
                />

                <button type="submit" disabled={commentSubmitting}>
                  {commentSubmitting ? "Adding..." : "Add Comment"}
                </button>
              </form>
            </div>

            <div className="modal-section two-column">
              <div>
                <h3>Comments</h3>

                {expense.comments.length === 0 ? (
                  <p>No comments yet.</p>
                ) : (
                  <div className="activity-list">
                    {expense.comments.map((comment) => (
                      <div key={comment.id} className="activity-item">
                        <strong>{comment.commenter_name}</strong>
                        <p>{comment.message}</p>
                        <small>{new Date(comment.created_at).toLocaleString()}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3>Status History</h3>

                {expense.status_history.length === 0 ? (
                  <p>No status changes yet.</p>
                ) : (
                  <div className="activity-list">
                    {expense.status_history.map((item) => (
                      <div key={item.id} className="activity-item">
                        <strong>{item.changed_by}</strong>
                        <p>
                          Changed status from <b>{item.old_status}</b> to <b>{item.new_status}</b>
                        </p>
                        <small>{new Date(item.created_at).toLocaleString()}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ExpenseDetailsModal;
