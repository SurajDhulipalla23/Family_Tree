"use client";

import { useState } from "react";
import { NEXT_COOKIE } from "@/lib/safeNext";
import { createClient } from "@/lib/supabase/client";

function friendly(message: string) {
  if (/rate limit/i.test(message)) return "Too many emails were sent recently. Wait a few minutes and try again.";
  if (/expired|invalid/i.test(message)) return "That code didn't work. Check it, or ask for a new one.";
  return message;
}

export function LoginForm({ next }: { next: string }) {
  const [supabase] = useState(createClient);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    // The email link lands on /auth/confirm, which reads this to know where to go next.
    document.cookie = `${NEXT_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=3600; samesite=lax`;
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm`, shouldCreateUser: true },
    });
    setBusy(false);
    if (error) setError(friendly(error.message));
    else setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) {
      setBusy(false);
      setError(friendly(error.message));
      return;
    }
    window.location.assign(next);
  }

  if (step === "code") {
    return (
      <form onSubmit={verify} className="mt-6 space-y-4">
        <p className="text-sm text-ink-2">
          We sent a code to <strong className="text-ink">{email}</strong>. It can take a minute; check spam too.
        </p>
        <div>
          <label className="label" htmlFor="code">
            Code from the email
          </label>
          <input
            id="code"
            className="field text-center font-mono text-2xl tracking-[0.4em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            maxLength={10}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={busy || code.length < 6}>
          {busy ? "Checking…" : "Sign in"}
        </button>
        <div className="flex justify-between text-sm text-ink-3">
          <button type="button" className="hover:text-ink" onClick={() => setStep("email")}>
            Use a different email
          </button>
          <button type="button" className="hover:text-ink" disabled={busy} onClick={() => sendCode()}>
            Send a new code
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={sendCode} className="mt-6 space-y-4">
      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          className="field py-3"
          autoComplete="email"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </div>
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <button className="btn-primary w-full py-3" disabled={busy}>
        {busy ? "Sending…" : "Email me a code"}
      </button>
    </form>
  );
}
