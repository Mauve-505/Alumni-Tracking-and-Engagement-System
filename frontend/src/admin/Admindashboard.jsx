import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

import "./Admin.css";
import { COLLEGES, employmentLabel } from "../colleges.js";
import { apiFetch } from "../api";
import AdminSidebar from "./AdminSidebar";
import ConfirmDialog from "../ConfirmDialog";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000";

const EMPTY_TEXT = {
  pending: "No profiles are waiting for verification.",
  verified: "No verified alumni yet.",
  rejected: "No rejected profiles.",
};

export default function AdminVerificationPage() {
  const [tab, setTab] = useState("pending"); // "pending" | "verified" | "rejected"
  const [rows, setRows] = useState([]);
  const [loadedKey, setLoadedKey] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [selected, setSelected] = useState([]); // ids ticked for bulk verify
  const [rejectingId, setRejectingId] = useState(null);
  const [reason, setReason] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [nameFilter, setNameFilter] = useState("");
  const [collegeFilter, setCollegeFilter] = useState("");
  const [confirmState, setConfirmState] = useState(null);

  const requestKey = `${tab}|${nameFilter}|${collegeFilter}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;

    const params = new URLSearchParams();
    if (nameFilter.trim()) params.set("name", nameFilter.trim());
    if (collegeFilter) params.set("college", collegeFilter);
    const url = tab === "pending"
      ? `${API_URL}/api/admin/pending?${params}`
      : `${API_URL}/api/alumni?${params}&status=${tab}`;

    apiFetch(url)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "Failed to load alumni.");
        if (!cancelled) setRows(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not reach the server.");
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, nameFilter, collegeFilter, requestKey]);

  const switchTab = (next) => {
    setTab(next);
    setMessage(null);
    setError(null);
    setSelected([]);
    setRejectingId(null);
  };

  const changeNameFilter = (value) => {
    setNameFilter(value);
    setError(null);
    setSelected([]);
    setRejectingId(null);
  };

  const changeCollegeFilter = (value) => {
    setCollegeFilter(value);
    setError(null);
    setSelected([]);
    setRejectingId(null);
  };

  const changeStatus = (alum, status, why) => {
    const action =
      status === "verified" ? "Verify" : status === "rejected" ? "Reject" : "Revoke verification for";
    setConfirmState({
      title: `${action} alumni?`,
      message: `${action} ${alum.first_name} ${alum.last_name}?`,
      confirmLabel: action,
      danger: status !== "verified",
      onConfirm: () => performStatusChange(alum, status, why),
    });
  };

  const performStatusChange = async (alum, status, why) => {
    setBusyId(alum.id);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch(`${API_URL}/api/alumni/${alum.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reason: why }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update status.");

      setRows((prev) => prev.filter((r) => r.id !== alum.id));
      setSelected((prev) => prev.filter((id) => id !== alum.id));
      setRejectingId(null);
      setReason("");
      const name = `${alum.first_name} ${alum.last_name}`;
      setMessage(
        status === "verified"
          ? `${name} is now verified.`
          : status === "rejected"
          ? `${name} was rejected.`
          : `${name} was set back to pending.`
      );
    } catch (err) {
      setError(err.message || "Could not reach the server.");
    } finally {
      setBusyId(null);
    }
  };

  const toggleSelected = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    setSelected((prev) => (prev.length === rows.length ? [] : rows.map((r) => r.id)));
  };

  const verifySelected = () => {
    if (selected.length === 0) return;
    setConfirmState({
      title: "Verify selected alumni?",
      message: `Verify ${selected.length} selected profile(s)?`,
      confirmLabel: "Verify",
      onConfirm: () => performBulkVerify(),
    });
  };

  const performBulkVerify = async () => {
    setBulkBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch(`${API_URL}/api/admin/verify-bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Bulk verify failed.");
      const done = result.data.ids;
      setRows((prev) => prev.filter((r) => !done.includes(r.id)));
      setSelected([]);
      setMessage(`${result.data.verified} profile(s) verified.`);
    } catch (err) {
      setError(err.message || "Could not reach the server.");
    } finally {
      setBulkBusy(false);
    }
  };

  // The certificate is private, so it is fetched with the admin session and opened as a temporary blob
  const viewCertificate = async (alum) => {
    const tabWindow = window.open("", "_blank");
    setError(null);
    try {
      const res = await apiFetch(`${API_URL}/api/alumni/${alum.id}/certificate`);
      if (!res.ok) {
        let msg = "Could not load the certificate.";
        try {
          msg = (await res.json()).error || msg;
        } catch {
          // keep default
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (tabWindow) {
        tabWindow.location = url;
      } else {
        window.location = url;
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      if (tabWindow) tabWindow.close();
      setError(err.message || "Could not reach the server.");
    }
  };

  return (
    <div className="adm_page">
      <AdminSidebar />
      <main className="adm_main">
        <p className="adm_eyebrow">AlumLink Admin</p>
        <h1 className="adm_title">Alumni Verification</h1>

        <div className="adm_switch">
          {["pending", "verified", "rejected"].map((t) => (
            <button key={t} type="button" className={tab === t ? "active" : ""} onClick={() => switchTab(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
          <input
            type="search"
            value={nameFilter}
            onChange={(e) => changeNameFilter(e.target.value)}
            placeholder="Filter by name"
            aria-label="Filter alumni by name"
          />
          <select value={collegeFilter} onChange={(e) => changeCollegeFilter(e.target.value)} aria-label="Filter by college">
            <option value="">All colleges</option>
            {COLLEGES.map((college) => <option key={college} value={college}>{college}</option>)}
          </select>
        </div>

        {message && <p className="adm_success">{message}</p>}
        {error && <p className="adm_error">{error}</p>}
        {loading && <p className="adm_muted">Loading...</p>}
        {!loading && !error && rows.length === 0 && <p className="adm_muted">{EMPTY_TEXT[tab]}</p>}

        {tab === "pending" && rows.length > 0 && (
          <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "8px 0" }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="checkbox" checked={selected.length === rows.length} onChange={toggleAll} />
              Select all
            </label>
            <button
              type="button"
              className="adm_btn primary"
              disabled={selected.length === 0 || bulkBusy}
              onClick={verifySelected}
            >
              {bulkBusy ? "Verifying..." : `Verify selected (${selected.length})`}
            </button>
          </div>
        )}

        <div className="adm_rows">
          {rows.map((a) => (
            <div key={a.id} className="adm_row" style={{ flexWrap: "wrap" }}>
              {tab === "pending" && (
                <input
                  type="checkbox"
                  checked={selected.includes(a.id)}
                  onChange={() => toggleSelected(a.id)}
                  aria-label={`Select ${a.first_name} ${a.last_name}`}
                />
              )}
              <div className="adm_row_info" style={{ flex: 1, textAlign: "left" }}>
                <strong>
                  {a.first_name} {a.last_name}
                </strong>
                <span className="adm_meta">
                  {[
                    a.email,
                    a.college,
                    a.program,
                    a.graduation_year && `Batch ${a.graduation_year}`,
                    a.employment_status && employmentLabel(a.employment_status),
                  ]
                    .filter(Boolean)
                    .join(" • ") || "No details yet"}
                </span>
                {tab === "pending" && (
                  <span className="adm_meta">
                    {a.has_certificate ? "Certificate uploaded" : "No certificate uploaded yet"}
                  </span>
                )}
                {tab === "pending" && a.created_at && (
                  <span className="adm_meta">
                    Waiting {a.days_waiting} day(s)
                  </span>
                )}
              </div>
              <div className="adm_row_actions">
                <Link to={`/alumni/${a.id}`} className="adm_btn">
                  View
                </Link>
                {(tab !== "pending" || a.has_certificate) && (
                  <button type="button" className="adm_btn" onClick={() => viewCertificate(a)}>
                    Certificate
                  </button>
                )}
                {tab === "pending" && (
                  <>
                    <button
                      type="button"
                      className="adm_btn primary"
                      disabled={busyId === a.id}
                      onClick={() => changeStatus(a, "verified")}
                    >
                      {busyId === a.id ? "Saving..." : "Verify"}
                    </button>
                    <button
                      type="button"
                      className="adm_btn danger"
                      disabled={busyId === a.id}
                      onClick={() => {
                        setRejectingId(rejectingId === a.id ? null : a.id);
                        setReason("");
                      }}
                    >
                      Reject
                    </button>
                  </>
                )}
                {tab === "verified" && (
                  <button
                    type="button"
                    className="adm_btn danger"
                    disabled={busyId === a.id}
                    onClick={() => changeStatus(a, "pending")}
                  >
                    {busyId === a.id ? "Saving..." : "Revoke"}
                  </button>
                )}
                {tab === "rejected" && (
                  <button
                    type="button"
                    className="adm_btn primary"
                    disabled={busyId === a.id}
                    onClick={() => changeStatus(a, "verified")}
                  >
                    {busyId === a.id ? "Saving..." : "Verify"}
                  </button>
                )}
              </div>

              {rejectingId === a.id && (
                <div style={{ flexBasis: "100%", display: "flex", gap: 8, marginTop: 8 }}>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason for rejecting (required)"
                    maxLength={500}
                    style={{ flex: 1, padding: "6px 10px" }}
                  />
                  <button
                    type="button"
                    className="adm_btn danger"
                    disabled={!reason.trim() || busyId === a.id}
                    onClick={() => changeStatus(a, "rejected", reason.trim())}
                  >
                    Confirm reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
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