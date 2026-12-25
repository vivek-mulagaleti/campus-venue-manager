import { supabase } from "../lib/supabaseClient";

export function getAuthErrorMessage(error) {
  if (!error) return "Authentication failed. Please try again.";
  const msg = String(error.message || "").toLowerCase();

  if (msg.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }
  if (msg.includes("email not confirmed")) {
    return "Please confirm your email address before signing in.";
  }
  if (msg.includes("user already registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (msg.includes("password")) {
    return error.message;
  }
  return error.message || "Authentication failed. Please try again.";
}

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) return { session: null, error };
  return { session: data.session, error: null };
}

export function onAuthStateChange(callback) {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return subscription;
}

export async function signInWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { data: null, error };
  return { data, error: null };
}

export async function signUpWithEmail({ email, password, fullName }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  });
  if (error) return { data: null, error };
  return { data, error: null };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  return { error };
}

export async function fetchUserProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", userId)
    .single();

  if (error) return { data: null, error };

  return {
    data: {
      id: data.id,
      fullName: data.full_name || "Campus User",
      role: data.role,
    },
    error: null,
  };
}
