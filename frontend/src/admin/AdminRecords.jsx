import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./Admin.css";
import { COLLEGES, EMPLOYMENT_STATUSES } from "../colleges.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("wmsu_user"));
  } catch {
    return null;
  }
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export default function AdminRecords() {
  const [filters, setFilters] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return { search: "", college: params.get("college") || "", status: "", employment_status: params.get("employment_status") || "" };
  });
  const [records, setRecords] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const loadRecords = useCallback(async () => {
    const user = getUser();
    const params = new URLSearchParams({ requester_id: user.id });
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    const res = await fetch(`${API_URL}/api/admin/records?${params}`);
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || "Failed to load alumni records.");
    return result.data;
  }, [filters]);

  useEffect(() => {
    let cancelled = false;
    loadRecords()
      .then((data) => {
        if (!cancelled) {
          setRecords(data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not reach the server.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [loadRecords]);

  const exportCsv = () => {
    const columns = ["id", "first_name", "last_name", "email", "college", "program", "graduation_year", "employment_status", "status"];
    const csv = [columns.join(","), ...records.map((record) => columns.map((column) => csvCell(record[column])).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "alumni-records.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    const user = getUser();
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/alumni/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requester_id: user.id,
          first_name: editing.first_name,
          last_name: editing.last_name,
          college: editing.college || null,
          program: editing.program || null,
          graduation_year: editing.graduation_year ? Number(editing.graduation_year) : null,
          employment_status: editing.employment_status || null,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update record.");
      setMessage("Alumni record updated.");
      setEditing(null);
      setRecords(await loadRecords());
    } catch (err) {
      setError(err.message || "Could not update record.");
    }
  };

  const deleteRecord = async (record) => {
    if (!window.confirm(`Permanently delete ${record.first_name} ${record.last_name} and their account?`)) return;
    const user = getUser();
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/admin/records/${record.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requester_id: user.id }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to delete record.");
      setMessage("Alumni record and account deleted.");
      setRecords((rows) => rows.filter((row) => row.id !== record.id));
    } catch (err) {
      setError(err.message || "Could not delete record.");
    }
  };

  return (
    <div className="adm_page">
      <main className="adm_main">
        <p className="adm_eyebrow">Admin</p>
        <h1 className="adm_title">Alumni Records</h1>
        <nav className="adm_tabs">
          <Link to="/admin" className="adm_tab">Dashboard</Link>
          <Link to="/admin/content" className="adm_tab">Content Management</Link>
          <Link to="/admin/verification" className="adm_tab">Verification</Link>
          <Link to="/admin/records" className="adm_tab active">Alumni Records</Link>
          <Link to="/admin/surveys" className="adm_tab">Surveys</Link>
        </nav>
        <section className="adm_card">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
            <input placeholder="Search name or email" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
            <select value={filters.college} onChange={(e) => setFilters({ ...filters, college: e.target.value })}>
              <option value="">All colleges</option>
              <option value="__unspecified__">Not specified</option>
              {COLLEGES.map((college) => <option key={college} value={college}>{college}</option>)}
            </select>
            <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">All verification statuses</option>
              {["pending", "verified", "rejected"].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={filters.employment_status} onChange={(e) => setFilters({ ...filters, employment_status: e.target.value })}>
              <option value="">All employment statuses</option>
              <option value="__unspecified__">Not specified</option>
              {EMPLOYMENT_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </select>
            <button type="button" className="adm_btn primary" onClick={exportCsv} disabled={!records.length}>Export CSV</button>
          </div>
          {message && <p className="adm_success">{message}</p>}
          {error && <p className="adm_error">{error}</p>}
          {loading && <p className="adm_muted">Loading records...</p>}
          {!loading && !records.length && <p className="adm_muted">No records match these filters.</p>}
          {!loading && records.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead><tr>{["Name", "Email", "College", "Program", "Batch", "Employment", "Status", "Actions"].map((heading) => <th key={heading} style={{ padding: 10 }}>{heading}</th>)}</tr></thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record.id} style={{ borderTop: "1px solid #e7e9ee" }}>
                      <td style={{ padding: 10 }}>{record.first_name} {record.last_name}</td>
                      <td style={{ padding: 10 }}>{record.email}</td>
                      <td style={{ padding: 10 }}>{record.college || "—"}</td>
                      <td style={{ padding: 10 }}>{record.program || "—"}</td>
                      <td style={{ padding: 10 }}>{record.graduation_year || "—"}</td>
                      <td style={{ padding: 10 }}>{record.employment_status || "—"}</td>
                      <td style={{ padding: 10 }}>{record.status}</td>
                      <td style={{ padding: 10, whiteSpace: "nowrap" }}>
                        <button className="adm_btn" type="button" onClick={() => { setMessage(""); setEditing({ ...record }); }}>Edit</button>{" "}
                        <button className="adm_btn danger" type="button" onClick={() => deleteRecord(record)}>Delete</button>{" "}
                        <Link className="adm_btn" to={`/alumni/${record.id}`}>View</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {editing && (
          <form className="adm_card" style={{ marginTop: 18, display: "grid", gap: 12 }} onSubmit={saveEdit}>
            <h2>Edit {editing.first_name} {editing.last_name}</h2>
            <input aria-label="First name" value={editing.first_name || ""} onChange={(e) => setEditing({ ...editing, first_name: e.target.value })} required />
            <input aria-label="Last name" value={editing.last_name || ""} onChange={(e) => setEditing({ ...editing, last_name: e.target.value })} required />
            <select aria-label="College" value={editing.college || ""} onChange={(e) => setEditing({ ...editing, college: e.target.value })}>
              <option value="">Not specified</option>
              {COLLEGES.map((college) => <option key={college} value={college}>{college}</option>)}
            </select>
            <input aria-label="Program" value={editing.program || ""} onChange={(e) => setEditing({ ...editing, program: e.target.value })} placeholder="Program" />
            <input aria-label="Graduation year" type="number" min="1940" max={new Date().getFullYear() + 1} value={editing.graduation_year || ""} onChange={(e) => setEditing({ ...editing, graduation_year: e.target.value })} />
            <select aria-label="Employment status" value={editing.employment_status || ""} onChange={(e) => setEditing({ ...editing, employment_status: e.target.value })}>
              <option value="">Not specified</option>
              {EMPLOYMENT_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </select>
            <div><button type="submit" className="adm_btn primary">Save</button>{" "}<button type="button" className="adm_btn" onClick={() => setEditing(null)}>Cancel</button></div>
          </form>
        )}
      </main>
    </div>
  );
}
