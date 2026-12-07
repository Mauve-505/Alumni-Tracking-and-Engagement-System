import { useState } from "react";
import { Link } from "react-router-dom";
import "./Admin.css";
import {
  clearActiveSurvey,
  getActiveSurvey,
  getStoredSurveyResponses,
  saveActiveSurvey,
} from "../contentStore.js";
import { EMPLOYMENT_STATUSES } from "../wmsuData.js";

function createQuestion() {
  return {
    id: `question-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    prompt: "",
    type: "text",
    optionsText: "",
    required: false,
  };
}

function getQuestionOptions(question) {
  return question.optionsText
    .split(/\r?\n/)
    .map((option) => option.trim())
    .filter(Boolean);
}

function labelForEmployment(value) {
  return EMPLOYMENT_STATUSES.find((status) => status.value === value)?.label || value || "Not specified";
}

export default function AdminSurveyBuilder() {
  const [savedSurvey, setSavedSurvey] = useState(() => getActiveSurvey());
  const [title, setTitle] = useState(() => savedSurvey?.title || "");
  const [questions, setQuestions] = useState(() =>
    savedSurvey?.questions.map((question) => ({
      ...question,
      optionsText: (question.options || []).join("\n"),
    })) || []
  );
  const [submissions] = useState(getStoredSurveyResponses);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  const surveySubmissions = savedSurvey
    ? submissions.filter((submission) => submission.survey_id === savedSurvey.id)
    : [];
  const employmentCounts = submissions.reduce((counts, submission) => {
    const value = submission.employment_status || "not_specified";
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
  const maxEmploymentCount = Math.max(1, ...Object.values(employmentCounts));

  const updateQuestion = (questionId, key, value) => {
    setQuestions((current) => current.map((question) =>
      question.id === questionId ? { ...question, [key]: value } : question
    ));
  };

  const removeQuestion = (questionId) => {
    setQuestions((current) => current.filter((question) => question.id !== questionId));
  };

  const publishSurvey = (event) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Enter a survey title before publishing.");
      return;
    }
    if (questions.length === 0) {
      setError("Add at least one question before publishing.");
      return;
    }

    const cleanQuestions = [];
    for (const question of questions) {
      const prompt = question.prompt.trim();
      if (!prompt) {
        setError("Every question needs a prompt.");
        return;
      }

      const options = question.type === "single_choice" ? getQuestionOptions(question) : [];
      if (question.type === "single_choice" && new Set(options).size < 2) {
        setError(`Add at least two different choices for “${prompt}”.`);
        return;
      }

      cleanQuestions.push({
        id: question.id,
        prompt,
        type: question.type,
        options,
        required: Boolean(question.required),
      });
    }

    const nextSurvey = {
      id: savedSurvey?.id || `survey-${Date.now()}`,
      title: cleanTitle,
      questions: cleanQuestions,
      updated_at: new Date().toISOString(),
    };

    try {
      saveActiveSurvey(nextSurvey);
      setSavedSurvey(nextSurvey);
      setQuestions(nextSurvey.questions.map((question) => ({
        ...question,
        optionsText: question.options.join("\n"),
      })));
      setMessage("Survey published. Alumni can now answer it from the survey page.");
      setError(null);
    } catch (saveError) {
      setError(saveError.message || "Could not publish the survey.");
      setMessage(null);
    }
  };

  const unpublishSurvey = () => {
    if (!window.confirm("Unpublish the current survey? Existing responses will be kept.")) return;
    try {
      clearActiveSurvey();
      setSavedSurvey(null);
      setTitle("");
      setQuestions([]);
      setMessage("Survey unpublished. Existing responses are unchanged.");
      setError(null);
    } catch (removeError) {
      setError(removeError.message || "Could not unpublish the survey.");
      setMessage(null);
    }
  };

  return (
    <div className="adm_page">
      <main className="adm_main">
        <p className="adm_eyebrow">Admin</p>
        <h1 className="adm_title">Survey Builder &amp; Results</h1>

        <nav className="adm_tabs" aria-label="Admin pages">
          <Link to="/admin" className="adm_tab">Dashboard</Link>
          <Link to="/admin/alumni" className="adm_tab">Alumni Records</Link>
          <Link to="/admin/content" className="adm_tab">Content Management</Link>
          <Link to="/admin/verification" className="adm_tab">Verification</Link>
          <Link to="/admin/surveys" className="adm_tab active">Survey Builder</Link>
        </nav>

        {message && <p className="adm_success" role="status">{message}</p>}
        {error && <p className="adm_error" role="alert">{error}</p>}

        <form className="adm_card adm_survey_builder" onSubmit={publishSurvey}>
          <div className="adm_survey_heading">
            <div>
              <h2>Build an alumni survey</h2>
              <p className="adm_muted">Published questions appear in the existing Alumni Census form.</p>
            </div>
            {savedSurvey && <span className="adm_pill verified">Published</span>}
          </div>

          <label className="adm_survey_title_field">
            Survey title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Alumni Career Development Survey"
              maxLength={120}
              required
            />
          </label>

          <div className="adm_survey_questions">
            {questions.map((question, index) => (
              <fieldset key={question.id} className="adm_survey_question">
                <legend>Question {index + 1}</legend>
                <label>
                  Prompt
                  <input
                    value={question.prompt}
                    onChange={(event) => updateQuestion(question.id, "prompt", event.target.value)}
                    maxLength={240}
                    required
                  />
                </label>
                <label>
                  Answer type
                  <select
                    value={question.type}
                    onChange={(event) => updateQuestion(question.id, "type", event.target.value)}
                  >
                    <option value="text">Short answer</option>
                    <option value="single_choice">Single choice</option>
                  </select>
                </label>
                {question.type === "single_choice" && (
                  <label>
                    Choices (one per line)
                    <textarea
                      rows={4}
                      value={question.optionsText}
                      onChange={(event) => updateQuestion(question.id, "optionsText", event.target.value)}
                      placeholder={"First choice\nSecond choice"}
                    />
                  </label>
                )}
                <div className="adm_survey_question_actions">
                  <label className="adm_survey_required">
                    <input
                      type="checkbox"
                      checked={question.required}
                      onChange={(event) => updateQuestion(question.id, "required", event.target.checked)}
                    />
                    Required
                  </label>
                  <button type="button" className="adm_btn danger" onClick={() => removeQuestion(question.id)}>
                    Remove question
                  </button>
                </div>
              </fieldset>
            ))}
          </div>

          <div className="adm_edit_actions">
            <button type="button" className="adm_btn" onClick={() => setQuestions((current) => [...current, createQuestion()])}>
              Add question
            </button>
            <button type="submit" className="adm_btn primary">Publish survey</button>
            {savedSurvey && (
              <button type="button" className="adm_btn danger" onClick={unpublishSurvey}>
                Unpublish
              </button>
            )}
          </div>
        </form>

        <section className="adm_card adm_survey_results">
          <div className="adm_survey_heading">
            <div>
              <h2>{savedSurvey ? `${savedSurvey.title} results` : "Survey results"}</h2>
              <p className="adm_muted">{surveySubmissions.length} response(s) for the published survey.</p>
            </div>
          </div>

          {!savedSurvey && <p className="adm_muted">Publish a survey to see its question results here.</p>}
          {savedSurvey && surveySubmissions.length === 0 && (
            <p className="adm_muted">No responses to this survey yet.</p>
          )}
          {savedSurvey && surveySubmissions.length > 0 && savedSurvey.questions.map((question) => {
            if (question.type === "single_choice") {
              const counts = question.options.map((option) => ({
                option,
                count: surveySubmissions.filter(
                  (submission) => submission.custom_survey_answers?.[question.id] === option
                ).length,
              }));
              const maxCount = Math.max(1, ...counts.map((item) => item.count));
              return (
                <div className="adm_survey_result" key={question.id}>
                  <h3>{question.prompt}</h3>
                  <div className="adm_bars">
                    {counts.map((item) => (
                      <div className="adm_survey_bar_row" key={item.option}>
                        <span className="adm_bar_label">{item.option}</span>
                        <div className="adm_bar_track">
                          <div className="adm_bar_fill" style={{ width: `${(item.count / maxCount) * 100}%` }} />
                        </div>
                        <span className="adm_bar_count">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            const answers = surveySubmissions
              .map((submission) => submission.custom_survey_answers?.[question.id])
              .filter((answer) => typeof answer === "string" && answer.trim());
            return (
              <div className="adm_survey_result" key={question.id}>
                <h3>{question.prompt}</h3>
                <p className="adm_muted">{answers.length} text response(s)</p>
                {answers.length > 0 && (
                  <ul className="adm_survey_text_answers">
                    {answers.slice(0, 5).map((answer, answerIndex) => <li key={`${question.id}-${answerIndex}`}>{answer}</li>)}
                  </ul>
                )}
              </div>
            );
          })}
        </section>

        <section className="adm_card adm_survey_results">
          <h2>Alumni Census responses by employment status</h2>
          <p className="adm_muted">{submissions.length} census response(s) stored in this browser.</p>
          {submissions.length === 0 ? (
            <p className="adm_muted">No census responses have been submitted yet.</p>
          ) : (
            <div className="adm_bars">
              {Object.entries(employmentCounts).map(([status, count]) => (
                <div className="adm_survey_bar_row" key={status}>
                  <span className="adm_bar_label">{labelForEmployment(status)}</span>
                  <div className="adm_bar_track">
                    <div className="adm_bar_fill" style={{ width: `${(count / maxEmploymentCount) * 100}%` }} />
                  </div>
                  <span className="adm_bar_count">{count}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
