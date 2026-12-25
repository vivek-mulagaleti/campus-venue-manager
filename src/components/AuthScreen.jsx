import { useState } from "react";
import {
  getAuthErrorMessage,
  signInWithEmail,
  signUpWithEmail,
} from "../services/authService";
import logo from "../assets/logo.jpg";
import "./styles/AuthScreen.css";

function AuthScreen() {
  const [authMode, setAuthMode] = useState("SIGN_IN");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isSignUp = authMode === "SIGN_UP";

  function switchMode(nextMode) {
    setAuthMode(nextMode);
    setError("");
    setNotice("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");
    setNotice("");

    const cleanEmail = email.trim();
    const cleanName = fullName.trim();

    if (isSignUp && !cleanName) {
      setError("Please enter your full name.");
      return;
    }

    if (!cleanEmail || !password) {
      setError("Email and password are required.");
      return;
    }

    if (isSignUp && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const { data, error: signUpError } = await signUpWithEmail({
          email: cleanEmail,
          password,
          fullName: cleanName,
        });

        if (signUpError) {
          setError(getAuthErrorMessage(signUpError));
          return;
        }

        // If email confirmation is turned ON in Supabase, session stays null until clicked
        if (!data?.session) {
          setNotice(
            "Account created. Check your inbox to confirm your email before signing in."
          );
          setAuthMode("SIGN_IN");
          setPassword("");
        }
      } else {
        const { error: signInError } = await signInWithEmail(
          cleanEmail,
          password
        );

        if (signInError) {
          setError(getAuthErrorMessage(signInError));
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">
            <img src={logo} alt="Anurag University" />
          </div>
          <h1 className="auth-title">Campus Venue Bookings</h1>
          <p className="auth-subtitle">
            {isSignUp
              ? "Create an account to request classrooms, labs, and auditoriums."
              : "Sign in to view room availability and manage your requests."}
          </p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={!isSignUp}
            className={`auth-tab ${!isSignUp ? "is-active" : ""}`}
            onClick={() => switchMode("SIGN_IN")}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isSignUp}
            className={`auth-tab ${isSignUp ? "is-active" : ""}`}
            onClick={() => switchMode("SIGN_UP")}
          >
            Create Account
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignUp ? (
            <div className="auth-field">
              <label htmlFor="auth-full-name">Full Name</label>
              <input
                id="auth-full-name"
                type="text"
                autoComplete="name"
                placeholder="e.g., Vivek Mulagaleti"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={isSubmitting}
                required
              />
            </div>
          ) : null}

          <div className="auth-field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="name@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              placeholder={isSignUp ? "At least 6 characters" : "Enter password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          {error ? (
            <div className="auth-notice auth-notice--error" role="alert">
              {error}
            </div>
          ) : null}

          {notice ? (
            <div className="auth-notice auth-notice--info" role="status">
              {notice}
            </div>
          ) : null}

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? isSignUp
                ? "Creating account..."
                : "Signing in..."
              : isSignUp
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>

        <p className="auth-footnote">
          New accounts start as <strong>Requester</strong>. Admin privileges are
          assigned separately in Supabase.
        </p>
      </div>
    </div>
  );
}

export default AuthScreen;
