"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuthStep } from "@/components/AuthCard";
import { Field } from "@/components/form";
import CodeField from "@/components/settings/CodeField";
import { SettingGroup } from "@/components/settings/controls";
import { api } from "@/lib/api";
import { confirmIdentity, endSession } from "@/lib/session";

export default function DeleteAccount({ email, twoStep }: { email: string; twoStep: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const { run, busy, error } = useAuthStep();

  function remove(e: React.FormEvent) {
    e.preventDefault();
    void run(async () => {
      await confirmIdentity(email, password, code, "That password is not correct");
      await api("/account", { method: "DELETE", body: { confirm: "DELETE MY ACCOUNT" } });
      await endSession();
      router.push("/signup");
      router.refresh();
      return "leaving";
    });
  }

  return (
    <SettingGroup title="Delete account" danger hint="This permanently deletes your login and all your transactions, budgets, holdings and settings. It cannot be undone. Export your data first if you want a copy.">
      <form onSubmit={remove} className="setting-form">
        {error && <div className="error">{error}</div>}
        <Field label="Your password">
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {twoStep && <CodeField value={code} onChange={setCode} />}
        <Field label="Type DELETE to confirm">
          <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
        </Field>
        <button className="btn btn-accent" disabled={busy || confirmText !== "DELETE" || !password}>
          {busy ? "Deleting..." : "Delete my account"}
        </button>
      </form>
    </SettingGroup>
  );
}
