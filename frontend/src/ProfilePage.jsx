import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./ProfilePage.css";
import logo from "./assets/wmsu-logo.png";
import { CareerHistory, EducationHistory } from "./HistorySections.jsx";
import AchievementsSection from "./AchievementsSection.jsx";
import { COLLEGES as WMSU_COLLEGES, EMPLOYMENT_STATUSES, employmentLabel } from "./colleges.js";
import { apiFetch, clearSession } from "./api";

// Baseline demonstration profile data if not present in browser storage
const DEFAULT_PROFILE = {
  firstName: "Crimson",
  middleInitial: "A.",
  lastName: "Alumnus",
  alumniId: "WMSU-2022-0482",
  email: "alumni.demo@wmsu.edu.ph",
  phone: "+63 917 555 0192",
  college: "College of Science and Mathematics",
  degree: "Bachelor of Science in Computer Science",
  gradYear: "2022",
  bio: "Proud Crimson graduate actively working in software technology. Dedicated to mentoring undergraduate students, attending annual homecomings, and giving back to the Western Mindanao community.",
  avatarTheme: "crimson",
};

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000";

// Fields the database does not store stay in the browser
const EXTRAS_KEY = "wmsu_profile_extras";

function readExtras() {
  try {
    return JSON.parse(localStorage.getItem(EXTRAS_KEY)) || {};
  } catch {
    return {};
  }
}

// Convert a backend profile into the shape this page uses
function fromApi(data, extras) {
  return {
    ...DEFAULT_PROFILE,
    firstName: data.first_name || "",
    lastName: data.last_name || "",
    email: data.email || "",
    phone: data.phone || "",
    degree: data.program || "",
    gradYear: data.graduation_year ? String(data.graduation_year) : "",
    bio: data.bio || "",
    status: data.status || "pending",
    alumniId: `WMSU-${data.graduation_year || "0000"}-${String(data.id).padStart(4, "0")}`,
    middleInitial: data.middle_name || "",
    college: data.college || "",
    employmentStatus: data.employment_status || "",
    photoUrl: data.photo_url || "",
    rejectionReason: data.rejection_reason || "",
    hasCertificate: !!data.has_certificate,
    avatarTheme: extras.avatarTheme || "crimson",
  };
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("wmsu_user"));
  } catch {
    return null;
  }
}

