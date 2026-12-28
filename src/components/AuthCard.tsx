"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Logo from "@/components/Logo";

// The frame every sign-in page shares: logo, title, messages, fields, one button and some links under it.
export default function AuthCard({ title, intro, error, info, submit, accent, disabled, onSubmit, links, children }: { title: string; intro?: string; error: string; info?: string; submit: string; accent?: boolean; disabled?: boolean; onSubmit: () => unknown; links?: ReactNode; children: ReactNode }) {
  function send(e: FormEvent) {
    e.preventDefault();
    void onSubmit();
  }
  return (
    <form className="card auth-card" onSubmit={send}>
      <Logo className="auth-logo" />
      <h1>{title}</h1>
      {intro && <p className="muted mt-0">{intro}</p>}
      {error && <div className="error" role="alert">{error}</div>}
      {info && <div className="success" role="status">{info}</div>}
      {children}
      <button className={`btn ${accent ? "btn-accent" : "btn-primary"} btn-block`} disabled={disabled}>
        {submit}
      </button>
      {links}
    </form>
  );
}

// Runs a sign-in step. The step throws to show a message. It stays busy after success when the page is about to change.
export function useAuthStep() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(step: () => Promise<"leaving" | void>) {
    setBusy(true);
    setError("");
    try {
      if ((await step()) === "leaving") return;
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  return { run, busy, error, setError };
}

// Supabase returns errors instead of throwing them.
export function orThrow<R extends { error: { message: string } | null }>(result: R): R {
  if (result.error) throw new Error(result.error.message);
  return result;
}
