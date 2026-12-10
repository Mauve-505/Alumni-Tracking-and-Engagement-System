import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./AlumniSurveysPage.css";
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
    <div className="surveys-page">
      <div className="surveys-container">
        <h1 className="surveys-title">{id ? survey?.title || "Survey" : "AlumLink Surveys"}</h1>

        {loading && <p className="surveys-muted">Loading...</p>}
        {error && <p className="surveys-error" role="alert">{error}</p>}

        {!id && !loading && surveys.length === 0 && (
          <div className="survey-empty">
            <h2>No open surveys</h2>
            <p>There are no open surveys right now. Check back later for new alumni surveys.</p>
          </div>
        )}

        {!id && surveys.length > 0 && (
          <div className="survey-list">
            {surveys.map((item) => (
              <article key={item.id} className="survey-card">
                <h2>{item.title}</h2>
                {item.description && <p>{item.description}</p>}
                <p className="survey-meta">
                  {item.question_count} question(s)
                  {item.closes_at ? ` · closes ${new Date(item.closes_at).toLocaleDateString()}` : ""}
                </p>
                <Link to={`/surveys/${item.id}`} className="survey-btn">Answer survey</Link>
              </article>
            ))}
          </div>
        )}

        {id && survey && submitted && (
          <div className="survey-success">
            <h2>Response submitted</h2>
            <p>Your answers were saved. Thank you for participating.</p>
            <Link to="/surveys" className="survey-btn">Back to surveys</Link>
          </div>
        )}

        {id && survey && !submitted && (
          <form className="survey-card survey-form" onSubmit={handleSubmit}>
            {survey.description && <p className="survey-description">{survey.description}</p>}

            {survey.questions.map((question) => (
              <fieldset className="survey-question" key={question.id}>
                <legend className="survey-question-title">
                  {question.question_text}
                  {question.is_required && <span className="survey-required"> *</span>}
                </legend>

                {question.question_type === "single_choice" && (
                  <div className="survey-options">
                    {(question.options || []).map((option) => (
                      <label key={option} className="survey-option">
                        <input
                          type="radio"
                          name={`q-${question.id}`}
                          checked={answers[question.id] === option}
                          onChange={() => setAnswer(question.id, option)}
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                )}

                {question.question_type === "multiple_choice" && (
                  <div className="survey-options">
                    {(question.options || []).map((option) => (
                      <label key={option} className="survey-option">
                        <input
                          type="checkbox"
                          checked={(answers[question.id] || []).includes(option)}
                          onChange={() => toggleMultiple(question.id, option)}
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                )}

                {question.question_type === "text" && (
                  <textarea
                    className="survey-input"
                    rows={3}
                    value={answers[question.id] || ""}
                    onChange={(e) => setAnswer(question.id, e.target.value)}
                  />
                )}

                {question.question_type === "rating" && (
                  <select
                    className="survey-input"
                    value={answers[question.id] || ""}
                    onChange={(e) => setAnswer(question.id, e.target.value)}
                  >
                    <option value="">Select a rating</option>
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <option key={rating} value={rating}>{rating}</option>
                    ))}
                  </select>
                )}
              </fieldset>
            ))}

            <button type="submit" className="survey-btn">Submit answers</button>
          </form>
        )}
      </div>
    </div>
  );
}
