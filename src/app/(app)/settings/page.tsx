"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppLockSettings from "@/components/settings/AppLockSettings";
import { SettingGroup } from "@/components/settings/controls";
import DeleteAccount from "@/components/settings/DeleteAccount";
import DisplaySettings from "@/components/settings/DisplaySettings";
import FeatureSettings from "@/components/settings/FeatureSettings";
import NotificationSettings from "@/components/settings/NotificationSettings";
import PasswordForm from "@/components/settings/PasswordForm";
import ProfileForm from "@/components/settings/ProfileForm";
import TwoFactor from "@/components/settings/TwoFactor";
import WidgetSettings from "@/components/settings/WidgetSettings";
import Tabs from "@/components/Tabs";
import { useToast } from "@/components/Toast";
import { api, downloadFile } from "@/lib/api";
import { announceCurrency } from "@/lib/currency";
import { endOtherSessions } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
import type { Features, Profile } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";

const TABS = [
  { id: "account", label: "Account" },
  { id: "notifications", label: "Notifications" },
  { id: "display", label: "Display" },
  { id: "features", label: "Features" },
  { id: "data", label: "Data and security" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function SettingsPage() {
  const toast = useToast();
  const { run } = useAction();
  const [tab, setTab] = useState<Tab>("account");
  const [email, setEmail] = useState("");
  const [twoStep, setTwoStep] = useState(false);
  const { data: loaded, error } = useData<Profile>("/profile");
  const { data: features } = useData<Features>("/features");
  // The profile as it was last saved here, which is newer than the one that was loaded.
  const [saved, setSaved] = useState<Profile | null>(null);
  const profile = saved ?? loaded ?? null;

  useEffect(() => {
    const fromHash = window.location.hash.slice(1);
    const wanted = TABS.find((t) => t.id === fromHash);
    if (wanted) setTab(wanted.id);
    createClient().auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ""));
  }, []);

  // Looked up again on every tab, because it can be switched on under "Data and security".
  useEffect(() => {
    Promise.resolve(createClient().auth.mfa?.listFactors())
      .then((r) => setTwoStep(!!r?.data?.totp?.length))
      .catch(() => {});
  }, [tab]);

  function choose(next: Tab) {
    setTab(next);
    history.replaceState(null, "", `#${next}`);
  }

  async function change(patch: Partial<Profile>, done: string) {
    const result = await run(() => api<Profile>("/profile", { method: "PATCH", body: patch }), done);
    if (!result) return;
    setSaved(result.value);
    if (patch.currency) announceCurrency(patch.currency);
  }

  async function signOutOthers() {
    if (await endOtherSessions().catch(() => false)) toast.success("Signed out everywhere else. Other devices lose access within the hour.");
    else toast.error("Could not sign out your other devices. Please try again.");
  }

  const download = (path: string, filename: string) => run(() => downloadFile(path, filename), "Download started");

  return (
    <>
      <div className="page-head">
        <h1>Settings</h1>
      </div>

      <div className="settings-tabs">
        <Tabs tabs={[...TABS]} value={tab} onChange={choose} label="Settings sections" />
      </div>

      {tab === "account" && (
        <div className="settings-pane">
          <ProfileForm key={profile ? "loaded" : "loading"} profile={profile} email={email} error={error} onSave={(changes) => change(changes, "Settings saved")} />
          <PasswordForm email={email} twoStep={twoStep} />
          <SettingGroup title="Where you are signed in" hint="Lost a phone, or used a shared computer? This ends every login except the one on this device.">
            <button type="button" className="btn btn-ghost" onClick={signOutOthers}>
              Sign out of all other devices
            </button>
          </SettingGroup>
        </div>
      )}
      {tab === "notifications" && <NotificationSettings emailReady={features?.email !== false} />}
      {tab === "display" && <DisplaySettings />}
      {tab === "features" && <FeatureSettings profile={profile} aiAvailable={!!features?.ai} change={change} />}
      {tab === "data" && (
        <div className="settings-pane">
          <TwoFactor />
          <AppLockSettings />
          <WidgetSettings />
          <SettingGroup title="Your data" hint="Download everything you have recorded, or bring in a statement. The CSV opens in Excel and Google Sheets.">
            <div className="flex-gap wrap">
              <button className="btn btn-ghost" onClick={() => download("/export/transactions.csv", "transactions.csv")}>
                Transactions (CSV)
              </button>
              <button className="btn btn-ghost" onClick={() => download("/export/all.json", "my-data.json")}>
                Everything (JSON)
              </button>
              <Link href="/import" className="btn btn-ghost">Import a CSV</Link>
            </div>
          </SettingGroup>
          <DeleteAccount email={email} twoStep={twoStep} />
        </div>
      )}
    </>
  );
}
