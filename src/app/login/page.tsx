"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AuthCard, { orThrow, useAuthStep } from "@/components/AuthCard";
import { Field } from "@/components/form";
import GoogleButton from "@/components/GoogleButton";
import WarmUp from "@/components/WarmUp";
import { needsSecondStep, safeNext } from "@/lib/mfa";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { run, busy, error } = useAuthStep();

  const logIn = () =>
    run(async () => {
      const { auth } = createClient();
      orThrow(await auth.signInWithPassword({ email, password }));
      // Only ever go to a page inside this app.
      const next = safeNext(new URLSearchParams(window.location.search).get("next"));
      // With two-step sign-in on, the code comes next and then the page they asked for.
      router.push((await needsSecondStep(auth)) ? `/verify?next=${encodeURIComponent(next)}` : next);
      router.refresh();
      return "leaving";
    });

  return (
    <div className="auth-wrap">
      <WarmUp />
      <AuthCard
        title="Welcome back"
        intro="Log in to see your dashboard."
        error={error}
        submit={busy ? "Logging in..." : "Log in"}
        disabled={busy}
        onSubmit={logIn}
        links={
          <>
            <GoogleButton />
            <div className="auth-links">
              <Link href="/forgot-password">Forgot password?</Link>
              <Link href="/signup">Create account</Link>
            </div>
          </>
        }
      >
        <Field label="Email">
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      </AuthCard>
    </div>
  );
}
