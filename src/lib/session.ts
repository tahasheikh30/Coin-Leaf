import { clearApiCache } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { clearDeviceTraces } from "@/lib/traces";

// The one way to sign out: forget cached answers and what was left on the device, then end the login.
export async function endSession() {
  clearApiCache();
  clearDeviceTraces();
  await createClient().auth.signOut();
}

// Ends every other login of this account. Used after a password change, because whoever had the old password may
// still be signed in somewhere.
export async function endOtherSessions(): Promise<boolean> {
  const { error } = await createClient().auth.signOut({ scope: "others" });
  return !error;
}

export const CODE_NEEDED = "Enter the 6 digit code from your authenticator app too";

// Proves it is really the account owner before something that cannot be undone. Signing in again starts a fresh,
// password-only session, so an account with two-step sign-in must give its code again as well, or the next request is refused.
export async function confirmIdentity(email: string, password: string, code: string, wrong: string) {
  const { auth } = createClient();
  const factors = await auth.mfa?.listFactors().catch(() => null);
  const factorId = factors?.data?.totp?.[0]?.id;
  if (factorId && code.length !== 6) throw new Error(CODE_NEEDED);
  const { error } = await auth.signInWithPassword({ email, password });
  if (error) throw new Error(wrong);
  if (!factorId) return;
  const { error: codeError } = await auth.mfa.challengeAndVerify({ factorId, code });
  if (codeError) {
    // The session is now password-only. Finish the second step on its own page rather than leave it half signed in.
    window.location.href = "/verify?next=/settings";
    throw new Error("That code did not work");
  }
}
