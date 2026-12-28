"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import AuthCard, { orThrow, useAuthStep } from "@/components/AuthCard";
import { Field } from "@/components/form";
import { endOtherSessions } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const { run, busy, error } = useAuthStep();

  const save = () =>
    run(async () => {
      orThrow(await createClient().auth.updateUser({ password }));
      // A reset often means someone else had the old password: end every other login. A failure here must not block the person.
      await endOtherSessions().catch(() => false);
      router.push("/dashboard");
      router.refresh();
      return "leaving";
    });

  return (
    <div className="auth-wrap">
      <AuthCard title="Choose a new password" error={error} submit={busy ? "Saving..." : "Update password"} disabled={busy} onSubmit={save}>
        <Field label="New password" className="mt-14">
          <input id="password" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      </AuthCard>
    </div>
  );
}
