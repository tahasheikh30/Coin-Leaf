"use client";

import { useEffect, useState } from "react";
import { AddButton, EditorSheet, Field, options, RowActions } from "@/components/form";
import { api } from "@/lib/api";
import { usePreferences } from "@/lib/preferences";
import type { Features, PriceAlert } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { useEditor } from "@/lib/useEditor";

const DIRECTION = { above: "At or above", below: "At or below" };

export default function AlertsPanel() {
  const { data: alerts, error, reload } = useData<PriceAlert[]>("/alerts");
  const { data: features } = useData<Features>("/features");
  const { run } = useAction(reload);
  const form = useEditor(() => ({ symbol: "", direction: "above" as PriceAlert["direction"], target: "" }));
  const { prefs } = usePreferences();
  const [email, setEmail] = useState(prefs.emailNewAlerts);
  useEffect(() => setEmail(prefs.emailNewAlerts), [prefs.emailNewAlerts]);

  async function save() {
    const { target, ...rest } = form.values;
    if (await run(() => api("/alerts", { method: "POST", body: { ...rest, target: Number(target), notify_email: email } }), "Alert set")) form.close();
  }

  const remove = (a: PriceAlert) => run(() => api(`/alerts/${a.id}`, { method: "DELETE" }), "Alert deleted");
  const rearm = (a: PriceAlert) => run(() => api(`/alerts/${a.id}/rearm`, { method: "POST" }), "Alert re-armed");

  const active = (alerts ?? []).filter((a) => a.active);
  const done = (alerts ?? []).filter((a) => !a.active);

  return (
    <>
      <div className="page-head">
        <h2 className="panel-title">Price alerts</h2>
        <AddButton onClick={() => form.add()} />
      </div>

      <EditorSheet
        open={form.open}
        title="New alert"
        submit="Set alert"
        onSubmit={save}
        onClose={form.close}
        error={error}
        after={
          <>
            <label className="check mt-14">
              <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />
              <span>Also email me{features && !features.email ? " (email is not set up on this server yet, so you will only be told in the app)" : ""}</span>
            </label>
            <p className="muted fs-sm mt-14">Each alert fires once, then waits until you re-arm it. Prices are checked while the app is open, and by the server every few minutes for emails.</p>
          </>
        }
      >
        <Field label="PSX symbol">
          <input required {...form.bind("symbol")} placeholder="e.g. HUBC" />
        </Field>
        <Field label="Tell me when the price is">
          <select {...form.bind("direction")}>{options(DIRECTION)}</select>
        </Field>
        <Field label="Target price">
          <input type="number" required min="0.01" step="0.01" {...form.bind("target")} />
        </Field>
      </EditorSheet>

      <div className="card table-wrap mb-16">
        <h2>Watching</h2>
        {!alerts ? (
          <p className="muted">Loading...</p>
        ) : active.length === 0 ? (
          <p className="muted">No active alerts.</p>
        ) : (
          <table className="table table-stack">
            <tbody>
              {active.map((a) => (
                <tr key={a.id}>
                  <td data-label="Symbol">
                    <strong>{a.symbol}</strong>
                  </td>
                  <td data-label="When">{DIRECTION[a.direction]} {a.target}</td>
                  <RowActions onDelete={() => remove(a)} />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {done.length > 0 && (
        <div className="card table-wrap">
          <h2>Reached</h2>
          <table className="table table-stack">
            <tbody>
              {done.map((a) => (
                <tr key={a.id}>
                  <td data-label="Symbol">
                    <strong>{a.symbol}</strong>
                  </td>
                  <td data-label="Reached">
                    {DIRECTION[a.direction]} {a.target}
                    <div className="muted fs-sm">
                      {a.triggered_at ? new Date(a.triggered_at).toLocaleString() : ""}
                      {a.triggered_price != null ? ` at ${a.triggered_price}` : ""}
                    </div>
                  </td>
                  <RowActions onDelete={() => remove(a)}>
                    <button className="btn btn-ghost btn-small" onClick={() => rearm(a)}>
                      Re-arm
                    </button>
                  </RowActions>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
