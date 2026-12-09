import { useEffect, useState } from "react";
import AdminSidebar from "./AdminSidebar";
import { API_URL, apiFetch } from "../api";
import "./Admin.css";

export default function AdminAuditLog() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiFetch(`${API_URL}/api/admin/audit-log?limit=200`)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "Could not load the audit log.");
        if (!cancelled) setEntries(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load the audit log.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="adm_page">
      <AdminSidebar />
      <main className="adm_main">
        <p className="adm_eyebrow">AlumLink Admin</p>
        <h1 className="adm_title">Audit Log</h1>

        {loading && <p className="adm_muted">Loading audit entries...</p>}
        {error && <p className="adm_error">{error}</p>}
        {!loading && !error && entries.length === 0 && (
          <p className="adm_muted">No audit entries have been recorded yet.</p>
        )}

        {entries.length > 0 && (
          <section className="adm_card">
            <div style={{ overflowX: "auto" }}>
              <table className="adm_audit_table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id}>
                      <td>{new Date(entry.created_at).toLocaleString()}</td>
                      <td>{entry.actor_email || "System"}</td>
                      <td>{entry.action}</td>
                      <td>
                        {entry.target_type || "-"}
                        {entry.target_id ? ` #${entry.target_id}` : ""}
                      </td>
                      <td>
                        <code>{entry.details ? JSON.stringify(entry.details) : "-"}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
