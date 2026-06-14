import { useState } from "react";
import { api } from "../services/api";

const initialFormData = {
  purchase_date: "",
  vendor_name: "",
  amount: "",
  location: "",
  requester_name: "",
  cardholder_name: "",
  department: "",
  budget_code: "",
  event_name: "",
  budget_holder_information: "",
  department_approval: "",
  attendees_required: "Required",
  packet_notes: "",
};

function ExpenseForm({ selectedTeam, onExpenseCreated }) {
  const [formData, setFormData] = useState(initialFormData);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!formData.vendor_name || !formData.amount || !formData.budget_code) {
      setMessage("Vendor, amount, and budget code are required.");
      return;
    }

    try {
      setSubmitting(true);

      await api.post("/expenses/", {
        ...formData,
        amount: Number(formData.amount),
        purchase_date: formData.purchase_date || null,
        location: formData.location || null,
        requester_name: formData.requester_name || null,
        cardholder_name: formData.cardholder_name || null,
        department: selectedTeam,
        event_name: formData.event_name || null,
        budget_holder_information: formData.budget_holder_information || null,
        department_approval: formData.department_approval || null,
        packet_notes: formData.packet_notes || null,
      });

      setMessage("P-card packet created. Add documents from the details view.");
      setFormData(initialFormData);
      onExpenseCreated();
    } catch (error) {
      console.error(error);
      setMessage("Failed to create packet.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">New packet</p>
          <h2>Create {selectedTeam} P-card Packet</h2>
        </div>
      </div>

      {message && <p className="form-message">{message}</p>}

      <form onSubmit={handleSubmit} className="expense-form">
        <div className="form-grid">
          <div className="form-field">
            <label>Purchase Date</label>
            <input
              type="date"
              name="purchase_date"
              value={formData.purchase_date}
              onChange={handleChange}
            />
          </div>

          <div className="form-field">
            <label>Vendor Name *</label>
            <input
              type="text"
              name="vendor_name"
              value={formData.vendor_name}
              onChange={handleChange}
              placeholder="Campus Catering"
            />
          </div>

          <div className="form-field">
            <label>Amount *</label>
            <input
              type="number"
              step="0.01"
              name="amount"
              value={formData.amount}
              onChange={handleChange}
              placeholder="9923.11"
            />
          </div>

          <div className="form-field">
            <label>Location</label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="Room 544"
            />
          </div>

          <div className="form-field">
            <label>Requester</label>
            <input
              type="text"
              name="requester_name"
              value={formData.requester_name}
              onChange={handleChange}
              placeholder="Requester Name"
            />
          </div>

          <div className="form-field">
            <label>Cardholder</label>
            <input
              type="text"
              name="cardholder_name"
              value={formData.cardholder_name}
              onChange={handleChange}
              placeholder="Cardholder Name"
            />
          </div>

          <div className="form-field">
            <label>Team</label>
            <input type="text" value={selectedTeam} readOnly />
          </div>

          <div className="form-field">
            <label>Budget Code *</label>
            <input
              type="text"
              name="budget_code"
              value={formData.budget_code}
              onChange={handleChange}
              placeholder="DEPT-FUND-PROGRAM"
            />
          </div>

          <div className="form-field">
            <label>Event Name / Details</label>
            <input
              type="text"
              name="event_name"
              value={formData.event_name}
              onChange={handleChange}
              placeholder="Faculty meeting lunch"
            />
          </div>

          <div className="form-field">
            <label>Attendees / Invite Required</label>
            <select
              name="attendees_required"
              value={formData.attendees_required}
              onChange={handleChange}
            >
              <option value="Required">Required</option>
              <option value="Not Required">Not Required</option>
            </select>
          </div>

          <div className="form-field">
            <label>Budget Holder Information</label>
            <input
              type="text"
              name="budget_holder_information"
              value={formData.budget_holder_information}
              onChange={handleChange}
              placeholder="Budget holder approval needed"
            />
          </div>

          <div className="form-field">
            <label>Department Approval</label>
            <input
              type="text"
              name="department_approval"
              value={formData.department_approval}
              onChange={handleChange}
              placeholder="Approved by department lead"
            />
          </div>

          <div className="form-field full-width">
            <label>Packet Notes / Folder Path</label>
            <textarea
              name="packet_notes"
              value={formData.packet_notes}
              onChange={handleChange}
              placeholder="Drive folder path, email notes, or missing items"
              rows="3"
            />
          </div>
        </div>

        <button type="submit" disabled={submitting}>
          {submitting ? "Creating..." : "Create Packet"}
        </button>
      </form>
    </section>
  );
}

export default ExpenseForm;
