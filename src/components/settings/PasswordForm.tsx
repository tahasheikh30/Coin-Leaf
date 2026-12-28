"use client";

import { useState } from "react";
import { orThrow, useAuthStep } from "@/components/AuthCard";
import { Field } from "@/components/form";
import CodeField from "@/components/settings/CodeField";
import { SettingGroup } from "@/components/settings/controls";
import { useToast } from "@/components/Toast";
import { confirmIdentity, endOtherSessions } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";

const MIN_LENGTH = 10;
const EMPTY = { current: "", next: "", again: "", code: "" };

export default function PasswordForm({ email, twoStep }: { email: string; twoStep: boolean }) {
  const toast = useToast();
  const [v, setV] = useState(EMPTY);
  const { run, busy, error } = useAuthStep();
  const password = (key: "current" | "next" | "again") => ({
    type: "password",
    autoComplete: key === "current" ? "current-password" : "new-password",
    required: true,
    value: v[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [key]: e.target.value }),
  });

  function change(e: React.FormEvent) {
    e.preventDefault();
    void run(async () => {
      if (v.next.length < MIN_LENGTH) throw new Error(`Use at least ${MIN_LENGTH} characters for the new password`);
      if (v.next !== v.again) throw new Error("The two new passwords do not match");
      await confirmIdentity(email, v.current, v.code, "Your current password is not correct");
      orThrow(await createClient().auth.updateUser({ password: v.next }));
      setV(EMPTY);
      const others = await endOtherSessions().catch(() => false);
      toast.success(others ? "Password changed. Your other devices were signed out." : "Password changed");
    });
  }

  return (
    <SettingGroup title="Password" hint="Choose a new password. We ask for the current one first.">
      <form onSubmit={change} className="setting-form">
        {error && <div className="error">{error}</div>}
        <Field label="Current password">
          <input {...password("current")} />
        </Field>
        <Field label="New password">
          <input {...password("next")} />
        </Field>
        <Field label="New password again">
          <input {...password("again")} />
        </Field>
        {twoStep && <CodeField value={v.code} onChange={(code) => setV({ ...v, code })} />}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Changing..." : "Change password"}
        </button>
      </form>
    </SettingGroup>
  );
}
