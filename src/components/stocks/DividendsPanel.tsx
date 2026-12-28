"use client";

import { AddButton, EditorSheet, Field, RowActions, Stat } from "@/components/form";
import { api } from "@/lib/api";
import { money, today } from "@/lib/format";
import type { DividendsData } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { textOf, useEditor } from "@/lib/useEditor";

type Dividend = DividendsData["items"][number];

export default function DividendsPanel() {
  const { data, error, reload } = useData<DividendsData>("/dividends");
  const { run } = useAction(reload);
  const form = useEditor(() => ({ symbol: "", shares: "", perShare: "", exDate: today(), payDate: "", taxPct: "15" }));
  const s = data?.summary;

  const startEdit = (d: Dividend) => form.edit(d.id, { symbol: d.symbol, shares: String(d.shares), perShare: String(d.per_share), exDate: d.ex_date, payDate: textOf(d.pay_date), taxPct: String(d.tax_pct) });

  async function save() {
    const { id, values: v } = form;
    const body = { symbol: v.symbol, ex_date: v.exDate, pay_date: v.payDate || null, per_share: Number(v.perShare), shares: Number(v.shares), tax_pct: Number(v.taxPct) };
    const saved = await run(() => api(id ? `/dividends/${id}` : "/dividends", { method: id ? "PATCH" : "POST", body }), id ? "Dividend updated" : "Dividend added");
    if (saved) form.close();
  }

  const receive = (d: Dividend) => run(() => api(`/dividends/${d.id}/receive`, { method: "POST", body: { add_to_income: true } }), "Marked as received and added to this month's income");
  const remove = (d: Dividend) => run(() => api(`/dividends/${d.id}`, { method: "DELETE" }), "Dividend deleted");

  return (
    <>
      <div className="page-head">
        <h2 className="panel-title">Dividends</h2>
        <AddButton onClick={() => form.add()} />
      </div>

      {s && (
        <div className="grid grid-4 mb-16">
          <Stat label="Received this financial year" tone="pos">{money(s.receivedThisFinancialYear)}</Stat>
          <Stat label="Last 12 months">{money(s.receivedLast12Months)}</Stat>
          <Stat label={`Expected (${s.expectedCount})`}>{money(s.expectedNet)}</Stat>
          <Stat label="Yield on cost">{s.yieldOnCost != null ? `${s.yieldOnCost}%` : "-"}</Stat>
        </div>
      )}

      <EditorSheet
        open={form.open}
        editing={!!form.id}
        title={form.id ? "Edit dividend" : "Add a dividend"}
        submit="Add"
        onSubmit={save}
        onClose={form.close}
        error={error}
        after={<p className="muted fs-sm mt-14">Enter dividends when a company announces them. The default tax rate is 15 percent, which you can change per dividend. When the money arrives, mark it received and it is added to your income.</p>}
      >
        <Field label="Symbol">
          <input required {...form.bind("symbol")} placeholder="e.g. OGDC" />
        </Field>
        <Field label="Shares held">
          <input type="number" required min="0.0001" step="any" {...form.bind("shares")} />
        </Field>
        <Field label="Dividend per share">
          <input type="number" required min="0.0001" step="any" {...form.bind("perShare")} />
        </Field>
        <Field label="Ex-dividend date">
          <input type="date" required {...form.bind("exDate")} />
        </Field>
        <Field label="Payment date">
          <input type="date" min={form.values.exDate} {...form.bind("payDate")} />
        </Field>
        <Field label="Tax withheld %">
          <input type="number" required min="0" max="100" step="0.1" {...form.bind("taxPct")} />
        </Field>
      </EditorSheet>

      <div className="card table-wrap">
        {!data ? (
          <p className="muted">Loading...</p>
        ) : data.items.length === 0 ? (
          <p className="muted">No dividends yet. Add one when a company announces it.</p>
        ) : (
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Company</th>
                <th>Dates</th>
                <th className="text-right">Gross</th>
                <th className="text-right">Net after tax</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((d) => (
                <tr key={d.id}>
                  <td data-label="Company">
                    <strong>{d.symbol}</strong>
                    <div className="muted fs-sm">
                      {d.shares} shares at {d.per_share} each
                    </div>
                  </td>
                  <td data-label="Dates">
                    <div className="cell-main">
                      <span className={`badge ${d.status === "received" ? "" : "badge-warn"}`}>{d.status === "received" ? `Received ${d.received_on}` : "Expected"}</span>
                      <div className="muted fs-sm">
                        Ex {d.ex_date}
                        {d.pay_date ? `, pays ${d.pay_date}` : ""}
                      </div>
                    </div>
                  </td>
                  <td data-label="Gross" className="text-right">{money(d.gross)}</td>
                  <td data-label="Net after tax" className="text-right pos">{money(d.net)}</td>
                  <RowActions
                    first={
                      d.status === "expected" && (
                        <button className="btn btn-primary btn-small" onClick={() => receive(d)}>
                          Mark received
                        </button>
                      )
                    }
                    onEdit={d.status === "expected" ? () => startEdit(d) : undefined}
                    onDelete={() => remove(d)}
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
