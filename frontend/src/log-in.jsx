import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './log-in.css';
import building from './assets/wmsu-building.png';
import { saveSession, friendlyErrorMessage } from './api';

const API_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

// BACKEND CONNECTION POINT:
// Groupmates: Connect the existing login form to backend
// authentication here. Handle authentication and session creation
// in the backend. Frontend implementation only for this task.
async function loginRequest({ email, password }) {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: email.trim(),
      password,
    }),
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(result.error || 'Login failed.');
  }

  return result.data;
}

const EMPTY_CREDENTIALS = {
  email: '',
  password: '',
};

function App() {
  const [credentials, setCredentials] = useState(EMPTY_CREDENTIALS);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const navigate = useNavigate();

  const updateField = (field) => (e) => {
    setFormError('');
    setCredentials((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isSubmitting) return;

    setIsSubmitting(true);
    setFormError('');

    try {
      const { token, ...sessionUser } = await loginRequest(credentials);

      saveSession(sessionUser, token);

      // Redirect to the Homepage on successful login
      navigate(sessionUser.role === 'admin' ? '/admin' : '/home');
    } catch (err) {
      // Do not redirect when login fails; present inline error feedback
      setFormError(friendlyErrorMessage(err, 'Unable to log in.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="log-in_page">
      <div className="body">
        <div className="banner">
          <img src={building} alt="WMSU Building" />
        </div>

        <form onSubmit={handleSubmit}>
          <div className="login_brand">
            <strong>AlumLink</strong>
            <span>Connecting Alumni, Building Futures.</span>
          </div>
          <p>Welcome back</p>

          <p>Email address:</p>
          <input
            type="email"
            name="email"
            placeholder="Enter your registered email"
            autoComplete="email"
            value={credentials.email}
            onChange={updateField('email')}
            required
          />

          <p>Password:</p>
          <div className="input-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              value={credentials.password}
              onChange={updateField('password')}
              required
            />
            <button
              type="button"
              className="toggle-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          {formError && (
            <div className="login_form_error" role="alert">
              {formError}
            </div>
          )}

          <button
            type="submit"
            className="login_button"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Logging in...' : 'Login'}
          </button>

          <p>Don't have an account yet?</p>

          <button
            type="button"
            className="signup_button"
            onClick={() => navigate('/register')}
          >
            Sign Up
          </button>
        </form>
      </div>
    </div>
  );
}

export default App;
