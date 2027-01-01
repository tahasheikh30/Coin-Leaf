"use client";

import CategoryLimits from "@/components/CategoryLimits";
import { AddButton, EditorSheet, Field, RowActions, Stat } from "@/components/form";
import { api } from "@/lib/api";
import { money, monthKey } from "@/lib/format";
import type { BudgetRuleItem, BudgetSummary } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { useEditor } from "@/lib/useEditor";

const BASIS: Record<string, string> = { average: "your average monthly income", expected: "expected monthly income", earned: "income earned this month" };

function basisOf(s: BudgetSummary) {
  return BASIS[s.basis === "average" ? "average" : s.usingExpected ? "expected" : "earned"];
}

export default function BudgetPage() {
  const { data: summary, error, reload } = useData<BudgetSummary>(`/budget-rules/summary?month=${monthKey(new Date())}`);
  const { run } = useAction(reload);
  const form = useEditor(() => ({ name: "", mode: "percent" as BudgetRuleItem["mode"], value: "" }));
  const { name, mode, value } = form.values;

  async function save() {
    const editing = form.id;
    const saved = await run(
      () => api(editing ? `/budget-rules/${editing}` : "/budget-rules", { method: editing ? "PATCH" : "POST", body: { name, mode, value: Number(value) } }),
      editing ? "Rule updated" : "Rule added"
    );
    if (saved) form.close();
  }

  return (
    <>
      <div className="page-head">
        <h1>Budget</h1>
        <AddButton onClick={() => form.add()} />
        {summary && (
          <span className="muted">
            Based on {basisOf(summary)}: {money(summary.base)}
            {!!summary.borrowed && `. Borrowed ${money(summary.borrowed)} is spendable and left out of the rules`}
          </span>
        )}
      </div>

      <EditorSheet open={form.open} editing={!!form.id} title={form.id ? "Edit rule" : "Set money aside"} submit="Add rule" onSubmit={save} onClose={form.close} error={error}>
        <Field label="Name">
          <input required {...form.bind("name")} placeholder="e.g. Savings" />
        </Field>
        <Field label="How">
          <select {...form.bind("mode")}>
            <option value="percent">Percent of income</option>
            <option value="fixed">Fixed amount</option>
          </select>
        </Field>
        <Field label={mode === "percent" ? "Percent" : "Amount"}>
          <input type="number" required min="0.01" step="0.01" {...form.bind("value")} />
        </Field>
      </EditorSheet>

      {summary && (
        <>
          <div className="grid grid-4 mb-16">
            <Stat label="Income">{money(summary.base)}</Stat>
            <Stat label={`Set aside${summary.taxSetAside ? ` (plus ${money(summary.taxSetAside)} tax)` : ""}`}>{money(summary.allocated)}</Stat>
            <Stat label="Spending budget" tone={summary.spendable < 0 ? "neg" : ""}>{money(summary.spendable)}</Stat>
            <Stat label="Left after spending" tone={summary.remaining < 0 ? "neg" : "pos"}>{money(summary.remaining)}</Stat>
          </div>
          {summary.carriedOver ? <p className="muted fs-sm">Includes {money(summary.carriedOver)} carried over from earlier months.</p> : null}
          {summary.movedToSavings ? <p className="muted fs-sm">{summary.movedToSavings > 0 ? `Includes ${money(summary.movedToSavings)} moved to savings this month.` : `Includes ${money(-summary.movedToSavings)} taken back out of savings this month.`}</p> : null}

          <div className="card table-wrap">
            {summary.rules.length === 0 ? (
              <p className="muted">No rules yet. Try adding Savings at 20 percent.</p>
            ) : (
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th>Rule</th>
                    <th>Setting</th>
                    <th className="text-right">This month</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {summary.rules.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Rule">{r.name}</td>
                      <td data-label="Setting">
                        <span className="badge">{r.mode === "percent" ? `${Number(r.value)}%` : "Fixed"}</span>
                      </td>
                      <td data-label="This month" className="text-right">{money(r.amount)}</td>
                      <RowActions onEdit={() => form.edit(r.id, { name: r.name, mode: r.mode, value: String(r.value) })} onDelete={() => run(() => api(`/budget-rules/${r.id}`, { method: "DELETE" }), "Rule deleted")} />
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      <CategoryLimits />
    </>
  );
}
