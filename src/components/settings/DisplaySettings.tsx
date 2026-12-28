"use client";

import { Moon, Sun } from "lucide-react";
import { SettingGroup, SettingRow, Switch } from "@/components/settings/controls";
import { usePreferences, type Density } from "@/lib/preferences";

export default function DisplaySettings() {
  const { prefs, update } = usePreferences();
  return (
    <div className="settings-pane">
      <SettingGroup title="Theme" hint="Light or dark. Saved to your account.">
        <div className="theme-options" role="radiogroup" aria-label="Theme">
          {(["light", "dark"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={prefs.theme === t} className={`theme-opt ${prefs.theme === t ? "on" : ""}`} onClick={() => update((d) => void (d.theme = t))}>
              <span className={`theme-prev theme-prev-${t}`} aria-hidden="true">
                <span className="tp-bar" />
                <span className="tp-card" />
                <span className="tp-line" />
              </span>
              <span className="theme-label">
                {t === "light" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                {t === "light" ? "Light theme" : "Dark theme"}
              </span>
            </button>
          ))}
        </div>
      </SettingGroup>

      <SettingGroup title="Layout">
        <SettingRow title="Density" description="Compact fits more on screen: tighter tables, lists and cards.">
          <select aria-label="Density" value={prefs.density} onChange={(e) => update((d) => void (d.density = e.target.value as Density))}>
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </select>
        </SettingRow>
        <SettingRow title="Animations" description="Off: bars, panels and pop-ups appear without moving.">
          <Switch label="Animations" checked={prefs.animations} onChange={(v) => update((d) => void (d.animations = v))} />
        </SettingRow>
      </SettingGroup>
    </div>
  );
}
