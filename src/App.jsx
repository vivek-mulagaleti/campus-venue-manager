import { useEffect, useState } from "react";
import AuthScreen from "./components/AuthScreen";
import RequesterDashboard from "./pages/RequesterDashboard";
import {
  fetchUserProfile,
  getCurrentSession,
  onAuthStateChange,
  signOut,
} from "./services/authService";
import "./components/styles/AuthScreen.css";

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileRetry, setProfileRetry] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function initSession() {
      const { session: initialSession } = await getCurrentSession();
      if (ignore) return;
      setSession(initialSession);
      setAuthLoading(false);
    }

    initSession();

    // Keep this callback synchronous to avoid Supabase auth lock deadlocks
    const subscription = onAuthStateChange((nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });

    return () => {
      ignore = true;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileLoading(false);
      setProfileError("");
      return;
    }

    let ignore = false;

    async function loadProfile() {
      setProfileLoading(true);
      setProfileError("");

      const { data, error } = await fetchUserProfile(userId);
      if (ignore) return;

      if (error || !data) {
        setProfileError(
          error?.message || "Could not load your account profile."
        );
        setProfile(null);
      } else {
        setProfile(data);
      }
      setProfileLoading(false);
    }

    loadProfile();
    return () => {
      ignore = true;
    };
  }, [userId, profileRetry]);

  async function handleSignOut() {
    await signOut();
  }

  if (authLoading) {
    return (
      <div className="auth-shell">
        <div className="auth-state-card" role="status">
          <p>Checking session...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (profileLoading) {
    return (
      <div className="auth-shell">
        <div className="auth-state-card" role="status">
          <p>Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (profileError || !profile) {
    return (
      <div className="auth-shell">
        <div className="auth-state-card" role="alert">
          <p>{profileError || "Profile record is missing in Supabase."}</p>
          <div className="auth-state-actions">
            <button
              type="button"
              className="auth-secondary-btn"
              onClick={() => setProfileRetry((n) => n + 1)}
            >
              Retry
            </button>
            <button
              type="button"
              className="auth-secondary-btn"
              onClick={handleSignOut}
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <RequesterDashboard
      user={session.user}
      profile={profile}
      onSignOut={handleSignOut}
    />
  );
}

export default App;
