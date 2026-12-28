"use client";

import { useEffect, useState } from "react";
import { Field } from "@/components/form";
import { SettingGroup } from "@/components/settings/controls";
import { CURRENCIES } from "@/lib/currency";
import type { Profile } from "@/lib/types";

// A select must also offer the saved value when it is not one of the usual ones.
const withCurrent = (list: readonly string[], current: string) => (current && !list.includes(current) ? [current, ...list] : list);
const optionsOf = (list: readonly string[]) =>
  list.map((v) => (
    <option key={v} value={v}>
      {v}
    </option>
  ));

export default function ProfileForm({ profile, email, error, onSave }: { profile: Profile | null; email: string; error: string; onSave: (changes: Partial<Profile>) => void }) {
  const [name, setName] = useState(profile?.full_name ?? "");
  const [timezone, setTimezone] = useState(profile?.timezone ?? "");
  const [currency, setCurrency] = useState(profile?.currency ?? "");
  // Known only in the browser, so the list is filled in after the page is shown.
  const [zones, setZones] = useState<string[]>([]);
  useEffect(() => setZones(Intl.supportedValuesOf("timeZone")), []);

  function save(e: React.FormEvent) {
    e.preventDefault();
    onSave({ full_name: name, timezone, ...(currency && currency !== profile?.currency ? { currency } : {}) });
  }

  return (
    <SettingGroup title="Profile" hint="Your time zone decides when repeating items are added and what counts as today.">
      <form onSubmit={save} className="setting-form">
        {error && <div className="error">{error}</div>}
        <Field label="Email">
          <input value={email} readOnly disabled />
        </Field>
        <Field label="Your name">
          <input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {currency && (
          <Field label="Currency">
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {optionsOf(withCurrent(CURRENCIES, profile?.currency ?? ""))}
            </select>
          </Field>
        )}
        <Field label="Time zone">
          <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {optionsOf(withCurrent(zones, timezone))}
          </select>
        </Field>
        <button className="btn btn-primary" disabled={!profile}>
          Save profile
        </button>
      </form>
    </SettingGroup>
  );
}
