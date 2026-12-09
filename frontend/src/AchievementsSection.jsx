import { useEffect, useState } from "react";
import { API_URL, apiFetch, getSessionUser } from "./api";
import { imageSrc } from "./contentApi";

export default function AchievementsSection({ profileId }) {
  const [achievements, setAchievements] = useState([]);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState({ title: "", description: "", achievement_date: "" });
  const [busy, setBusy] = useState(false);
  const isAdmin = getSessionUser()?.role === "admin";

  useEffect(() => {
    let cancelled = false;
    apiFetch(`${API_URL}/api/achievements?profile_id=${encodeURIComponent(profileId)}`)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "Could not load achievements.");
        if (!cancelled) setAchievements(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load achievements.");
      });
    return () => {
      cancelled = true;
    };
  }, [profileId, version]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`${API_URL}/api/achievements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile_id: Number(profileId),
          title: form.title.trim(),
          description: form.description.trim() || null,
          achievement_date: form.achievement_date || null,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Could not add achievement.");
      setForm({ title: "", description: "", achievement_date: "" });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message || "Could not add achievement.");
    } finally {
      setBusy(false);
    }
  };

  const toggleFeatured = async (item) => {
    setError("");
    try {
      const res = await apiFetch(`${API_URL}/api/achievements/${item.id}/feature`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_featured: !item.is_featured }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Could not update achievement.");
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message || "Could not update achievement.");
    }
  };

  return (
    <section className="profile_info_card full_width_card" style={{ marginTop: 24 }}>
      <h2 className="card_heading">Achievements</h2>
      {error && <p className="field_error">{error}</p>}
      {isAdmin && (
        <form onSubmit={handleCreate} style={{ display: "grid", gap: 8, margin: "12px 0 18px" }}>
          <strong style={{ fontSize: 14 }}>Add an achievement</strong>
          <input
            required
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <textarea
            placeholder="Description"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <input
            type="date"
            value={form.achievement_date}
            onChange={(e) => setForm({ ...form, achievement_date: e.target.value })}
          />
          <button type="submit" disabled={busy}>{busy ? "Saving..." : "Add achievement"}</button>
        </form>
      )}
      {!error && achievements.length === 0 && <p className="bio_text">No achievements have been shared yet.</p>}
      <div style={{ display: "grid", gap: 14 }}>
        {achievements.map((item) => (
          <article key={item.id} style={{ borderBottom: "1px solid #e7e9ee", paddingBottom: 12 }}>
            <h3 style={{ margin: "0 0 4px" }}>
              {item.title} {item.is_featured && <span className="verified_badge">Featured</span>}
            </h3>
            {item.achievement_date && <small>{String(item.achievement_date).slice(0, 10)}</small>}
            {item.description && <p className="bio_text">{item.description}</p>}
            {item.image_url && <img src={imageSrc(item.image_url)} alt="" style={{ maxWidth: "100%", maxHeight: 240, objectFit: "contain" }} />}
            {isAdmin && (
              <button type="button" onClick={() => toggleFeatured(item)} style={{ marginTop: 6 }}>
                {item.is_featured ? "Unfeature" : "Feature"}
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