export default function ProfilePage() {
  const navigate = useNavigate();

  // Hidden file input that the profile picture button clicks
  const photoInputRef = useRef(null);

  // BACKEND CONNECTION POINT:
  // Groupmates: Connect these frontend states to the actual loading,
  // error, and empty responses from the backend when available.
  const [isLoading, setIsLoading] = useState(() => {
    const user = getUser();
    return Boolean(user && user.profile_id);
  });
  const [loadError, setLoadError] = useState(() => {
    const user = getUser();
    return user && !user.profile_id
      ? "Please log out and log in again to load your profile."
      : null;
  });

  // Profile data states
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [draft, setDraft] = useState(DEFAULT_PROFILE);
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);

  // Load the logged-in alumni's profile from the backend
  useEffect(() => {
    const user = getUser();
    if (!user) {
      navigate("/login");
      return;
    }
    if (!user.profile_id) return;

    let cancelled = false;
    apiFetch(`${API_URL}/api/alumni/${user.profile_id}`)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "Failed to load profile.");
        const loaded = fromApi(result.data, readExtras());
        if (!cancelled) {
          setProfile(loaded);
          setDraft(loaded);
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message || "Could not reach the server.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setDraft((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!draft.firstName || !draft.firstName.trim()) {
      newErrors.firstName = "First name is required.";
    }

    if (!draft.lastName || !draft.lastName.trim()) {
      newErrors.lastName = "Last name is required.";
    }

    if (!draft.email || !draft.email.trim()) {
      newErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (draft.phone && !/^[\d\s+\-()]+$/.test(draft.phone)) {
      newErrors.phone = "Please enter a valid contact number format.";
    }

    if (!draft.gradYear) {
      newErrors.gradYear = "Graduation year is required.";
    } else {
      const year = parseInt(draft.gradYear, 10);
      const currentYear = new Date().getFullYear();
      if (isNaN(year) || year < 1940 || year > currentYear + 1) {
        newErrors.gradYear = `Graduation year must be between 1940 and ${currentYear + 1}.`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      setFeedback({
        type: "error",
        message: "Please correct the errors in the form before saving.",
      });
      return;
    }

    const user = getUser();
    if (!user || !user.profile_id) {
      setFeedback({ type: "error", message: "Please log in again to save changes." });
      return;
    }

    try {
      const res = await apiFetch(`${API_URL}/api/alumni/${user.profile_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: draft.firstName.trim(),
          last_name: draft.lastName.trim(),
          middle_name: draft.middleInitial.trim() || null,
          graduation_year: parseInt(draft.gradYear, 10),
          program: draft.degree,
          phone: draft.phone,
          bio: draft.bio,
          college: draft.college || null,
          employment_status: draft.employmentStatus || null,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to save profile.");

      // Keep fields the database does not store in the browser
      const extras = {
        avatarTheme: draft.avatarTheme,
      };
      try {
        localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras));
      } catch {
        // Storage unavailable
      }

      const saved = fromApi(
        {
          ...result.data,
          email: draft.email,
          rejection_reason: profile.rejectionReason,
          has_certificate: profile.hasCertificate,
        },
        extras
      );
      setProfile(saved);
      setDraft(saved);
      setIsEditing(false);
      setFeedback({ type: "success", message: "Profile saved to the database." });
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Could not reach the server." });
    }
  };

  const handleCancel = () => {
    setDraft(profile);
    setErrors({});
    setIsEditing(false);
    setFeedback({
      type: "info",
      message: "Profile editing was cancelled. Unsaved changes were discarded.",
    });
  };

  // Upload a profile photo (the file itself is the request body)
  const handlePhotoChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: "error", message: "That photo is too large. The maximum is 5 MB." });
      return;
    }
    const user = getUser();
    if (!user || !user.profile_id) {
      setFeedback({ type: "error", message: "Please log in again to change your photo." });
      return;
    }
    try {
      const res = await apiFetch(
        `${API_URL}/api/alumni/${user.profile_id}/photo`,
        { method: "POST", body: file }
      );
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Photo upload failed.");
      setProfile((p) => ({ ...p, photoUrl: result.data.photo_url }));
      setDraft((d) => ({ ...d, photoUrl: result.data.photo_url }));
      setFeedback({ type: "success", message: "Profile photo updated." });
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Could not reach the server." });
    }
  };

  // Upload (or replace) the graduation certificate; a rejected profile goes back to pending
  const handleCertificateChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: "error", message: "That file is too large. The maximum is 5 MB." });
      return;
    }
    const user = getUser();
    if (!user || !user.profile_id) {
      setFeedback({ type: "error", message: "Please log in again to upload your certificate." });
      return;
    }
    try {
      const res = await apiFetch(
        `${API_URL}/api/alumni/${user.profile_id}/certificate`,
        { method: "POST", body: file }
      );
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Certificate upload failed.");
      const update = (p) => ({
        ...p,
        hasCertificate: true,
        rejectionReason: "",
        status: p.status === "rejected" ? "pending" : p.status,
      });
      setProfile(update);
      setDraft(update);
      setFeedback({ type: "success", message: "Certificate uploaded. An administrator will review it." });
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Could not reach the server." });
    }
  };

  // BACKEND CONNECTION POINT:
  // Groupmates: Connect logout to the backend session or token
  // invalidation mechanism when implementing authentication.
  const sessionUser = getUser();

  const handleLogout = async () => {
    try {
      await apiFetch(`${API_URL}/api/auth/logout`, { method: "POST" });
    } catch {
      // Clear the local session even if the server is unreachable.
    }
    clearSession();
    navigate("/login");
  };

  // User initials for default avatar display
  const avatarInitials = `${profile.firstName ? profile.firstName[0] : "W"}${
    profile.lastName ? profile.lastName[0] : "A"
  }`.toUpperCase();

  const fullName = `${profile.firstName} ${
    profile.middleInitial ? profile.middleInitial + " " : ""
  }${profile.lastName}`.trim();

  return (
    <div className="profile_page">
      <main className="profile_main">
        {/* Loading / Error States */}
        {isLoading && (
          <div className="profile_feedback_banner info">
            <p>Loading profile information from server...</p>
          </div>
        )}

        {loadError && (
          <div className="profile_feedback_banner error">
            <p>{loadError}</p>
          </div>
        )}

        {/* User Feedback Alert */}
        {feedback && (
          <div
            className={`profile_feedback_banner ${feedback.type}`}
            role="alert"
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              className="feedback_close_btn"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
            >
              &times;
            </button>
          </div>
        )}

        {/* PROFILE HEADER CARD */}
        <section className="profile_header_card">
          <div className="profile_header_left">
            {/* Profile picture with an add/change button */}
            <div className="profile_avatar_wrap">
              <div className={`profile_avatar_circle ${profile.avatarTheme || "crimson"}`}>
                {profile.photoUrl ? (
                  <img
                    src={`${API_URL}${profile.photoUrl}`}
                    alt=""
                    style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
                  />
                ) : (
                  <span>{avatarInitials}</span>
                )}
              </div>

              <button
                type="button"
                className="avatar_camera_btn"
                onClick={() => photoInputRef.current && photoInputRef.current.click()}
                aria-label={profile.photoUrl ? "Change profile photo" : "Add profile photo"}
                title={profile.photoUrl ? "Change photo" : "Add photo"}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </button>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoChange}
                style={{ display: "none" }}
              />
            </div>

            <div className="profile_header_details">
              <div className="profile_title_row">
                <h1 className="profile_user_name">{fullName}</h1>
                {profile.status === "verified" ? (
                  <span className="verified_badge">Verified Alum</span>
                ) : profile.status === "rejected" ? (
                  <span className="verified_badge" style={{ background: "#f8d7da", color: "#842029" }}>
                    Verification Rejected
                  </span>
                ) : (
                  <span className="verified_badge" style={{ background: "#fff3cd", color: "#856404" }}>
                    Pending Verification
                  </span>
                )}
              </div>
              <p className="profile_subtitle">
                {profile.degree} &bull; Batch {profile.gradYear}
              </p>
              <p className="profile_college_name">{profile.college}</p>
              <span className="alumni_id_tag">ID: {profile.alumniId}</span>
            </div>
          </div>

          <div className="profile_header_actions">
            {!isEditing ? (
              <button
                type="button"
                className="profile_btn btn_edit"
                onClick={() => {
                  setIsEditing(true);
                  setDraft(profile);
                  setFeedback(null);
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                Edit Profile
              </button>
            ) : (
              <div className="editing_action_buttons">
                <button
                  type="button"
                  className="profile_btn btn_save"
                  onClick={handleSave}
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  className="profile_btn btn_cancel"
                  onClick={handleCancel}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>

        {/* VERIFICATION NOTICE (only until the account is verified) */}
        {profile.status !== "verified" && !isLoading && !loadError && (
          <div
            className={`profile_feedback_banner ${profile.status === "rejected" ? "error" : "info"}`}
            style={{ display: "block" }}
          >
            {profile.status === "rejected" ? (
              <p>
                <strong>Your verification was rejected.</strong>
                {profile.rejectionReason ? ` Reason: ${profile.rejectionReason}.` : ""} Upload a new
                certificate to ask for another review.
              </p>
            ) : (
              <p>
                <strong>Your account is pending.</strong>{" "}
                {profile.hasCertificate
                  ? "An administrator is reviewing your certificate."
                  : "Upload your graduation certificate so an administrator can verify you."}
              </p>
            )}
            <label style={{ cursor: "pointer", textDecoration: "underline" }}>
              {profile.hasCertificate ? "Replace certificate" : "Upload certificate"} (image or PDF, max 5 MB)
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleCertificateChange}
                style={{ display: "none" }}
              />
            </label>
          </div>
        )}

        {/* PROFILE BODY SECTION */}
        {/* BACKEND CONNECTION POINT:
            Groupmates: Retrieve the authenticated user's profile information
            from the backend for display in this section. */}
        {!isEditing ? (
          /* ================= VIEW PROFILE MODE ================= */
          <div className="profile_view_grid">
            {/* Academic Information Card */}
            <div className="profile_info_card">
              <h2 className="card_heading">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
                Academic Information
              </h2>
              <div className="info_rows">
                <div className="info_row">
                  <span className="info_label">College / Department</span>
                  <span className="info_value">{profile.college || "Not specified"}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Degree Program</span>
                  <span className="info_value">{profile.degree || "Not specified"}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Year Graduated</span>
                  <span className="info_value">{profile.gradYear || "Not specified"}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Employment Status</span>
                  <span className="info_value">{employmentLabel(profile.employmentStatus)}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Alumni Identifier</span>
                  <span className="info_value">{profile.alumniId || "Not specified"}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Alumni Status</span>
                  <span className="info_value badge_active">
                    {profile.status === "verified" ? "Active \u2022 Verified Record" : "Awaiting admin verification"}
                  </span>
                </div>
              </div>
            </div>

            {/* Personal & Contact Details Card */}
            <div className="profile_info_card">
              <h2 className="card_heading">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                Personal &amp; Contact Information
              </h2>
              <div className="info_rows">
                <div className="info_row">
                  <span className="info_label">Full Name</span>
                  <span className="info_value">{fullName}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Email Address</span>
                  <span className="info_value">{profile.email || "Not specified"}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Contact Number</span>
                  <span className="info_value">{profile.phone || "Not specified"}</span>
                </div>
                <div className="info_row">
                  <span className="info_label">Campus Affiliation</span>
                  <span className="info_value">WMSU Main Campus (Baliwasan)</span>
                </div>
              </div>
            </div>

            {/* Professional Summary / Bio Card */}
            <div className="profile_info_card full_width_card">
              <h2 className="card_heading">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
                Professional Summary &amp; Bio
              </h2>
              <p className="bio_text">
                {profile.bio || "No professional summary provided yet. Click 'Edit Profile' to add a short biography."}
              </p>
            </div>
          </div>
        ) : (
          /* ================= EDIT PROFILE MODE ================= */
          <form className="profile_edit_form" onSubmit={handleSave}>
            <div className="form_section_header">
              <h2>Edit Profile Information</h2>
              <p>Update your contact, academic, and biographical information.</p>
            </div>

            <div className="form_grid">
              {/* Name Fields */}
              <div className="form_group">
                <label htmlFor="firstName">
                  First Name <span className="req">*</span>
                </label>
                <input
                  id="firstName"
                  type="text"
                  name="firstName"
                  value={draft.firstName}
                  onChange={handleChange}
                  className={errors.firstName ? "input_error" : ""}
                  placeholder="e.g. Maria"
                />
                {errors.firstName && <span className="field_error">{errors.firstName}</span>}
              </div>

              <div className="form_group initial_group">
                <label htmlFor="middleInitial">M.I.</label>
                <input
                  id="middleInitial"
                  type="text"
                  name="middleInitial"
                  maxLength={4}
                  value={draft.middleInitial}
                  onChange={handleChange}
                  placeholder="e.g. A."
                />
              </div>

              <div className="form_group">
                <label htmlFor="lastName">
                  Last Name <span className="req">*</span>
                </label>
                <input
                  id="lastName"
                  type="text"
                  name="lastName"
                  value={draft.lastName}
                  onChange={handleChange}
                  className={errors.lastName ? "input_error" : ""}
                  placeholder="e.g. Santos"
                />
                {errors.lastName && <span className="field_error">{errors.lastName}</span>}
              </div>

              {/* Alumni ID */}
              <div className="form_group">
                <label htmlFor="alumniId">Student Number / Alumni ID</label>
                <input
                  id="alumniId"
                  type="text"
                  name="alumniId"
                  value={draft.alumniId}
                  readOnly
                />
                <small style={{ color: "#64748b" }}>
                  Alumni identifier generated from your profile record.
                </small>
              </div>

              {/* Email */}
              <div className="form_group">
                <label htmlFor="email">
                  Email Address <span className="req">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  name="email"
                  value={draft.email}
                  readOnly
                  className={errors.email ? "input_error" : ""}
                />
                <small style={{ color: "#64748b" }}>
                  Email is your account identity and cannot be changed here.
                </small>
                {errors.email && <span className="field_error">{errors.email}</span>}
              </div>

              {/* Phone */}
              <div className="form_group">
                <label htmlFor="phone">Contact Number</label>
                <input
                  id="phone"
                  type="tel"
                  name="phone"
                  value={draft.phone}
                  onChange={handleChange}
                  className={errors.phone ? "input_error" : ""}
                  placeholder="e.g. +63 917 123 4567"
                />
                {errors.phone && <span className="field_error">{errors.phone}</span>}
              </div>

              {/* College */}
              <div className="form_group">
                <label htmlFor="college">College / Department</label>
                <select
                  id="college"
                  name="college"
                  value={draft.college}
                  onChange={handleChange}
                >
                  <option value="">Select College</option>
                  {WMSU_COLLEGES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Employment status */}
              <div className="form_group">
                <label htmlFor="employmentStatus">Employment Status</label>
                <select
                  id="employmentStatus"
                  name="employmentStatus"
                  value={draft.employmentStatus}
                  onChange={handleChange}
                >
                  <option value="">Select status</option>
                  {EMPLOYMENT_STATUSES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Degree Program */}
              <div className="form_group">
                <label htmlFor="degree">Degree Program / Course</label>
                <input
                  id="degree"
                  type="text"
                  name="degree"
                  value={draft.degree}
                  onChange={handleChange}
                  placeholder="e.g. Bachelor of Science in Computer Science"
                />
              </div>

              {/* Graduation Year */}
              <div className="form_group">
                <label htmlFor="gradYear">
                  Graduation Year <span className="req">*</span>
                </label>
                <input
                  id="gradYear"
                  type="number"
                  name="gradYear"
                  min="1940"
                  max="2030"
                  value={draft.gradYear}
                  onChange={handleChange}
                  className={errors.gradYear ? "input_error" : ""}
                  placeholder="e.g. 2022"
                />
                {errors.gradYear && <span className="field_error">{errors.gradYear}</span>}
              </div>

              {/* Avatar Preset Theme */}
              <div className="form_group">
                <label htmlFor="avatarTheme">Avatar Accent Color</label>
                <select
                  id="avatarTheme"
                  name="avatarTheme"
                  value={draft.avatarTheme || "crimson"}
                  onChange={handleChange}
                >
                  <option value="crimson">WMSU Crimson Red</option>
                  <option value="navy">Crimson Navy</option>
                  <option value="dark">Deep Crimson Maroon</option>
                </select>
              </div>

              {/* Bio / Professional Summary */}
              <div className="form_group full_width">
                <label htmlFor="bio">Professional Summary / Short Biography</label>
                <textarea
                  id="bio"
                  name="bio"
                  rows="4"
                  value={draft.bio}
                  onChange={handleChange}
                  placeholder="Share a short summary of your current professional work, achievements, and interests..."
                />
                <span className="char_counter">
                  {(draft.bio || "").length} / 500 characters
                </span>
              </div>
            </div>

            <div className="form_actions_bottom">
              <button type="submit" className="profile_btn btn_save">
                Save Changes
              </button>
              <button
                type="button"
                className="profile_btn btn_cancel"
                onClick={handleCancel}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* CAREER AND EDUCATION HISTORY */}
        {sessionUser && sessionUser.profile_id && !isLoading && !loadError && !isEditing && (
          <div style={{ marginTop: 24 }}>
            <CareerHistory profileId={sessionUser.profile_id} canEdit />
            <EducationHistory profileId={sessionUser.profile_id} canEdit />
            <AchievementsSection profileId={sessionUser.profile_id} />
          </div>
        )}

        {/* ACCOUNT SETTINGS / LOGOUT SECTION */}
        <section className="profile_account_section">
          <div className="account_actions_box">
            <div>
              <h3>Account Session</h3>
              <p>Log out of your alumni session on this device.</p>
            </div>
            <button
              type="button"
              className="btn_logout"
              onClick={handleLogout}
            >
              Log Out
            </button>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="profile_footer">
        <div className="profile_footer_inner">
          <div className="footer_brand_small">
            <img src={logo} alt="WMSU Logo" />
            <span>AlumLink &middot; Alumni Engagement &amp; Tracking Platform</span>
          </div>
          <p className="footer_copy">
            &copy; 2026 Western Mindanao State University. Normal Road, Baliwasan, Zamboanga City.
          </p>
        </div>
      </footer>
    </div>
  );
}