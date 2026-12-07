import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

import "./Admin.css";
import { employmentLabel } from "../colleges.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function getSessionUser() {
  try {
    return JSON.parse(localStorage.getItem("wmsu_user"));
  } catch {
    return null;
  }
}

export default function AdminDashboard() {
  const [sessionUser] = useState(getSessionUser);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(() =>
    sessionUser?.id ? null : "Your admin session is missing. Please log in again."
  );
  const [loading, setLoading] = useState(() => Boolean(sessionUser?.id));
  const [activity, setActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(() => Boolean(sessionUser?.id));
  const [activityError, setActivityError] = useState(() =>
    sessionUser?.id ? null : "Your admin session is missing. Please log in again."
  );

  useEffect(() => {
    let cancelled = false;

    if (!sessionUser?.id) {
      return () => {
        cancelled = true;
      };
    }

    fetch(`${API_URL}/api/admin/dashboard?requester_id=${sessionUser.id}`)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "Failed to load dashboard.");
        if (!cancelled) setStats(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not reach the server.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionUser?.id]);

  useEffect(() => {
    let cancelled = false;

    if (!sessionUser?.id) {
      return () => {
        cancelled = true;
      };
    }

    fetch(`${API_URL}/api/admin/audit-log?requester_id=${sessionUser.id}&limit=10`)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "Failed to load recent activity.");
        if (!Array.isArray(result.data)) throw new Error("The server returned an invalid activity list.");
        if (!cancelled) setActivity(result.data);
      })
      .catch((err) => {
        if (!cancelled) setActivityError(err.message || "Could not reach the server.");
      })
      .finally(() => {
        if (!cancelled) setActivityLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionUser?.id]);

  const maxPerYear = stats ? Math.max(1, ...stats.alumni_per_year.map((y) => y.count)) : 1;

  return (
    <div className="adm_page">
      <main className="adm_main">
        <p className="adm_eyebrow">Admin</p>
        <h1 className="adm_title">Admin Dashboard</h1>

        <nav className="adm_tabs">
          <Link to="/admin" className="adm_tab active">Dashboard</Link>
          <Link to="/admin/alumni" className="adm_tab">Alumni Records</Link>
          <Link to="/admin/content" className="adm_tab">Content Management</Link>
          <Link to="/admin/verification" className="adm_tab">Verification</Link>
          <Link to="/admin/surveys" className="adm_tab">Survey Builder</Link>
        </nav>

        {loading && <p className="adm_muted">Loading dashboard...</p>}
        {error && <p className="adm_error">{error}</p>}

        {stats && (
          <>
            <section className="adm_stats">
              <div className="adm_stat">
                <span>Total Alumni</span>
                <strong>{stats.total_alumni}</strong>
              </div>
              <div className="adm_stat">
                <span>Verified</span>
                <strong>{stats.verified}</strong>
              </div>
              <div className="adm_stat">
                <span>Pending</span>
                <strong>{stats.pending}</strong>
              </div>
              <div className="adm_stat">
                <span>Rejected</span>
                <strong>{stats.rejected ?? 0}</strong>
              </div>
              <div className="adm_stat">
                <span>Employment Rate</span>
                <strong>{stats.employment_rate}%</strong>
              </div>
              <div className="adm_stat">
                <span>Upcoming Events</span>
                <strong>{stats.upcoming_events}</strong>
              </div>
              <div className="adm_stat">
                <span>Posts</span>
                <strong>{stats.total_posts}</strong>
              </div>
            </section>

            <section className="adm_columns">
              <div className="adm_card">
                <h2>Recent registrations</h2>
                {stats.recent_signups.length === 0 ? (
                  <p className="adm_muted">No registrations yet.</p>
                ) : (
                  <ul className="adm_list">
                    {stats.recent_signups.map((a) => (
                      <li key={a.id}>
                        <Link to={`/alumni/${a.id}`}>
                          {a.first_name} {a.last_name}
                        </Link>
                        <span className="adm_meta">
                          {a.program || "No program yet"}
                        </span>
                        <span className={`adm_pill ${a.status}`}>{a.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="adm_card">
                <h2>Quick actions</h2>
                <ul className="adm_links">
                  <li>
                    <Link to="/admin/verification">
                      Review pending profiles
                      {stats.pending > 0 && <span className="adm_count">{stats.pending}</span>}
                    </Link>
                  </li>
                  <li>
                    <Link to="/directory">Open alumni directory</Link>
                  </li>
                </ul>
              </div>
            </section>

            <section className="adm_card">
              <h2>Alumni per graduation year</h2>
              {stats.alumni_per_year.length === 0 ? (
                <p className="adm_muted">No graduation years recorded yet.</p>
              ) : (
                <div className="adm_bars">
                  {stats.alumni_per_year.map((y) => (
                    <div key={y.year} className="adm_bar_row">
                      <span className="adm_bar_label">{y.year}</span>
                      <div className="adm_bar_track">
                        <div className="adm_bar_fill" style={{ width: `${(y.count / maxPerYear) * 100}%` }} />
                      </div>
                      <span className="adm_bar_count">{y.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="adm_card">
              <h2>Alumni by college</h2>
              {!stats.by_college || stats.by_college.length === 0 ? (
                <p className="adm_muted">No alumni yet.</p>
              ) : (
                <div className="adm_bars">
                  {stats.by_college.map((c) => (
                        <Link
                          key={c.college}
                          to={`/admin/alumni?college=${encodeURIComponent(c.college === "Not specified" ? "not_specified" : c.college)}`}
                          className="adm_bar_row adm_bar_link"
                          aria-label={`View ${c.count} alumni from ${c.college}`}
                        >
                      <span className="adm_bar_label" style={{ minWidth: 220 }}>{c.college}</span>
                      <div className="adm_bar_track">
                        <div
                          className="adm_bar_fill"
                          style={{ width: `${(c.count / Math.max(1, ...stats.by_college.map((x) => x.count))) * 100}%` }}
                        />
                      </div>
                      <span className="adm_bar_count">{c.count}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="adm_card">
              <h2>Employment status</h2>
              {!stats.by_employment_status || stats.by_employment_status.length === 0 ? (
                <p className="adm_muted">No alumni yet.</p>
              ) : (
                <div className="adm_bars">
                  {stats.by_employment_status.map((e) => (
                      <Link
                        key={e.employment_status}
                        to={`/admin/alumni?employment=${encodeURIComponent(e.employment_status)}`}
                        className="adm_bar_row adm_bar_link"
                        aria-label={`View ${e.count} alumni with ${e.employment_status === "not_specified" ? "unspecified" : employmentLabel(e.employment_status)} employment status`}
                      >
                      <span className="adm_bar_label" style={{ minWidth: 220 }}>
                        {e.employment_status === "not_specified" ? "Not specified" : employmentLabel(e.employment_status)}
                      </span>
                      <div className="adm_bar_track">
                        <div
                          className="adm_bar_fill"
                          style={{ width: `${(e.count / Math.max(1, ...stats.by_employment_status.map((x) => x.count))) * 100}%` }}
                        />
                      </div>
                      <span className="adm_bar_count">{e.count}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <section className="adm_card adm_activity_card">
          <h2>Recent activity</h2>
          {activityLoading && <p className="adm_muted">Loading activity...</p>}
          {activityError && <p className="adm_error" role="alert">{activityError}</p>}
          {!activityLoading && !activityError && activity.length === 0 && (
            <p className="adm_muted">No recent admin activity.</p>
          )}
          {!activityLoading && !activityError && activity.length > 0 && (
            <ul className="adm_activity_list">
              {activity.map((entry) => (
                <li key={entry.id}>
                  <div>
                    <strong>{String(entry.action || "Admin activity").replace(/_/g, " ")}</strong>
                    <span>
                      {entry.actor_email ? ` by ${entry.actor_email}` : ""}
                      {entry.target_type ? ` · ${entry.target_type}` : ""}
                      {entry.target_id ? ` #${entry.target_id}` : ""}
                    </span>
                  </div>
                  <time dateTime={entry.created_at}>
                    {entry.created_at && Number.isFinite(Date.parse(entry.created_at))
                      ? new Date(entry.created_at).toLocaleString()
                      : "Time unavailable"}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}