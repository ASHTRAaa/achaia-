import { createContext, useContext, useEffect, useState } from "react";
import { fetchAdminProfile } from "../lib/adminApi";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    if (!supabase) return;

    let mounted = true;

    const verifySession = async (nextSession) => {
      if (!mounted) return;
      if (!nextSession?.user?.email) {
        setSession(null);
        setAdminProfile(null);
        setLoading(false);
        return;
      }

      try {
        const profile = await fetchAdminProfile(nextSession.user.email);
        if (!mounted) return;
        if (!profile) {
          setAuthError(
            `${nextSession.user.email} is not on the admin allowlist. Ask an owner to add it in public.admin_users.`
          );
          await supabase.auth.signOut();
          setSession(null);
          setAdminProfile(null);
        } else {
          setAuthError("");
          setSession(nextSession);
          setAdminProfile(profile);
        }
      } catch (err) {
        if (!mounted) return;
        setAuthError(err?.message || "Failed to verify admin permissions.");
        setSession(null);
        setAdminProfile(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      verifySession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      verifySession(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email, password) => {
    if (!supabase) {
      throw new Error("Supabase environment variables are missing.");
    }
    setAuthError("");
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    setAuthError("");
    await supabase.auth.signOut();
    setSession(null);
    setAdminProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        adminProfile,
        loading,
        authError,
        setAuthError,
        signIn,
        signOut,
        isConfigured: isSupabaseConfigured,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

