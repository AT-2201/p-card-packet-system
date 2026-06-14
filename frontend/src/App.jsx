import { useState } from "react";
import "./App.css";
import ExpenseForm from "./components/ExpenseForm";
import ExpenseTable from "./components/ExpenseTable";

const TEAMS = ["Events", "Marcomm", "Career Services"];

function App() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedTeam, setSelectedTeam] = useState(TEAMS[0]);

  const handleExpenseCreated = () => {
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <p className="eyebrow">Office aide packet workspace</p>
          <h1>P-Card Packet System</h1>
          <p>
            Keep purchase details, receipts, attendee lists, invites, approvals, and packet notes in one place.
          </p>
        </div>
      </header>

      <nav className="team-tabs" aria-label="Team workspaces">
        {TEAMS.map((team) => (
          <button
            key={team}
            type="button"
            className={selectedTeam === team ? "active" : ""}
            onClick={() => setSelectedTeam(team)}
          >
            {team}
          </button>
        ))}
      </nav>

      <ExpenseForm selectedTeam={selectedTeam} onExpenseCreated={handleExpenseCreated} />
      <ExpenseTable
        selectedTeam={selectedTeam}
        refreshKey={refreshKey}
        onStatusUpdated={handleExpenseCreated}
      />
    </div>
  );
}

export default App;
