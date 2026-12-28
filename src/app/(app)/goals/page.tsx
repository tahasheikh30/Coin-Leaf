"use client";

import { useEffect, useState } from "react";
import { AddButton, EditorSheet, Field } from "@/components/form";
import Meter from "@/components/Meter";
import MoveMoney from "@/components/MoveMoney";
import PersonalOnly from "@/components/PersonalOnly";
import { api } from "@/lib/api";
import { longDate, money } from "@/lib/format";
import { isSavingsKind, SAVINGS_KINDS, shortKind, type SavingsKind } from "@/lib/savings";
import type { Asset, Goal } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { textOf, useEditor } from "@/lib/useEditor";

const NEW = "new"; // instead of an item's id: make a new savings item for the goal
const blank = () => ({ name: "", target: "", date: "", where: NEW, kind: "cash" as SavingsKind });

function timeLeft(g: Goal) {
  if (g.days_left === null) return "";
  if (g.days_left < 0) return `${Math.abs(g.days_left)} days past the date`;
  if (g.days_left === 0) return "due today";
  if (g.days_left < 60) return `${g.days_left} days left`;
  return `${Math.round(g.days_left / 30.44)} months left`;
}

export default function GoalsPage() {
  return (
    <PersonalOnly>
      <GoalsView />
    </PersonalOnly>
  );
}

function GoalsView() {
  const { data: goals = [], error, loaded, reload } = useData<Goal[]>("/goals");
  const { run } = useAction(reload);
  const form = useEditor(blank);
  const { where } = form.values;
  const [assets, setAssets] = useState<Asset[]>([]);
  const [move, setMove] = useState<{ id: string; direction: "in" | "out" } | null>(null);
  const [moving, setMoving] = useState(false);

  // Items that could become a goal: savings items that are not one already.
  const adding = form.open && !form.id;
  useEffect(() => {
    if (!adding) return;
    api<Asset[]>("/assets")
      .then(setAssets)
      .catch(() => setAssets([]));
  }, [adding]);
  const free = assets.filter((a) => isSavingsKind(a.kind) && !goals.some((g) => g.id === a.id));

  const startEdit = (g: Goal) => form.edit(g.id, { ...blank(), name: g.name, target: String(g.target_amount), date: textOf(g.target_date) });

  function startMove(g: Goal, direction: "in" | "out") {
    setMove({ id: g.id, direction });
    setMoving(true);
  }

  async function save() {
    const { id, values: v } = form;
    const name = v.name.trim();
    const goal = { target_amount: Number(v.target), target_date: v.date || null };
    const saved = id
      ? await run(() => api(`/goals/${id}`, { method: "PATCH", body: { name, ...goal } }), "Goal updated")
      : await run(() => api("/goals", { method: "POST", body: { ...goal, ...(where === NEW ? { new_item: { kind: v.kind, name } } : { asset_id: where }) } }), "Goal created. Move part of an income to it from the plus button.");
    if (saved) form.close();
  }

  const setDone = (g: Goal, done: boolean) => run(() => api(`/goals/${g.id}`, { method: "PATCH", body: { done } }), done ? "Marked as done" : "Goal reopened");

  function remove(g: Goal) {
    if (confirm(`Remove the goal "${g.name}"? The savings item and its balance stay in your net worth.`)) void run(() => api(`/goals/${g.id}`, { method: "DELETE" }), "Goal removed");
  }

  const active = goals.filter((g) => !g.done);
  const finished = goals.filter((g) => g.done);

  const card = (g: Goal) => (
    <div className="card goal-card" key={g.id}>
      <div className="goal-top">
        <h3 className="goal-name">{g.name}</h3>
        {g.done ? <span className="badge">Done</span> : g.reached ? <span className="badge">Target reached</span> : g.overdue ? <span className="badge badge-expense">Past the date</span> : null}
      </div>
      <div className="goal-amounts">
        <strong>{money(g.saved)}</strong> <span className="muted">of {money(g.target_amount)}</span>
      </div>
      <Meter value={g.percent} tone={g.reached ? "good" : g.overdue ? "bad" : "good"} label={g.name} />
      <div className="goal-meta muted fs-sm">
        <span>{g.percent}%</span>
        {!g.reached && <span>{money(g.remaining)} to go</span>}
        {g.target_date && !g.done && (
          <span>
            by {longDate(g.target_date)}, {timeLeft(g)}
          </span>
        )}
      </div>
      {g.monthly_needed !== null && !g.done && <p className="goal-hint fs-sm">Put aside about {money(g.monthly_needed)} a month to get there on time.</p>}
      <div className="goal-actions">
        {!g.done && (
          <button className="btn btn-accent btn-small" onClick={() => startMove(g, "in")}>
            Add money
          </button>
        )}
        {g.saved > 0 && (
          <button className="btn btn-ghost btn-small" onClick={() => startMove(g, "out")}>
            Take out
          </button>
        )}
        <button className="btn btn-ghost btn-small" onClick={() => startEdit(g)}>
          Edit
        </button>
        <button className="btn btn-ghost btn-small" onClick={() => setDone(g, !g.done)}>
          {g.done ? "Reopen" : "Mark as done"}
        </button>
        <button className="btn btn-danger" onClick={() => remove(g)}>
          Remove
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="page-head">
        <h1>Goals</h1>
        <AddButton onClick={() => form.add()}>New goal</AddButton>
      </div>
      {error && <div className="error">{error}</div>}

      <EditorSheet open={form.open} editing={!!form.id} cancellable={false} accent title={form.id ? "Edit goal" : "New goal"} submit="Create goal" onSubmit={save} onClose={form.close}>
        <Field label="What are you saving for?">
          <input required maxLength={60} {...form.bind("name")} placeholder="e.g. New laptop" disabled={!form.id && where !== NEW} />
        </Field>
        <Field label="Target amount">
          <input type="number" inputMode="decimal" required min="1" step="any" {...form.bind("target")} />
        </Field>
        <Field label="Target date (optional)">
          <input type="date" {...form.bind("date")} />
        </Field>
        {!form.id && (
          <Field label="Where is the money kept?" className="field-wide">
            <select {...form.bind("where")}>
              <option value={NEW}>A new savings item for this goal</option>
              {free.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({shortKind(a.kind)}), {money(Number(a.amount ?? 0))} saved
                </option>
              ))}
            </select>
          </Field>
        )}
        {!form.id && where === NEW && (
          <Field label="Type of item" className="field-wide">
            <select {...form.bind("kind")}>
              {SAVINGS_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </Field>
        )}
      </EditorSheet>

      <MoveMoney open={moving} onClose={() => setMoving(false)} direction={move?.direction} assetId={move?.id} onDone={reload} />

      {!loaded ? (
        <div aria-hidden="true">
          <div className="skeleton skeleton-row" />
          <div className="skeleton skeleton-row" />
        </div>
      ) : goals.length === 0 ? (
        <div className="card">
          <h2>No goals yet</h2>
          <p className="muted mt-0">Pick something to save for and a target. Then when you add an income, use &quot;Move part of this to savings&quot; to put money toward it.</p>
        </div>
      ) : (
        <>
          <div className="goal-list">{active.map(card)}</div>
          {finished.length > 0 && (
            <>
              <h2 className="goal-done-title">Done</h2>
              <div className="goal-list">{finished.map(card)}</div>
            </>
          )}
        </>
      )}
    </>
  );
}
