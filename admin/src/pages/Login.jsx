import { useState } from "react";
import { AlertCircle, Lock, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { signIn, authError, setAuthError, isConfigured } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setAuthError("");
    try {
      await signIn(email, password);
    } catch (err) {
      setAuthError(err?.message || "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F4F2] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] rounded-2xl bg-white border border-[#E6E6E9] shadow-[0_10px_35px_rgba(0,0,0,0.05)] p-8 space-y-6">
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#141416] flex items-center justify-center p-2 mb-4">
            <img src="/achaia.svg" alt="Achaia Labs" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141416]">
            Achaia Admin Console
          </h1>
          <p className="text-sm text-[#71717A]">
            Sign in with your authorized Achaia Labs account to manage job listings, applications, and blog content.
          </p>
        </div>

        {!isConfigured && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Missing <code className="font-mono">VITE_SUPABASE_URL</code> or{" "}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>. Configure{" "}
              <code className="font-mono">admin/.env</code> and restart.
            </span>
          </div>
        )}

        {authError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="text-xs font-medium text-[#52525B] block">
              Email address
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="achaialabs@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416] placeholder-[#A1A1AA] focus:outline-none focus:border-[#141416] focus:ring-2 focus:ring-[#141416]/10"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="text-xs font-medium text-[#52525B] block">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416] placeholder-[#A1A1AA] focus:outline-none focus:border-[#141416] focus:ring-2 focus:ring-[#141416]/10"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#141416] hover:bg-[#27272A] disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Sign in</span>
              </>
            )}
          </button>
        </form>

        <p className="text-[11px] text-[#8E8E93] text-center">
          Protected by Supabase Auth &amp; Row-Level Security. Only allowlisted emails can access this panel.
        </p>
      </div>
    </div>
  );
}

