import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import "./Admin.css";
import { COLLEGES, employmentLabel } from "../colleges.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const EDITABLE_EMPLOYMENT_STATUSES = ["employed", "self_employed", "unemployed", "further_study"];

function getSessionUser() {
  try {
    return JSON.parse(localStorage.getItem("wmsu_user"));
  } catch {
    return null;
  }
}

function escapeCsv(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function csvValue(record) {
  return [
    record.first_name,
    record.last_name,
    record.college,
    record.program,
    record.graduation_year,
    record.employment_status ? employmentLabel(record.employment_status) : "",
    record.status,
  ];
}

async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export default function AdminAlumniRecords() {
  const [searchParams] = useSearchParams();
  const [sessionUser] = useState(getSessionUser);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(sessionUser?.id));
  const [error, setError] = useState(() =>
    sessionUser?.id ? null : "Your admin session is missing. Please log in again."
  );
  const [message, setMessage] = useState(null);
  const [filters, setFilters] = useState(() => ({
    search: "",
    college: searchParams.get("college") || "",
    status: searchParams.get("status") || "",
    employment: searchParams.get("employment") || "",
  }));
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!sessionUser?.id) {
      return () => {
        cancelled = true;
      };
    }

    fetch(`${API_URL}/api/alumni?requester_id=${encodeURIComponent(sessionUser.id)}`)
      .then(async (response) => {
        const result = await readJsonResponse(response);
        if (!response.ok) throw new Error(result.error || "Failed to load alumni records.");
        if (!Array.isArray(result.data)) throw new Error("The server returned an invalid alumni list.");
        if (!cancelled) {
          setRecords(result.data);
          setError(null);
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message || "Could not reach the server.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionUser?.id]);

  const visibleRecords = records.filter((record) => {
    const fullName = `${record.first_name || ""} ${record.last_name || ""}`.toLowerCase();
    return (
      fullName.includes(filters.search.trim().toLowerCase()) &&
      (!filters.college ||
        (filters.college === "not_specified" ? !record.college : record.college === filters.college)) &&
      (!filters.status || record.status === filters.status) &&
      (!filters.employment || (record.employment_status || "not_specified") === filters.employment)
    );
  });
  const collegeOptions = [...new Set([...COLLEGES, ...records.map((record) => record.college).filter(Boolean)])].sort();
  const employmentOptions = [...new Set([
    ...EDITABLE_EMPLOYMENT_STATUSES,
    ...records.map((record) => record.employment_status).filter((status) => status && status !== "not_specified"),
  ])].sort();

  const startEditing = (record) => {
    setEditing(record);
    setForm({
      first_name: record.first_name || "",
      last_name: record.last_name || "",
      college: record.college || "",
      program: record.program || "",
      graduation_year: record.graduation_year ? String(record.graduation_year) : "",
      phone: record.phone || "",
      employment_status: EDITABLE_EMPLOYMENT_STATUSES.includes(record.employment_status)
        ? record.employment_status
        : "",
    });
    setError(null);
    setMessage(null);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const saveRecord = async (event) => {
    event.preventDefault();
    if (!editing || !form) return;

    if (!sessionUser?.id) {
      setError("Your admin session is missing. Please log in again.");
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${API_URL}/api/alumni/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requester_id: sessionUser.id,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          college: form.college || undefined,
          program: form.program.trim() || undefined,
          graduation_year: form.graduation_year ? Number(form.graduation_year) : undefined,
          phone: form.phone.trim() || undefined,
          employment_status: form.employment_status || undefined,
        }),
      });
      const result = await readJsonResponse(response);
      if (!response.ok) throw new Error(result.error || "Failed to update this alumni record.");

      setRecords((current) => current.map((record) =>
        record.id === editing.id ? { ...record, ...result.data } : record
      ));
      setEditing(null);
      setForm(null);
      setMessage("Alumni record updated.");
    } catch (saveError) {
      setError(saveError.message || "Could not reach the server.");
    } finally {
      setBusy(false);
    }
  };

  const deleteRecord = async (record) => {
    const fullName = `${record.first_name} ${record.last_name}`.trim();
    if (!window.confirm(`Delete ${fullName}'s alumni record? This cannot be undone.`)) return;

    if (!sessionUser?.id) {
      setError("Your admin session is missing. Please log in again.");
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(
        `${API_URL}/api/alumni/${record.id}?requester_id=${encodeURIComponent(sessionUser.id)}`,
        { method: "DELETE" }
      );
      const result = await readJsonResponse(response);
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error("Delete is not available yet: the backend needs a DELETE /api/alumni/:id endpoint.");
        }
        throw new Error(result.error || "Failed to delete this alumni record.");
      }

      setRecords((current) => current.filter((item) => item.id !== record.id));
      setMessage(`${fullName}'s alumni record was deleted.`);
    } catch (deleteError) {
      setError(deleteError.message || "Could not reach the server.");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const header = ["First name", "Last name", "College", "Program", "Graduation year", "Employment status", "Verification status"];
    const csv = [header, ...visibleRecords.map(csvValue)]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `wmsu-alumni-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="adm_page">
      <main className="adm_main">
        <p className="adm_eyebrow">Admin</p>
        <h1 className="adm_title">Alumni Records</h1>

        <nav className="adm_tabs" aria-label="Admin pages">
          <Link to="/admin" className="adm_tab">Dashboard</Link>
          <Link to="/admin/alumni" className="adm_tab active">Alumni Records</Link>
          <Link to="/admin/content" className="adm_tab">Content Management</Link>
          <Link to="/admin/verification" className="adm_tab">Verification</Link>
          <Link to="/admin/surveys" className="adm_tab">Survey Builder</Link>
        </nav>

        <div className="adm_record_toolbar">
          <input
            type="search"
            value={filters.search}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
            placeholder="Search alumni"
            aria-label="Search alumni records"
          />
          <select
            value={filters.college}
            onChange={(event) => setFilters((current) => ({ ...current, college: event.target.value }))}
            aria-label="Filter by college"
          >
            <option value="">All colleges</option>
            <option value="not_specified">Not specified</option>
            {collegeOptions.map((college) => <option key={college} value={college}>{college}</option>)}
          </select>
          <select
            value={filters.status}
            onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
            aria-label="Filter by verification status"
          >
            <option value="">All verification statuses</option>
            {["pending", "verified", "rejected"].map((status) => (
              <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>
            ))}
          </select>
          <select
            value={filters.employment}
            onChange={(event) => setFilters((current) => ({ ...current, employment: event.target.value }))}
            aria-label="Filter by employment status"
          >
            <option value="">All employment statuses</option>
            <option value="not_specified">Not specified</option>
            {employmentOptions.map((status) => (
              <option key={status} value={status}>{employmentLabel(status)}</option>
            ))}
          </select>
          <button type="button" className="adm_btn primary" onClick={exportCsv} disabled={visibleRecords.length === 0}>
            Export CSV ({visibleRecords.length})
          </button>
        </div>

        {message && <p className="adm_success" role="status">{message}</p>}
        {error && <p className="adm_error" role="alert">{error}</p>}

        {editing && form && (
          <form className="adm_card adm_edit_form" onSubmit={saveRecord}>
            <h2>Edit {editing.first_name} {editing.last_name}</h2>
            <div className="adm_edit_grid">
              <label>First name<input name="first_name" value={form.first_name} onChange={handleFormChange} required /></label>
              <label>Last name<input name="last_name" value={form.last_name} onChange={handleFormChange} required /></label>
              <label>College
                <select name="college" value={form.college} onChange={handleFormChange}>
                  <option value="">Do not change</option>
                  {form.college && !COLLEGES.includes(form.college) && <option value={form.college}>{form.college}</option>}
                  {COLLEGES.map((college) => <option key={college} value={college}>{college}</option>)}
                </select>
              </label>
              <label>Program<input name="program" value={form.program} onChange={handleFormChange} /></label>
              <label>Graduation year<input name="graduation_year" type="number" min="1940" max={new Date().getFullYear() + 1} value={form.graduation_year} onChange={handleFormChange} /></label>
              <label>Phone<input name="phone" type="tel" value={form.phone} onChange={handleFormChange} /></label>
              <label>Employment status
                <select name="employment_status" value={form.employment_status} onChange={handleFormChange}>
                  <option value="">Do not change</option>
                  {EDITABLE_EMPLOYMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>{employmentLabel(status)}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="adm_edit_actions">
              <button type="submit" className="adm_btn primary" disabled={busy}>{busy ? "Saving..." : "Save changes"}</button>
              <button type="button" className="adm_btn" onClick={() => { setEditing(null); setForm(null); }} disabled={busy}>Cancel</button>
            </div>
          </form>
        )}

        {loading && <p className="adm_muted">Loading alumni records...</p>}
        {!loading && !error && visibleRecords.length === 0 && <p className="adm_muted">No alumni records match these filters.</p>}

        {!loading && records.length > 0 && (
          <div className="adm_table_wrap">
            <table className="adm_table">
              <thead>
                <tr>
                  <th scope="col">Alumnus</th>
                  <th scope="col">College / Program</th>
                  <th scope="col">Year</th>
                  <th scope="col">Employment</th>
                  <th scope="col">Verification</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <strong>{record.first_name} {record.last_name}</strong>
                      <span className="adm_table_secondary">Profile #{record.id}</span>
                    </td>
                    <td>
                      {record.college || "Not specified"}
                      <span className="adm_table_secondary">{record.program || "No program"}</span>
                    </td>
                    <td>{record.graduation_year || "—"}</td>
                    <td>{record.employment_status ? employmentLabel(record.employment_status) : "Not specified"}</td>
                    <td><span className={`adm_pill ${record.status}`}>{record.status}</span></td>
                    <td>
                      <div className="adm_row_actions">
                        <button type="button" className="adm_btn" onClick={() => startEditing(record)} disabled={busy}>Edit</button>
                        <button type="button" className="adm_btn danger" onClick={() => deleteRecord(record)} disabled={busy}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
