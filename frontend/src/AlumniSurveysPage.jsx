import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./AlumniSurvey.css";
import { API_URL, apiFetch, getSessionUser } from "./api";

export default function AlumniSurveysPage() {
  const { id } = useParams();
  const [surveys, setSurveys] = useState([]);
  const [survey, setSurvey] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loadedKey, setLoadedKey] = useState(null);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const key = id || "list";
  const loading = loadedKey !== key;

  useEffect(() => {
    let cancelled = false;
    const path = id ? `/api/surveys/${id}` : "/api/surveys";
    apiFetch(`${API_URL}${path}`)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "Could not load surveys.");
        if (!cancelled) {
          if (id) setSurvey(result.data);
          else setSurveys(result.data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load surveys.");
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [id, key]);

  const setAnswer = (questionId, value) =>
    setAnswers((prev) => ({ ...prev, [questionId]: value }));

  const toggleMultiple = (questionId, option) =>
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? prev[questionId] : [];
      return {
        ...prev,
        [questionId]: current.includes(option)
          ? current.filter((item) => item !== option)
          : [...current, option],
      };
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!getSessionUser()) {
      setError("Please log in to answer this survey.");
      return;
    }
    const missing = survey.questions.find(
      (question) =>
        question.is_required &&
        (answers[question.id] === undefined ||
          answers[question.id] === "" ||
          (Array.isArray(answers[question.id]) && answers[question.id].length === 0))
    );
    if (missing) {
      setError(`Answer required: ${missing.question_text}`);
      return;
    }

    try {
      const res = await apiFetch(`${API_URL}/api/surveys/${id}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Could not submit the survey.");
      setSubmitted(true);
    } catch (err) {
      setError(err.message || "Could not submit the survey.");
    }
  };

  return (
    <div className="census-page survey-list-page">
      <div className="census-container">
        <h1>{id ? survey?.title || "Survey" : "AlumLink Surveys"}</h1>

        {loading && <p>Loading...</p>}
        {error && <p className="census-field-error">{error}</p>}

        {!id && !loading && surveys.length === 0 && (
          <div className="census-card survey-empty-state">
            <h2>No open surveys</h2>
            <p>There are no open surveys right now. Check back later for new alumni surveys.</p>
          </div>
        )}

        {!id && surveys.length > 0 && (
          <div style={{ display: "grid", gap: 16 }}>
            {surveys.map((item) => (
              <article key={item.id} className="census-card" style={{ padding: 20 }}>
                <h2 style={{ marginTop: 0 }}>{item.title}</h2>
                {item.description && <p>{item.description}</p>}
                <p style={{ color: "#64748b", fontSize: 13 }}>
                  {item.question_count} question(s)
                  {item.closes_at ? ` · closes ${new Date(item.closes_at).toLocaleDateString()}` : ""}
                </p>
                <Link to={`/surveys/${item.id}`} className="census-btn-submit" style={{ textDecoration: "none" }}>
                  Answer survey
                </Link>
              </article>
            ))}
          </div>
        )}

        {id && survey && submitted && (
          <div className="census-success-card">
            <h2>Response submitted</h2>
            <p>Your answers were saved. Thank you for participating.</p>
            <Link to="/surveys">Back to surveys</Link>
          </div>
        )}

        {id && survey && !submitted && (
          <form className="census-card" onSubmit={handleSubmit} style={{ padding: 24 }}>
            {survey.description && <p>{survey.description}</p>}
            {survey.questions.map((question) => (
              <div className="census-field" key={question.id} style={{ marginBottom: 18 }}>
                <label style={{ fontWeight: 600 }}>
                  {question.question_text}
                  {question.is_required ? " *" : ""}
                </label>

                {question.question_type === "single_choice" && (
                  <div style={{ display: "grid", gap: 6 }}>
                    {(question.options || []).map((option) => (
                      <label key={option} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input
                          type="radio"
                          name={`q-${question.id}`}
                          checked={answers[question.id] === option}
                          onChange={() => setAnswer(question.id, option)}
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                )}

                {question.question_type === "multiple_choice" && (
                  <div style={{ display: "grid", gap: 6 }}>
                    {(question.options || []).map((option) => (
                      <label key={option} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input
                          type="checkbox"
                          checked={(answers[question.id] || []).includes(option)}
                          onChange={() => toggleMultiple(question.id, option)}
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                )}

                {question.question_type === "text" && (
                  <textarea
                    rows={3}
                    value={answers[question.id] || ""}
                    onChange={(e) => setAnswer(question.id, e.target.value)}
                  />
                )}

                {question.question_type === "rating" && (
                  <select
                    value={answers[question.id] || ""}
                    onChange={(e) => setAnswer(question.id, e.target.value)}
                  >
                    <option value="">Select a rating</option>
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <option key={rating} value={rating}>{rating}</option>
                    ))}
                  </select>
                )}
              </div>
            ))}
            <button type="submit" className="census-btn-submit">Submit answers</button>
          </form>
        )}
      </div>
    </div>
  );
}
