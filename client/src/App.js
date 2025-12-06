import { useState, useEffect } from "react";
import axios from "axios";
import "./App.css";

const API = "http://localhost:3001";

function App() {
  const [vendors, setVendors] = useState([]);
  const [newVendor, setNewVendor] = useState({ name: "", email: "" });
  const [input, setInput] = useState("");
  const [result, setResult] = useState(null);
  const [selectedVendors, setSelectedVendors] = useState([]);
  const [comparison, setComparison] = useState(null);

  useEffect(() => {
    loadVendors();
  }, []);

  async function loadVendors() {
    const res = await axios.get(`${API}/api/vendors`);
    setVendors(res.data || []);
  }

  function toggleVendor(id, checked) {
    setSelectedVendors(prev =>
      checked ? [...prev, id] : prev.filter(v => v !== id)
    );
  }

  async function addVendor() {
    if (!newVendor.name || !newVendor.email) return;

    await axios.post(`${API}/api/vendors`, newVendor);
    setNewVendor({ name: "", email: "" });
    loadVendors();
  }

  async function handleSubmit() {
    const res = await axios.post(`${API}/api/convert`, { text: input });
    setResult(res.data);
  }

  async function sendRFPEmails() {
    const res = await axios.post(`${API}/api/send-rfp`, {
      vendorIds: selectedVendors,
      rfpData: result
    });

    alert(res.data.message);
  }

  async function compareProposals() {
    const res = await axios.get(`${API}/compare?subject=RFP`);
    setComparison(res.data || null);
  }

  return (
    <div className="app-container">
      <h1 className="title">📦 Vendor Management System</h1>
      <section className="card">
        <h2>RFP Natural Language → JSON</h2>
        <textarea
          rows={6}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Describe your procurement need..."
        />

        <button className="btn primary" onClick={handleSubmit}>
          Convert
        </button>

        {result && <pre className="json">{JSON.stringify(result, null, 2)}</pre>}
      </section>

      {comparison && (
        <section className="card highlight">
          <h3>🏆 Recommended Vendor</h3>

          <p><strong>Winner:</strong> {comparison.bestVendor}</p>
          <p><strong>Reason:</strong> {comparison.reason}</p>

          <h4>📊 Vendor Scorecard</h4>
          <ul>
            {(comparison.scoreCard || []).map((v, index) => (
              <li key={index} className="score-item">
                <strong>{v.vendor}</strong> — Score: {v.score}
                {v.strengths?.length > 0 && (
                  <p><strong>Strengths:</strong> {v.strengths.join(", ")}</p>
                )}
                {v.weaknesses?.length > 0 && (
                  <p><strong>Weaknesses:</strong> {v.weaknesses.join(", ")}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>Add Vendor</h2>
        <div className="input-group">
          <input
            value={newVendor.name}
            onChange={e => setNewVendor({ ...newVendor, name: e.target.value })}
            placeholder="Vendor name"
          />
          <input
            value={newVendor.email}
            onChange={e => setNewVendor({ ...newVendor, email: e.target.value })}
            placeholder="Vendor email"
          />
          <button className="btn primary" onClick={addVendor}>
            Add Vendor
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Select Vendors to Send RFP</h3>
        {vendors?.map(v => (
          <label key={v.id} className="checkbox">
            <input
              type="checkbox"
              onChange={e => toggleVendor(v.id, e.target.checked)}
            />
            {v.name} ({v.email})
          </label>
        ))}

        <button
          className="btn success"
          onClick={sendRFPEmails}
          disabled={!result || selectedVendors.length === 0}
        >
          Send RFP to Selected Vendors
        </button>

        <button className="btn outline" onClick={compareProposals}>
          Compare Proposals
        </button>
      </section>

      
    </div>
  );
}

export default App;
