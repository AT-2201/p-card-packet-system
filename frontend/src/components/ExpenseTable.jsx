import { useEffect, useState } from "react";
import { api } from "../services/api";
import ExpenseDetailsModal from "./ExpenseDetailsModal";

const STATUS_OPTIONS = [
  "Draft",
  "Missing Docs",
  "Ready for Packet Creation",
  "Packet Created",
  "Sent to Business Office",
  "Complete",
];

function ExpenseTable({ selectedTeam, refreshKey, onStatusUpdated }) {
  const [expenses, setExpenses] = useState([]);
  const [selectedExpenseId, setSelectedExpenseId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [viewMode, setViewMode] = useState("active");

  const [filters, setFilters] = useState({
    vendor_name: "",
    requester_name: "",
    cardholder_name: "",
    status: "",
    budget_code: "",
    min_amount: "",
    max_amount: "",
  });

  const buildQueryParams = () => {
    const params = {};

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== "") {
        params[key] = value;
      }
    });

    return params;
  };

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const response = await api.get("/expenses/", {
        params: {
          ...buildQueryParams(),
          department: selectedTeam,
          include_archived: viewMode === "archive",
        },
      });
      setExpenses(response.data);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Failed to load P-card packets. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (event) => {
    const { name, value } = event.target;

    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleApplyFilters = async (event) => {
    event.preventDefault();

    try {
      setFiltering(true);
      await fetchExpenses();
    } finally {
      setFiltering(false);
    }
  };

  const handleClearFilters = async () => {
    setFilters({
      vendor_name: "",
      requester_name: "",
      cardholder_name: "",
      status: "",
      budget_code: "",
      min_amount: "",
      max_amount: "",
    });
  };

  const handleStatusChange = async (expenseId, newStatus) => {
    try {
      setUpdatingId(expenseId);

      await api.patch(`/expenses/${expenseId}/status`, {
        status: newStatus,
        changed_by: "Packet User",
      });

      await fetchExpenses();
      onStatusUpdated();
    } catch (err) {
      console.error(err);
      alert("Failed to update status. Make sure the new status is different from the current status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteExpense = async (expense) => {
    const confirmed = window.confirm(
      `Delete this ${selectedTeam} packet for ${expense.vendor_name}? This will also remove its uploaded packet files.`
    );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(`/expenses/${expense.id}`);
      await fetchExpenses();
      onStatusUpdated();
    } catch (err) {
      console.error(err);
      alert("Failed to delete packet.");
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [refreshKey, selectedTeam, viewMode]);

  useEffect(() => {
    fetchExpenses();
  }, [filters.status]);

  useEffect(() => {
    const allFiltersCleared = Object.values(filters).every((value) => value === "");

    if (allFiltersCleared) {
      fetchExpenses();
    }
  }, [filters]);

  if (loading) {
    return <p className="panel">Loading P-card packets...</p>;
  }

  if (error) {
    return <p className="error-message">{error}</p>;
  }

  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Work queue</p>
          <h2>{selectedTeam} {viewMode === "archive" ? "Archive" : "P-card Packets"}</h2>
        </div>

        <div className="view-toggle" aria-label="Packet view">
          <button
            type="button"
            className={viewMode === "active" ? "active" : ""}
            onClick={() => setViewMode("active")}
          >
            Active
          </button>
          <button
            type="button"
            className={viewMode === "archive" ? "active" : ""}
            onClick={() => setViewMode("archive")}
          >
            Archive
          </button>
        </div>
      </div>

      <form className="filter-panel" onSubmit={handleApplyFilters}>
        <div className="filter-grid">
          <div className="form-field">
            <label>Vendor</label>
            <input
              type="text"
              name="vendor_name"
              value={filters.vendor_name}
              onChange={handleFilterChange}
              placeholder="Vendor"
            />
          </div>

          <div className="form-field">
            <label>Requester</label>
            <input
              type="text"
              name="requester_name"
              value={filters.requester_name}
              onChange={handleFilterChange}
              placeholder="Requester"
            />
          </div>

          <div className="form-field">
            <label>Cardholder</label>
            <input
              type="text"
              name="cardholder_name"
              value={filters.cardholder_name}
              onChange={handleFilterChange}
              placeholder="Cardholder"
            />
          </div>

          <div className="form-field">
            <label>Status</label>
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label>Budget Code</label>
            <input
              type="text"
              name="budget_code"
              value={filters.budget_code}
              onChange={handleFilterChange}
              placeholder="Budget"
            />
          </div>

          <div className="form-field">
            <label>Min Amount</label>
            <input
              type="number"
              step="0.01"
              name="min_amount"
              value={filters.min_amount}
              onChange={handleFilterChange}
              placeholder="100"
            />
          </div>

          <div className="form-field">
            <label>Max Amount</label>
            <input
              type="number"
              step="0.01"
              name="max_amount"
              value={filters.max_amount}
              onChange={handleFilterChange}
              placeholder="1500"
            />
          </div>
        </div>

        <div className="filter-actions">
          <button type="submit" disabled={filtering}>
            {filtering ? "Applying..." : "Apply Filters"}
          </button>

          <button type="button" className="secondary-button" onClick={handleClearFilters}>
            Clear Filters
          </button>
        </div>
      </form>

      {expenses.length === 0 ? (
        <div className="empty-state">
          <strong>No P-card packets found.</strong>
          <p>
            {viewMode === "archive"
              ? "Packets marked Sent to Business Office or Complete will appear here."
              : `Create a ${selectedTeam} packet first, then use its Upload Files button to attach receipts, attendee lists, invites, approvals, and other packet documents.`}
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="expense-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Vendor</th>
                <th>Amount</th>
                <th>Requester</th>
                <th>Cardholder</th>
                <th>Budget</th>
                <th>Readiness</th>
                <th>Status</th>
                <th>Files</th>
                <th>Delete</th>
              </tr>
            </thead>

            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{expense.purchase_date || "-"}</td>
                  <td>
                    <strong>{expense.vendor_name}</strong>
                    <span>{expense.event_name || expense.location || "No event details yet"}</span>
                    {expense.is_duplicate && (
                      <span className="duplicate-badge">
                        Duplicate entry ({expense.duplicate_count})
                      </span>
                    )}
                  </td>
                  <td>${expense.amount.toFixed(2)}</td>
                  <td>{expense.requester_name || "-"}</td>
                  <td>{expense.cardholder_name || "-"}</td>
                  <td>{expense.budget_code}</td>
                  <td>
                    <div className="readiness">
                      <div className="readiness-bar">
                        <span style={{ width: `${expense.checklist.completion_percent}%` }} />
                      </div>
                      <strong>{expense.checklist.completion_percent}%</strong>
                    </div>
                    <small>
                      {expense.checklist.missing_items.length === 0
                        ? "All required packet items present"
                        : `Missing: ${expense.checklist.missing_items.join(", ")}`}
                    </small>
                  </td>
                  <td>
                    <select
                      value={expense.status}
                      disabled={updatingId === expense.id}
                      onChange={(event) => handleStatusChange(expense.id, event.target.value)}
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                    {updatingId === expense.id && <span className="updating-text"> Updating...</span>}
                  </td>
                  <td>
                    <button className="secondary-button" onClick={() => setSelectedExpenseId(expense.id)}>
                      Upload Files
                    </button>
                    <small>Receipts, invites, attendees, approvals</small>
                  </td>
                  <td>
                    <button className="danger-button" onClick={() => handleDeleteExpense(expense)}>
                      Delete
                    </button>
                    <small>Remove packet and files</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedExpenseId && (
        <ExpenseDetailsModal
          expenseId={selectedExpenseId}
          onClose={() => {
            setSelectedExpenseId(null);
            fetchExpenses();
            onStatusUpdated();
          }}
        />
      )}
    </section>
  );
}

export default ExpenseTable;
