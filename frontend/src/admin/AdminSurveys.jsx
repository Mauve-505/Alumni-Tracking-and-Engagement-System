import { useCallback, useEffect, useState } from "react";
import "./Admin.css";
import { apiFetch } from "../api";
import AdminSidebar from "./AdminSidebar";
import ConfirmDialog from "../ConfirmDialog";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000";
const EMPTY_QUESTION = { question_text: "", question_type: "single_choice", options: "", is_required: true };

async function request(path, options) {
  const res = await apiFetch(`${API_URL}${path}`, options);
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "Request failed.");
  return result.data;
}

function answerLabel(value) {
  if (Array.isArray(value)) return value.map(answerLabel).join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value ?? "No answer");
}

export default function AdminSurveys() {
  const [surveys, setSurveys] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("draft");
  const [questions, setQuestions] = useState([{ ...EMPTY_QUESTION }]);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [censusSubmissions, setCensusSubmissions] = useState([]);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState("");

  const loadSurveys = useCallback(async () => {
    const data = await request('/api/surveys');
    return data;
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSurveys()
      .then((data) => {
        if (!cancelled) setSurveys(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load surveys.");
      });
    return () => { cancelled = true; };
  }, [loadSurveys]);

  useEffect(() => {
    let cancelled = false;
    request('/api/admin/census-submissions')
      .then((data) => {
        if (!cancelled) setCensusSubmissions(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load census submissions.");
      });
    return () => { cancelled = true; };
  }, []);

  const updateQuestion = (index, key, value) => {
    setQuestions((items) => items.map((item, i) => i === index ? { ...item, [key]: value } : item));
  };

  const createSurvey = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const cleanQuestions = questions.map((question) => ({
        question_text: question.question_text.trim(),
        question_type: question.question_type,
        options: ["single_choice", "multiple_choice"].includes(question.question_type)
          ? question.options.split(",").map((option) => option.trim()).filter(Boolean)
          : null,
        is_required: question.is_required,
      }));
      if (cleanQuestions.some((question) =>
        !question.question_text ||
        (["single_choice", "multiple_choice"].includes(question.question_type) && (!question.options || question.options.length === 0))
      )) {
        throw new Error("Complete each question and add choices for choice questions.");
      }
      await request("/api/surveys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, status, questions: cleanQuestions }),
      });
      setTitle("");
      setDescription("");
      setStatus("draft");
      setQuestions([{ ...EMPTY_QUESTION }]);
      setMessage("Survey created.");
      setSurveys(await loadSurveys());
    } catch (err) {
      setError(err.message || "Could not create survey.");
    } finally {
      setBusy(false);
    }
  };

  const showResults = async (surveyId) => {
    setError("");
    try {
      setResults(await request(`/api/surveys/${surveyId}/results`));
    } catch (err) {
      setError(err.message || "Could not load results.");
    }
  };

  const reviewCensus = (submission, action) => {
    setReviewNote("");
    setReviewTarget({ submission, action });
  };

  const performCensusReview = async () => {
    if (!reviewTarget) return;
    const { submission, action } = reviewTarget;
    const note = action === "reject" ? reviewNote.trim() : "";
    setReviewTarget(null);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await request(`/api/admin/census-submissions/${submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note: note || undefined }),
      });
      setMessage(`Census submission ${action === "apply" ? "applied to the profile" : "rejected"}.`);
      setCensusSubmissions(await request('/api/admin/census-submissions'));
    } catch (err) {
      setError(err.message || "Could not review the census submission.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm_page">
      <AdminSidebar />
      <main className="adm_main">
        <p className="adm_eyebrow">AlumLink Admin</p>
        <h1 className="adm_title">Surveys &amp; Census</h1>
        {error && <p className="adm_error">{error}</p>}
        {message && <p className="adm_success">{message}</p>}
        <form className="adm_card" onSubmit={createSurvey} style={{ display: "grid", gap: 12, marginBottom: 20 }}>
          <h2>Create a survey</h2>
          <input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Survey title" />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" rows={3} />
          <label>Status{" "}
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">Draft</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </label>
          <h3>Questions</h3>
          {questions.map((question, index) => (
            <div key={index} style={{ border: "1px solid #e7e9ee", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
              <input required value={question.question_text} onChange={(e) => updateQuestion(index, "question_text", e.target.value)} placeholder={`Question ${index + 1}`} />
              <select value={question.question_type} onChange={(e) => updateQuestion(index, "question_type", e.target.value)}>
                <option value="single_choice">Single choice</option>
                <option value="multiple_choice">Multiple choice</option>
                <option value="text">Text</option>
                <option value="rating">Rating</option>
              </select>
              {["single_choice", "multiple_choice"].includes(question.question_type) && (
                <input required value={question.options} onChange={(e) => updateQuestion(index, "options", e.target.value)} placeholder="Choices separated by commas" />
              )}
              <label><input type="checkbox" checked={question.is_required} onChange={(e) => updateQuestion(index, "is_required", e.target.checked)} /> Required</label>
              {questions.length > 1 && <button type="button" className="adm_btn danger" onClick={() => setQuestions((items) => items.filter((_, i) => i !== index))}>Remove question</button>}
            </div>
          ))}
          <div>
            <button type="button" className="adm_btn" onClick={() => setQuestions((items) => [...items, { ...EMPTY_QUESTION }])}>Add question</button>{" "}
            <button type="submit" className="adm_btn primary" disabled={busy}>{busy ? "Creating..." : "Create survey"}</button>
          </div>
        </form>

        <section className="adm_card">
          <h2>Surveys</h2>
          {!surveys.length && <p className="adm_muted">No surveys have been created.</p>}
          <ul className="adm_list">
            {surveys.map((survey) => (
              <li key={survey.id}>
                <strong>{survey.title}</strong>
                <span className="adm_meta">{survey.status} · {survey.question_count} questions · {survey.response_count} responses</span>
                <button className="adm_btn" type="button" onClick={() => showResults(survey.id)}>View results</button>
              </li>
            ))}
          </ul>
        </section>

        {results && (
          <section className="adm_card" style={{ marginTop: 20 }}>
            <h2>{results.survey.title} — Results</h2>
            <p className="adm_muted">{results.response_count} response(s)</p>
            {results.questions.map((question) => {
              const counts = new Map();
              question.answers.forEach((answer) => {
                const values = Array.isArray(answer) ? answer : [answer];
                values.forEach((value) => {
                  const label = answerLabel(value);
                  counts.set(label, (counts.get(label) || 0) + 1);
                });
              });
              const max = Math.max(1, ...counts.values());
              return (
                <div key={question.id} style={{ marginBottom: 20 }}>
                  <h3>{question.question_text}</h3>
                  {counts.size === 0 ? <p className="adm_muted">No answers yet.</p> : [...counts.entries()].map(([label, count]) => (
                    <div className="adm_bar_row" key={label}>
                      <span className="adm_bar_label" style={{ minWidth: 140 }}>{label}</span>
                      <div className="adm_bar_track"><div className="adm_bar_fill" style={{ width: `${(count / max) * 100}%` }} /></div>
                      <span className="adm_bar_count">{count}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </section>
        )}
        <section className="adm_card" style={{ marginTop: 20 }}>
          <h2>Census submissions</h2>
          {!censusSubmissions.length && <p className="adm_muted">No census submissions have been received.</p>}
          <ul className="adm_list">
            {censusSubmissions.map((submission) => (
              <li key={submission.id}>
                <strong>#{submission.id} · {submission.first_name} {submission.last_name}</strong>
                <span className="adm_meta">
                  {submission.email} · {submission.status} · {new Date(submission.created_at).toLocaleString()}
                </span>
                <details>
                  <summary>Submitted data</summary>
                  <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>
                    {JSON.stringify(submission.payload, null, 2)}
                  </pre>
                </details>
                {submission.review_note && (
                  <span className="adm_meta">Review note: {submission.review_note}</span>
                )}
                {submission.status === "pending" && (
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="adm_btn primary" disabled={busy} onClick={() => reviewCensus(submission, "apply")}>
                      Apply to profile
                    </button>{" "}
                    <button type="button" className="adm_btn danger" disabled={busy} onClick={() => reviewCensus(submission, "reject")}>
                      Reject
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <ConfirmDialog
        open={Boolean(reviewTarget)}
        title={reviewTarget?.action === "apply" ? "Apply census to profile?" : "Reject census submission?"}
        message={
          reviewTarget?.action === "apply"
            ? "This will update the alumni profile with the submitted census values."
            : "The submission will be marked rejected. You can add an optional reason."
        }
        confirmLabel={reviewTarget?.action === "apply" ? "Apply" : "Reject"}
        danger={reviewTarget?.action === "reject"}
        onCancel={() => setReviewTarget(null)}
        onConfirm={performCensusReview}
      >
        {reviewTarget?.action === "reject" && (
          <textarea
            rows={3}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Reason for rejection (optional)"
          />
        )}
      </ConfirmDialog>
    </div>
  );
}
