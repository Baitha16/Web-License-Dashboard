import { useState } from "react";
import { verifyKey, setApiKey } from "../lib/api";
import { useTheme } from "../lib/theme";
import Icon from "./Icon";

export default function Login({ onLogin }) {
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { dark, toggle } = useTheme();

  const submit = async (e) => {
    e.preventDefault();
    if (!key.trim()) return;
    setLoading(true);
    setError("");
    const ok = await verifyKey(key.trim());
    setLoading(false);
    if (ok) {
      setApiKey(key.trim());
      onLogin();
    } else {
      setError("That admin key is not valid.");
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-3xl"
        style={{ background: "radial-gradient(circle, rgb(var(--c-accent)) 0%, transparent 65%)" }}
      />

      <button
        type="button"
        onClick={toggle}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        className="absolute right-4 top-4 z-10 rounded-lg border border-slate-700/70 p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
      >
        <Icon name={dark ? "sun" : "moon"} size={17} />
      </button>

      <div className="relative z-10 w-full max-w-[400px] animate-fade-up">
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/80 p-8 shadow-float backdrop-blur-xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-xl bg-accent text-accent-ink shadow-accent">
              <Icon name="shield" size={24} strokeWidth={2} />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              License Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Sign in with your admin key to continue
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-3 text-sm text-red-300">
                <Icon name="alert" size={16} className="mt-px" />
                <span>{error}</span>
              </div>
            )}
            <div className="relative">
              <Icon
                name="lock"
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="password"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Admin key"
                aria-label="Admin key"
                autoComplete="current-password"
                className="w-full rounded-control border border-slate-700 bg-slate-800/70 py-3 pl-10 pr-4 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-accent focus:ring-2 focus:ring-accent/25"
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={loading || !key.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-control bg-accent px-4 py-3 text-sm font-semibold text-accent-ink shadow-accent transition-[filter,transform] hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent-ink/30 border-t-accent-ink" />
                  Verifying...
                </>
              ) : (
                <>
                  Continue
                  <Icon name="chevronRight" size={16} />
                </>
              )}
            </button>
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-slate-600">
          License management system · Admin only
        </p>
      </div>
    </div>
  );
}
