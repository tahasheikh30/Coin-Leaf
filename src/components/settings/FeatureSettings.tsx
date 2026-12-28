"use client";

import { SettingGroup, SettingRow, Switch } from "@/components/settings/controls";
import type { Profile } from "@/lib/types";

export default function FeatureSettings({ profile, aiAvailable, change }: { profile: Profile | null; aiAvailable: boolean; change: (patch: Partial<Profile>, done: string) => void }) {
  return (
    <div className="settings-pane">
      <SettingGroup title="Freelancer mode" hint="For irregular income.">
        <SettingRow title="Use freelancer mode" description="Set money aside for tax and show a safe monthly budget.">
          <Switch label="Freelancer mode" checked={!!profile?.freelancer_mode} disabled={!profile} onChange={(v) => change({ freelancer_mode: v }, v ? "Freelancer mode on" : "Freelancer mode off")} />
        </SettingRow>
        {profile?.freelancer_mode && (
          <>
            <SettingRow title="Share of income set aside for tax" description="A percentage of what you earn.">
              <div className="unit-input">
                <input
                  aria-label="Tax percentage"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  defaultValue={profile.tax_set_aside_pct}
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0 && v <= 100 && v !== profile.tax_set_aside_pct) change({ tax_set_aside_pct: v }, "Tax rate saved");
                  }}
                />
                <span>%</span>
              </div>
            </SettingRow>
            <SettingRow title="Smooth my budget" description="Base it on your average income, so a slow month does not wipe it out.">
              <Switch label="Smooth my budget" checked={profile.smooth_budget} onChange={(v) => change({ smooth_budget: v }, "Saved")} />
            </SettingRow>
          </>
        )}
      </SettingGroup>

      {aiAvailable ? (
        <SettingGroup
          title="AI features"
          hint="When you use these, the text of the expense notes you ask about, the photo of a receipt you choose to scan, or a summary of your records (monthly totals, category totals, common notes, budgets and recurring items, plus net worth and freelancer figures in your personal space) is sent to an AI provider through OpenRouter to produce the answer. Names, email addresses and account details are not sent. Nothing is sent while this is off."
        >
          <SettingRow title="Use AI features" description="Suggest categories, read receipt photos and answer questions about my money.">
            <Switch label="AI features" checked={!!profile?.ai_enabled} disabled={!profile} onChange={(v) => change({ ai_enabled: v }, v ? "AI features on" : "AI features off")} />
          </SettingRow>
        </SettingGroup>
      ) : (
        <SettingGroup title="AI features" hint="AI features are not set up on this server yet." >
          <p className="muted mt-0">When they are, you can turn them on here.</p>
        </SettingGroup>
      )}
    </div>
  );
}
