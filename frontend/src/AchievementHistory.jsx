import { useState } from "react";
import "./HistorySections.css";

function getStorageKey(profileId) {
  return `wmsu_profile_achievements_${profileId}`;
}

function readAchievements(profileId) {
  const raw = localStorage.getItem(getStorageKey(profileId));
  if (!raw) return [];

  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("Saved achievements have an invalid format.");
  }
  return parsed;
}

function loadAchievements(profileId) {
  try {
    return { achievements: readAchievements(profileId), error: null };
  } catch (loadError) {
    return {
      achievements: [],
      error: loadError.message || "Could not load saved achievements.",
    };
  }
}

export default function AchievementHistory({ profileId }) {
  const [initialState] = useState(() => loadAchievements(profileId));
  const [achievements, setAchievements] = useState(initialState.achievements);
  const [form, setForm] = useState({ title: "", organization: "", year: "", description: "" });
  const [error, setError] = useState(initialState.error);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const saveAchievements = (nextAchievements) => {
    try {
      localStorage.setItem(getStorageKey(profileId), JSON.stringify(nextAchievements));
      setAchievements(nextAchievements);
      setError(null);
      return true;
    } catch {
      setError("Could not save achievements in this browser. Check available storage and try again.");
      return false;
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError("Achievement title is required.");
      return;
    }

    const nextAchievements = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title,
        organization: form.organization.trim(),
        year: form.year.trim(),
        description: form.description.trim(),
      },
      ...achievements,
    ];

    if (saveAchievements(nextAchievements)) {
      setForm({ title: "", organization: "", year: "", description: "" });
    }
  };

  const handleDelete = (achievementId) => {
    const nextAchievements = achievements.filter((item) => item.id !== achievementId);
    saveAchievements(nextAchievements);
  };

  return (
    <section className="hist_card achievement_card">
      <div className="hist_header">
        <div>
          <h2>Achievements</h2>
          <p className="hist_muted">Share awards, certifications, projects, and other milestones.</p>
        </div>
      </div>

      {error && <p className="hist_error" role="alert">{error}</p>}

      {achievements.length === 0 && (
        <p className="hist_muted">No achievements added yet.</p>
      )}

      {achievements.length > 0 && (
        <ul className="hist_list">
          {achievements.map((achievement) => (
            <li key={achievement.id} className="hist_item">
              <div className="hist_item_body">
                <strong>{achievement.title}</strong>
                <div className="hist_meta">
                  {[achievement.organization, achievement.year].filter(Boolean).join(" • ")}
                </div>
                {achievement.description && <p className="achievement_description">{achievement.description}</p>}
              </div>
              <div className="hist_item_actions">
                <button
                  type="button"
                  className="hist_btn hist_btn_danger"
                  onClick={() => handleDelete(achievement.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="hist_form achievement_form" onSubmit={handleSubmit}>
        <div className="hist_field">
          <label htmlFor="achievement-title">Achievement</label>
          <input
            id="achievement-title"
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="e.g. Professional certification"
            maxLength={120}
            required
          />
        </div>
        <div className="hist_field">
          <label htmlFor="achievement-organization">Awarding organization</label>
          <input
            id="achievement-organization"
            name="organization"
            value={form.organization}
            onChange={handleChange}
            placeholder="Optional"
            maxLength={120}
          />
        </div>
        <div className="hist_field">
          <label htmlFor="achievement-year">Year</label>
          <input
            id="achievement-year"
            name="year"
            type="number"
            min="1900"
            max={new Date().getFullYear() + 1}
            value={form.year}
            onChange={handleChange}
            placeholder="Optional"
          />
        </div>
        <div className="hist_field achievement_description_field">
          <label htmlFor="achievement-description">Details</label>
          <textarea
            id="achievement-description"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Optional details"
            maxLength={500}
            rows={3}
          />
        </div>
        <button type="submit" className="hist_btn hist_btn_primary">
          Add achievement
        </button>
      </form>
    </section>
  );
}
