"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AuthCard, { useAuthStep } from "@/components/AuthCard";
import { Field } from "@/components/form";
import { cleanCode, safeNext } from "@/lib/mfa";
import { endSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";

// The second step of signing in: the 6 digit code from the person's authenticator app.
export default function VerifyPage() {
  const router = useRouter();
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const { run, busy, error, setError } = useAuthStep();

  useEffect(() => {
    createClient()
      .auth.mfa.listFactors()
      .then(({ data }) => {
        const totp = data?.totp?.[0];
        if (totp) setFactorId(totp.id);
        else router.replace("/dashboard");
      })
      .catch(() => setError("Could not load your sign-in settings. Refresh and try again."));
    // Runs once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verify = () =>
    run(async () => {
      if (code.length !== 6) throw new Error("Enter the 6 digit code");
      const { error: refused } = await createClient().auth.mfa.challengeAndVerify({ factorId, code });
      if (refused) {
        setCode("");
        throw new Error("That code did not work. Check the code and try again.");
      }
      router.push(safeNext(new URLSearchParams(window.location.search).get("next")));
      router.refresh();
      return "leaving";
    });

  async function cancel() {
    await endSession();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="auth-wrap">
      <AuthCard
        title="Two-step sign-in"
        intro="Open your authenticator app and enter the 6 digit code for CoinLeaf."
        error={error}
        submit={busy ? "Checking..." : "Verify"}
        disabled={busy || !factorId}
        onSubmit={verify}
        links={
          <div className="auth-links">
            <button type="button" className="onboard-skip" onClick={cancel}>Use a different account</button>
          </div>
        }
      >
        <Field label="Authentication code">
          <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(cleanCode(e.target.value))} />
        </Field>
      </AuthCard>
    </div>
  );
}
