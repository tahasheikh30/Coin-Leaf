"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AuthCard, { orThrow, useAuthStep } from "@/components/AuthCard";
import { Field } from "@/components/form";
import GoogleButton from "@/components/GoogleButton";
import WarmUp from "@/components/WarmUp";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [info, setInfo] = useState("");
  const { run, busy, error } = useAuthStep();

  const signUp = () =>
    run(async () => {
      setInfo("");
      const options = { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` };
      const { data } = orThrow(await createClient().auth.signUp({ email, password, options }));
      if (!data.session) return setInfo("Check your email to confirm your account, then log in.");
      router.push("/dashboard");
      router.refresh();
      return "leaving";
    });

  return (
    <div className="auth-wrap">
      <WarmUp />
      <AuthCard
        title="Create your account"
        intro="Start tracking your money in a minute."
        error={error}
        info={info}
        accent
        submit={busy ? "Creating..." : "Sign up"}
        disabled={busy}
        onSubmit={signUp}
        links={
          <>
            <GoogleButton />
            <div className="auth-links">
              <span className="muted">Already have an account?</span>
              <Link href="/login">Log in</Link>
            </div>
          </>
        }
      >
        <Field label="Full name">
          <input id="name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email">
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <input id="password" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      </AuthCard>
    </div>
  );
}
