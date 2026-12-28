"use client";

import { Plus } from "lucide-react";
import { useEffect } from "react";
import { EditorSheet, Field } from "@/components/form";
import Meter from "@/components/Meter";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { announceSpending, SPENDING_EVENT } from "@/lib/spending";
import type { Category, CategoryBudgetLine } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { useEditor } from "@/lib/useEditor";

const TONE = { ok: "good", warn: "warn", over: "bad" } as const;

function limitText(b: Pick<CategoryBudgetLine, "level" | "remaining">) {
  if (b.level === "over") return b.remaining === 0 ? "Limit reached" : `${money(-b.remaining)} over`;
  return `${money(b.remaining)} left`;
}

// A monthly limit for each category. Everything is counted by the server, so a limit means the same on every device.
export default function CategoryLimits() {
  const { data: status, error, loaded, reload } = useData<{ items: CategoryBudgetLine[] }>("/category-budgets/status");
  const { data: cats = [] } = useData<Category[]>("/categories");
  // Spending may already be past a new limit, so it is checked straight away. This page listens too, and loads again.
  const { run } = useAction(announceSpending);
  const toast = useToast();
  const form = useEditor(() => ({ categoryId: "", limit: "" }));

  useEffect(() => {
    window.addEventListener(SPENDING_EVENT, reload);
    return () => window.removeEventListener(SPENDING_EVENT, reload);
  }, [reload]);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error, toast]);

  const lines = status?.items ?? [];
  const free = cats.filter((c) => !lines.some((l) => l.category_id === c.id));
  const editing = lines.find((l) => l.id === form.id);

  async function save() {
    const { id, values: { categoryId, limit } } = form;
    const saved = await run(
      () => (id ? api(`/category-budgets/${id}`, { method: "PATCH", body: { monthly_limit: Number(limit) } }) : api("/category-budgets", { method: "POST", body: { category_id: categoryId, monthly_limit: Number(limit) } })),
      id ? "Limit updated" : "Limit added"
    );
    if (saved) form.close();
  }

  const remove = (b: CategoryBudgetLine) => run(() => api(`/category-budgets/${b.id}`, { method: "DELETE" }), "Limit removed");

  return (
    <section className="sec sec-spaced" aria-labelledby="limits-title">
      <div className="sec-head">
        <h2 className="sec-title" id="limits-title">Limits by category</h2>
        <button type="button" className="btn btn-accent btn-small" onClick={() => form.add({ categoryId: free[0]?.id ?? "" })} disabled={loaded && free.length === 0}>
          <Plus size={15} aria-hidden="true" /> Add a limit
        </button>
      </div>
      <p className="muted mt-0">Set the most you want to spend on a category each month. You are told at 80 percent and again at 100 percent.</p>

      {!loaded ? (
        <p className="muted">Loading...</p>
      ) : lines.length === 0 ? (
        <p className="empty">No limits yet. Try one for Food or Transport.</p>
      ) : (
        <ul className="limits">
          {lines.map((b) => (
            <li key={b.id} className={`limit limit-${b.level}`}>
              <div className="limit-top">
                <span className="limit-name">
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill={b.color} /></svg>
                  {b.category_name}
                </span>
                <span className="limit-amounts">{money(b.spent)} of {money(b.limit)}</span>
              </div>
              <Meter value={b.pct} tone={TONE[b.level]} label={`${b.category_name} limit used`} />
              <div className="limit-bottom">
                <span className={`limit-state limit-state-${b.level}`}>
                  {b.level === "warn" ? "Nearly there. " : ""}
                  {limitText(b)}
                </span>
                <span className="cell-actions">
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => form.edit(b.id, { categoryId: b.category_id, limit: String(b.limit) })} aria-label={`Edit the ${b.category_name} limit`}>Edit</button>
                  <button type="button" className="btn btn-danger" onClick={() => remove(b)} aria-label={`Remove the ${b.category_name} limit`}>Remove</button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <EditorSheet open={form.open} editing={!!form.id} cancellable={false} title={editing ? `${editing.category_name} limit` : "Add a limit"} submit="Add limit" onSubmit={save} onClose={form.close}>
        {!form.id && (
          <Field label="Category">
            <select required {...form.bind("categoryId")}>
              {free.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Monthly limit">
          <input type="number" required min="1" step="0.01" {...form.bind("limit")} />
        </Field>
      </EditorSheet>
    </section>
  );
}
