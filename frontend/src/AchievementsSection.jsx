import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AchievementsSection({ profileId }) {
  const [achievements, setAchievements] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/achievements?profile_id=${encodeURIComponent(profileId)}`)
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
  }, [profileId]);

  return (
    <section className="profile_info_card full_width_card" style={{ marginTop: 24 }}>
      <h2 className="card_heading">Achievements</h2>
      {error && <p className="field_error">{error}</p>}
      {!error && achievements.length === 0 && <p className="bio_text">No achievements have been shared yet.</p>}
      <div style={{ display: "grid", gap: 14 }}>
        {achievements.map((item) => (
          <article key={item.id} style={{ borderBottom: "1px solid #e7e9ee", paddingBottom: 12 }}>
            <h3 style={{ margin: "0 0 4px" }}>
              {item.title} {item.is_featured && <span className="verified_badge">Featured</span>}
            </h3>
            {item.achievement_date && <small>{String(item.achievement_date).slice(0, 10)}</small>}
            {item.description && <p className="bio_text">{item.description}</p>}
            {item.image_url && <img src={`${API_URL}${item.image_url}`} alt="" style={{ maxWidth: "100%", maxHeight: 240, objectFit: "contain" }} />}
          </article>
        ))}
      </div>
    </section>
  );
}
