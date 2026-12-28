"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import AssetForm, { assetBody, assetValues, blankAsset, KIND_LABEL } from "@/components/AssetForm";
import { AddButton } from "@/components/form";
import Meter from "@/components/Meter";
import PersonalOnly from "@/components/PersonalOnly";
import { api } from "@/lib/api";
import { money, shortDate } from "@/lib/format";
import { isSavingsKind } from "@/lib/savings";
import MoveMoney from "@/components/MoveMoney";
import type { Asset, NetWorth, SavingsTransfer } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { useEditor } from "@/lib/useEditor";

const TrendChart = dynamic(() => import("@/components/DashboardCharts").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <div className="skeleton skeleton-chart" aria-hidden="true" />,
});

const CLASS_ROWS: { key: keyof NetWorth["classes"]; label: string }[] = [
  { key: "cash", label: "Cash and bank" },
  { key: "stocks", label: "PSX stocks" },
  { key: "gold", label: "Gold" },
  { key: "certificates", label: "Savings certificates" },
  { key: "mutualFunds", label: "Mutual funds" },
  { key: "other", label: "Other assets" },
];

export default function NetWorthPage() {
  return (
    <PersonalOnly>
      <NetWorthView />
    </PersonalOnly>
  );
}

function NetWorthView() {
  const { data: nw, error, reload: reloadTotals } = useData<NetWorth>("/net-worth");
  const { data: assets = [], loaded, reload: reloadAssets } = useData<Asset[]>("/assets");
  const { data: transfers = [], reload: reloadTransfers } = useData<SavingsTransfer[]>("/savings-transfers");
  const reload = () => Promise.all([reloadTotals(), reloadAssets(), reloadTransfers()]);
  const { run } = useAction(reload);
  const form = useEditor(blankAsset);
  const [moveId, setMoveId] = useState<string | null>(null);

  async function save() {
    const { id, values } = form;
    const saved = await run(
      () => (id ? api(`/assets/${id}`, { method: "PATCH", body: assetBody(values) }) : api("/assets", { method: "POST", body: { kind: values.kind, ...assetBody(values) } })),
      id ? "Updated" : "Added"
    );
    if (saved) form.close();
  }

  const remove = (id: string) => run(() => api(`/assets/${id}`, { method: "DELETE" }), "Deleted");

  function undoMove(t: SavingsTransfer) {
    const what = t.direction === "out" ? "The amount goes back into the item and out of what you can spend." : "The item will lose this amount again and you can spend it.";
    if (confirm(`Undo this move? ${what}`)) void run(() => api(`/savings-transfers/${t.id}`, { method: "DELETE" }), "Move undone");
  }

  const gross = nw ? CLASS_ROWS.reduce((a, r) => a + nw.classes[r.key], 0) : 0;
  const trend = (nw?.history ?? []).map((h) => ({ label: h.day.slice(5), value: h.total }));
  const valueOf = (id: string) => nw?.lines.find((l) => l.id === id)?.value ?? null;

  return (
    <>
      <div className="page-head">
        <h1>Net worth</h1>
        <AddButton onClick={() => form.add()} />
        {nw?.goldRate && (
          <span className="muted fs-sm">
            Gold today: {money(nw.goldRate.perTola24k)} per tola (24k){nw.goldRate.stale ? ", last known rate" : ""}
          </span>
        )}
      </div>
      {error && <div className="error">{error}</div>}

      {!loaded && !nw && <div className="skeleton skeleton-hero skeleton-nw" aria-hidden="true" />}
      {nw && (
        <>
          <div className="hero-plate">
            <p className="hero-kicker">Everything you own, minus what you owe</p>
            <p className={`hero-figure ${nw.total < 0 ? "over" : ""}`}>{money(nw.total)}</p>
            {nw.change30 != null && (
              <p className="hero-line">
                {nw.change30 >= 0 ? "Up " : "Down "}
                {money(Math.abs(nw.change30))} in the last 30 days.
              </p>
            )}
            {nw.warnings.map((w) => (
              <p key={w} className="hero-warn">{w}</p>
            ))}
          </div>

          <div className="split">
            <section className="sec">
              <h2 className="sec-title">Where it sits</h2>
              {CLASS_ROWS.map((r) => (
                <div key={r.key} className="bar-row">
                  <div className="bar-head">
                    <span>{r.label}</span>
                    <span>{money(nw.classes[r.key])}</span>
                  </div>
                  <Meter value={gross > 0 ? (nw.classes[r.key] / gross) * 100 : 0} label={r.label} />
                </div>
              ))}
              {nw.classes.liabilities > 0 && (
                <div className="bar-row">
                  <div className="bar-head">
                    <span>Owed</span>
                    <span className="neg">-{money(nw.classes.liabilities)}</span>
                  </div>
                </div>
              )}
            </section>

            <section className="sec">
              <h2 className="sec-title">Over time</h2>
              {trend.length < 2 ? (
                <p className="empty">The trend appears after a couple of days of visits. A snapshot is saved each day.</p>
              ) : (
                <div className="chart-box">
                  <TrendChart data={trend} />
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <AssetForm form={form} onSubmit={save} />

      <section className="sec">
        <h2 className="sec-title">Your items</h2>
        {!loaded ? (
          <div aria-hidden="true">
            <div className="skeleton skeleton-row" />
            <div className="skeleton skeleton-row" />
            <div className="skeleton skeleton-row" />
          </div>
        ) : assets.length === 0 ? (
          <p className="empty">Nothing added yet. Start with the cash you hold.</p>
        ) : (
          <ul className="ledger">
            {assets.map((a) => {
              const v = valueOf(a.id);
              return (
                <li key={a.id}>
                  <span className="ledger-main">
                    {a.name}
                    <span className="ledger-sub">
                      {KIND_LABEL[a.kind]}
                      {a.kind === "gold" ? `, ${a.grams} g, ${a.karat}k${a.rate_per_tola ? ", your rate" : ""}` : ""}
                      {a.kind === "certificate" ? `, ${a.annual_rate}% a year` : ""}
                      {a.kind === "liability" && a.annual_rate != null ? `, ${a.annual_rate}% a year` : ""}
                    </span>
                  </span>
                  <span className="ledger-end">
                    <span className={`ledger-amt ${a.kind === "liability" ? "neg" : ""}`}>{v != null ? `${a.kind === "liability" ? "-" : ""}${money(v)}` : "No price yet"}</span>
                    {isSavingsKind(a.kind) && (
                      <button className="btn btn-ghost btn-small" onClick={() => setMoveId(a.id)}>
                        Move money
                      </button>
                    )}
                    <button className="btn btn-ghost btn-small" onClick={() => form.edit(a.id, assetValues(a))}>
                      Edit
                    </button>
                    <button className="btn btn-danger btn-small" onClick={() => remove(a.id)}>
                      Delete
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <MoveMoney open={moveId !== null} onClose={() => setMoveId(null)} assetId={moveId ?? undefined} onDone={reload} />

      {transfers.length > 0 && (
        <section className="sec">
          <h2 className="sec-title">Savings moves</h2>
          <ul className="ledger">
            {transfers.map((t) => (
              <li key={t.id}>
                <span className="ledger-main">
                  {t.asset_name}
                  <span className="ledger-sub">
                    {t.direction === "out" ? "Moved back to spending, " : ""}
                    {shortDate(t.occurred_on)}
                  </span>
                </span>
                <span className="ledger-end">
                  <span className={`ledger-amt ${t.direction === "out" ? "neg" : "pos"}`}>{t.direction === "out" ? "-" : "+"}{money(Number(t.amount))}</span>
                  <button className="btn btn-ghost btn-small" onClick={() => undoMove(t)}>
                    Undo
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
