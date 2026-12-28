"use client";

import Link from "next/link";
import { useState } from "react";
import AuthCard, { orThrow, useAuthStep } from "@/components/AuthCard";
import { Field } from "@/components/form";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState("");
  const { run, busy, error } = useAuthStep();

  const sendLink = () =>
    run(async () => {
      setInfo("");
      orThrow(await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=/reset-password` }));
      setInfo("If that email has an account, a reset link is on its way.");
    });

  return (
    <div className="auth-wrap">
      <AuthCard
        title="Reset your password"
        intro="Enter your email and we will send you a reset link."
        error={error}
        info={info}
        submit={busy ? "Sending..." : "Send reset link"}
        disabled={busy}
        onSubmit={sendLink}
        links={
          <div className="auth-links">
            <Link href="/login">Back to log in</Link>
          </div>
        }
      >
        <Field label="Email">
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      </AuthCard>
    </div>
  );
}
