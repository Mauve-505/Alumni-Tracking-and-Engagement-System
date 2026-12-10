import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./Admin.css";
import { COLLEGES, EMPLOYMENT_STATUSES } from "../colleges.js";
import { apiFetch } from "../api";
import AdminSidebar from "./AdminSidebar";
import ConfirmDialog from "../ConfirmDialog";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000";

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function RecordActions({ record, onEdit, onToggle, onDelete }) {
  return (
    <>
      <button className="adm_btn" type="button" onClick={() => onEdit(record)}>Edit</button>{" "}
      <button className="adm_btn" type="button" onClick={() => onToggle(record)}>
        {record.is_active === false ? "Enable" : "Disable"}
      </button>{" "}
      <button className="adm_btn danger" type="button" onClick={() => onDelete(record)}>Delete</button>{" "}
      <Link className="adm_btn" to={`/alumni/${record.id}`}>View</Link>
    </>
  );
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
  const [confirmState, setConfirmState] = useState(null);

  const loadRecords = useCallback(async () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    const res = await apiFetch(`${API_URL}/api/admin/records?${params}`);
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
    setError("");
    try {
      const res = await apiFetch(`${API_URL}/api/alumni/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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

  const deleteRecord = (record) => {
    setConfirmState({
      title: "Delete alumni account?",
      message: `Permanently delete ${record.first_name} ${record.last_name} and all of their data? This cannot be undone.`,
      confirmLabel: "Delete",
      danger: true,
      onConfirm: () => performDelete(record),
    });
  };

  const performDelete = async (record) => {
    setError("");
    try {
      const res = await apiFetch(`${API_URL}/api/admin/records/${record.id}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to delete record.");
      setMessage("Alumni record and account deleted.");
      setRecords((rows) => rows.filter((row) => row.id !== record.id));
    } catch (err) {
      setError(err.message || "Could not delete record.");
    }
  };

  const toggleAccess = (record) => {
    const disabling = record.is_active;
    setConfirmState({
      title: disabling ? "Disable alumni account?" : "Enable alumni account?",
      message: disabling
        ? `${record.first_name} ${record.last_name} will be signed out and unable to log in until re-enabled. Their data is kept.`
        : `${record.first_name} ${record.last_name} will be able to log in again.`,
      confirmLabel: disabling ? "Disable" : "Enable",
      danger: disabling,
      onConfirm: () => performToggleAccess(record, !record.is_active),
    });
  };

  const performToggleAccess = async (record, active) => {
    setError("");
    try {
      const res = await apiFetch(`${API_URL}/api/admin/records/${record.id}/access`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update account access.");
      setMessage(active ? "Alumni account enabled." : "Alumni account disabled.");
      setRecords(await loadRecords());
    } catch (err) {
      setError(err.message || "Could not update account access.");
    }
  };

  return (
    <div className="adm_page">
      <AdminSidebar />
      <main className="adm_main">
        <p className="adm_eyebrow">AlumLink Admin</p>
        <h1 className="adm_title">Alumni Records</h1>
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
            <>
            <div className="adm_records_table_wrap" style={{ overflowX: "auto" }}>
              <table className="adm_records_table" style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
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
                      <td style={{ padding: 10 }}>
                        {record.status}
                        {record.is_active === false && <span className="adm_pill disabled" style={{ marginLeft: 6 }}>Disabled</span>}
                      </td>
                      <td style={{ padding: 10, whiteSpace: "nowrap" }}>
                        <RecordActions
                          record={record}
                          onEdit={(r) => { setMessage(""); setEditing({ ...r }); }}
                          onToggle={toggleAccess}
                          onDelete={deleteRecord}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="adm_record_cards">
              {records.map((record) => (
                <article className="adm_record_card" key={record.id}>
                  <div className="adm_record_card_head">
                    <strong>{record.first_name} {record.last_name}</strong>
                    <span className={`adm_pill ${record.status}`}>{record.status}</span>
                    {record.is_active === false && <span className="adm_pill disabled">Disabled</span>}
                  </div>
                  <div className="adm_record_card_meta">{record.email}</div>
                  <div className="adm_record_card_meta">
                    {[record.college, record.program, record.graduation_year].filter(Boolean).join(" • ") || "No academic details"}
                  </div>
                  <div className="adm_record_card_actions">
                    <RecordActions
                      record={record}
                      onEdit={(r) => { setMessage(""); setEditing({ ...r }); }}
                      onToggle={toggleAccess}
                      onDelete={deleteRecord}
                    />
                  </div>
                </article>
              ))}
            </div>
            </>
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

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          const action = confirmState?.onConfirm;
          setConfirmState(null);
          if (action) await action();
        }}
      />
    </div>
  );
}
