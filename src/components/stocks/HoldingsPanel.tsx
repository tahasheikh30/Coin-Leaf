"use client";

import { AddButton, EditorSheet, Field, RowActions } from "@/components/form";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Portfolio } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { optionalNumber, textOf, useEditor } from "@/lib/useEditor";

export default function HoldingsPanel() {
  const { data, error, loading, reload } = useData<Portfolio>("/holdings");
  const { run } = useAction(reload);
  const form = useEditor(() => ({ symbol: "", shares: "", buy: "", manual: "" }));
  const rows = data?.holdings ?? [];

  async function save() {
    const { id, values: v } = form;
    const body = { symbol: v.symbol, shares: Number(v.shares), avg_buy_price: optionalNumber(v.buy), manual_price: optionalNumber(v.manual) };
    const saved = await run(() => api(id ? `/holdings/${id}` : "/holdings", { method: id ? "PATCH" : "POST", body }), id ? "Holding updated" : "Holding added");
    if (saved) form.close();
  }

  return (
    <>
      <div className="page-head">
        <h2 className="panel-title">Holdings</h2>
        <AddButton onClick={() => form.add()} />
        <div className="flex-center-gap">
          {data && <span className="muted">Updated {new Date(data.fetchedAt).toLocaleTimeString()}</span>}
          <button className="btn btn-ghost" disabled={loading} onClick={reload}>
            {loading ? "Refreshing..." : "Refresh prices"}
          </button>
        </div>
      </div>

      <EditorSheet open={form.open} editing={!!form.id} title={form.id ? "Edit holding" : "Add a holding"} submit="Add" onSubmit={save} onClose={form.close} error={error}>
        <Field label="PSX symbol">
          <input required {...form.bind("symbol")} placeholder="e.g. HUBC" />
        </Field>
        <Field label="Shares">
          <input type="number" required min="0.0001" step="any" {...form.bind("shares")} />
        </Field>
        <Field label="Avg buy price">
          <input type="number" min="0" step="0.01" {...form.bind("buy")} />
        </Field>
        <Field label="Manual price (fallback)">
          <input type="number" min="0" step="0.01" {...form.bind("manual")} />
        </Field>
      </EditorSheet>

      <div className="hero-plate">
        <p className="hero-kicker">Portfolio value</p>
        <p className="hero-figure">{money(data?.totalValue ?? 0)}</p>
        <p className="hero-line">
          {(data?.totalPnl ?? 0) < 0 ? "Down " : "Up "}
          {money(Math.abs(data?.totalPnl ?? 0))} against what you paid.
        </p>
      </div>

      <div className="sec table-wrap">
        {rows.length === 0 ? (
          <p className="muted">No holdings yet. Add a PSX symbol such as OGDC, HUBC or ENGRO.</p>
        ) : (
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Symbol</th>
                <th className="text-right">Shares</th>
                <th className="text-right">Price</th>
                <th className="text-right">Value</th>
                <th className="text-right">Gain / loss</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((h) => (
                <tr key={h.id}>
                  <td data-label="Symbol">
                    <strong>{h.symbol}</strong>
                    <div className="muted fs-sm">
                      {h.priceSource === "live" ? "Live" : h.priceSource === "manual" ? "Manual price" : "No price"}
                    </div>
                  </td>
                  <td data-label="Shares" className="text-right">{h.shares}</td>
                  <td data-label="Price" className="text-right">
                    <div className="cell-main">
                      {h.price != null ? h.price.toFixed(2) : "-"}
                      {h.change != null && (
                        <div className={`fs-sm ${h.change < 0 ? "neg" : "pos"}`}>
                          {h.change > 0 ? "+" : ""}
                          {h.change.toFixed(2)}%
                        </div>
                      )}
                    </div>
                  </td>
                  <td data-label="Value" className="text-right">{h.value != null ? money(h.value) : "-"}</td>
                  <td data-label="Gain / loss" className={`text-right ${h.pnl != null && h.pnl < 0 ? "neg" : "pos"}`}>
                    {h.pnl != null ? money(h.pnl) : "-"}
                  </td>
                  <RowActions
                    onEdit={() => form.edit(h.id, { symbol: h.symbol, shares: String(h.shares), buy: textOf(h.avg_buy_price), manual: textOf(h.manual_price) })}
                    onDelete={() => run(() => api(`/holdings/${h.id}`, { method: "DELETE" }), "Holding deleted")}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
