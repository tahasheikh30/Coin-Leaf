"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AddButton, EditorSheet, Field, LinkField, linksOf, options, RowActions } from "@/components/form";
import { api } from "@/lib/api";
import { longDate, money, nextMonthly, shortDate, today } from "@/lib/format";
import { FREQUENCY_LABEL, type Category, type IncomeSource, type RecurringItem, type RepeatSuggestion } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { textOf, useEditor } from "@/lib/useEditor";

const blank = () => ({ type: "expense" as RecurringItem["type"], amount: "", frequency: "monthly" as RecurringItem["frequency"], start: today(), end: "", note: "", categoryId: "", sourceId: "" });

export default function RecurringPage() {
  const { data, error, reload } = useData<RecurringItem[]>("/recurring");
  const items = data ?? [];
  const { data: cats = [] } = useData<Category[]>("/categories");
  const { data: sources = [] } = useData<IncomeSource[]>("/income-sources");
  const [suggestions, setSuggestions] = useState<RepeatSuggestion[]>([]);
  const { run } = useAction(reload);
  const form = useEditor(blank);
  const { type } = form.values;

  // Offered, never added without asking. Not worth an error message if it fails.
  useEffect(() => {
    api<RepeatSuggestion[]>("/recurring/suggestions").then((s) => setSuggestions(Array.isArray(s) ? s : [])).catch(() => {});
  }, [data]);

  const startFrom = (s: RepeatSuggestion) =>
    form.add({ type: s.type, amount: String(s.amount), note: s.note, categoryId: textOf(s.category_id), sourceId: textOf(s.income_source_id), start: nextMonthly(s.last_on) });

  const startEdit = (r: RecurringItem) =>
    form.edit(r.id, { type: r.type, amount: String(r.amount), frequency: r.frequency, start: r.start_date, end: textOf(r.end_date), note: textOf(r.note), categoryId: textOf(r.category_id), sourceId: textOf(r.income_source_id) });

  async function save() {
    const { id, values: v } = form;
    const changeable = { amount: Number(v.amount), note: v.note || null, end_date: v.end || null, ...linksOf(v) };
    // Type, frequency and start date are fixed once created.
    const saved = await run(
      () => (id ? api(`/recurring/${id}`, { method: "PATCH", body: changeable }) : api("/recurring", { method: "POST", body: { type: v.type, frequency: v.frequency, start_date: v.start, ...changeable } })),
      id ? "Repeating item updated" : "Repeating item added"
    );
    if (saved) form.close();
  }

  const toggle = (r: RecurringItem) => run(() => api(`/recurring/${r.id}`, { method: "PATCH", body: { active: !r.active } }), r.active ? "Paused" : "Resumed");

  function remove(id: string) {
    if (confirm("Stop and delete this repeating item? Entries already created stay in your transactions.")) void run(() => api(`/recurring/${id}`, { method: "DELETE" }), "Repeating item deleted");
  }

  const label = (r: RecurringItem) =>
    r.type === "expense"
      ? cats.find((c) => c.id === r.category_id)?.name ?? "Uncategorized"
      : sources.find((s) => s.id === r.income_source_id)?.name ?? "Other income";

  return (
    <>
      <div className="page-head">
        <h1>Recurring</h1>
        <AddButton onClick={() => form.add()} />
        <Link href="/upcoming" className="sec-link">See what is coming</Link>
      </div>

      <EditorSheet
        open={form.open}
        editing={!!form.id}
        title={form.id ? "Edit repeating item" : "Add a repeating item"}
        submit="Add"
        accent
        onSubmit={save}
        onClose={form.close}
        error={error}
        after={!form.id && <p className="muted fs-sm mt-14">If the start date is in the past, the missed entries are added straight away.</p>}
      >
        <Field label="Type">
          <select disabled={!!form.id} {...form.bind("type")}>
            <option value="expense">Bill or expense</option>
            <option value="income">Income</option>
          </select>
        </Field>
        <Field label="Amount">
          <input type="number" required min="0.01" step="0.01" {...form.bind("amount")} />
        </Field>
        <Field label="Repeats">
          <select disabled={!!form.id} {...form.bind("frequency")}>
            {options(FREQUENCY_LABEL)}
          </select>
        </Field>
        <Field label="Starts">
          <input type="date" required disabled={!!form.id} {...form.bind("start")} />
        </Field>
        <Field label="Ends (optional)">
          <input type="date" {...form.bind("end")} />
        </Field>
        <LinkField type={type} cats={cats} sources={sources} categoryId={form.values.categoryId} sourceId={form.values.sourceId} onChange={form.set} />
        <Field label="Note">
          <input maxLength={200} {...form.bind("note")} placeholder="e.g. House rent" />
        </Field>
      </EditorSheet>

      {suggestions.length > 0 && (
        <section className="sec suggest" aria-label="Looks like it repeats">
          <h2 className="sec-title">These look monthly</h2>
          <ul className="ledger">
            {suggestions.map((s) => (
              <li key={`${s.type}-${s.note}`}>
                <span className="ledger-main">
                  {s.note}
                  <span className="ledger-sub">Added by hand {s.times} months in a row, last on {shortDate(s.last_on)}</span>
                </span>
                <span className="ledger-end">
                  <span className={`ledger-amt ${s.type === "income" ? "pos" : ""}`}>{money(s.amount)}</span>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => startFrom(s)} aria-label={`Make ${s.note} repeat`}>Make it repeat</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="card table-wrap">
        {items.length === 0 ? (
          <p className="muted">Nothing repeating yet. Use Add for your rent, salary or a subscription.</p>
        ) : (
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Item</th>
                <th>Repeats</th>
                <th>Next</th>
                <th className="text-right">Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className={r.active ? "" : "row-paused"}>
                  <td data-label="Item">
                    {label(r)}
                    {r.note && <div className="muted fs-sm">{r.note}</div>}
                  </td>
                  <td data-label="Repeats">
                    <span className={`badge ${r.type === "expense" ? "badge-expense" : ""}`}>{FREQUENCY_LABEL[r.frequency]}</span>
                  </td>
                  <td data-label="Next">{r.active ? longDate(r.next_due) : "Paused"}</td>
                  <td data-label="Amount" className={`text-right ${r.type === "income" ? "pos" : "neg"}`}>
                    {r.type === "income" ? "+" : "-"}
                    {money(Number(r.amount))}
                  </td>
                  <RowActions onEdit={() => startEdit(r)} onDelete={() => remove(r.id)}>
                    <button className="btn btn-ghost btn-small" onClick={() => toggle(r)}>
                      {r.active ? "Pause" : "Resume"}
                    </button>
                  </RowActions>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
