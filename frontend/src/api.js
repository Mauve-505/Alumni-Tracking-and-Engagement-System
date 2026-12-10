export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000";

const TOKEN_KEY = "wmsu_token";

export function getSessionUser() {
  try {
    return JSON.parse(localStorage.getItem("wmsu_user"));
  } catch {
    return null;
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveSession(user, token) {
  try {
    localStorage.setItem("wmsu_user", JSON.stringify(user));
    if (token) localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Storage unavailable; the caller will fall back to a fresh login.
  }
}

export function clearSession() {
  try {
    localStorage.removeItem("wmsu_user");
    localStorage.removeItem("wmsu_role");
    localStorage.removeItem("wmsu_token");
    localStorage.removeItem("wmsu_demo_admin");
    sessionStorage.removeItem("wmsu_token");
    sessionStorage.removeItem("wmsu_register");
  } catch {
    // Storage unavailable
  }
}

// Attaches the signed session token to API calls. Raw file bodies are
// preserved; only the Authorization header is added.
export async function apiFetch(input, options = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...options, headers });
}

export async function apiRequest(path, options = {}) {
  const response = await apiFetch(`${API_URL}${path}`, options);
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }
  if (!response.ok) throw new Error(result.error || "Request failed.");
  return result.data;
}

// Turns raw browser/network failures into a message users can understand.
export function friendlyErrorMessage(err, fallback = "Something went wrong.") {
  const message = err?.message || fallback;
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return "Unable to reach the server. Please check your connection and try again.";
  }
  return message;
}
