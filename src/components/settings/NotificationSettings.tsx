"use client";

import { SettingGroup, SettingRow, Switch } from "@/components/settings/controls";
import { useNotifications } from "@/components/Toast";
import { usePreferences, type NoteCategory } from "@/lib/preferences";

const KINDS: { id: NoteCategory; title: string; description: string }[] = [
  { id: "alerts", title: "Price alerts", description: "A share you watch reached the price you set." },
  { id: "household", title: "Household", description: "Invitations, and you joining or leaving a shared budget." },
  { id: "activity", title: "Your own changes", description: "Confirmations such as a transaction added, a rule saved or a file downloaded." },
];

export default function NotificationSettings({ emailReady }: { emailReady: boolean }) {
  const { prefs, update } = usePreferences();
  const { notes, clearAll } = useNotifications();
  const n = prefs.notifications;

  return (
    <div className="settings-pane">
      <SettingGroup title="Notifications" hint="Error messages that need your attention are always shown, whatever you choose here. These choices are saved to your account and follow you to other devices.">
        <SettingRow title="All notifications" description={n.enabled ? "Messages appear as they happen and are kept in the Notifications list." : "Off: no messages appear and none are kept, except errors."}>
          <Switch label="All notifications" checked={n.enabled} onChange={(v) => update((d) => void (d.notifications.enabled = v))} />
        </SettingRow>
        <SettingRow title="Show pop-ups" description="Off: messages are only kept in the Notifications list and do not pop up in the corner.">
          <Switch label="Show pop-ups" checked={n.popups} disabled={!n.enabled} onChange={(v) => update((d) => void (d.notifications.popups = v))} />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="What to tell me about" hint="Turn off the kinds of message you do not need.">
        {KINDS.map((k) => (
          <SettingRow key={k.id} title={k.title} description={k.description}>
            <Switch label={k.title} checked={n.categories[k.id] !== false} disabled={!n.enabled} onChange={(v) => update((d) => void (d.notifications.categories[k.id] = v))} />
          </SettingRow>
        ))}
      </SettingGroup>

      <SettingGroup title="Price alert emails" hint="Alerts are emailed by the server, so they arrive even when the app is closed.">
        <SettingRow
          title="Email me by default"
          description={!emailReady ? "Email is not set up on this server yet, so alerts only show in the app." : "New price alerts start with the email option ticked. You can change it on each alert."}
        >
          <Switch label="Email me by default" checked={prefs.emailNewAlerts} onChange={(v) => update((d) => void (d.emailNewAlerts = v))} />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Notification list" hint="Messages from this session are kept in this browser tab only.">
        <button type="button" className="btn btn-ghost" onClick={clearAll} disabled={notes.length === 0}>
          Clear the notification list
        </button>
      </SettingGroup>
    </div>
  );
}
