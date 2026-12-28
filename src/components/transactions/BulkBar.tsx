"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { Category, Transaction } from "@/lib/types";

const BATCH = 100; // the most the server takes at once
const plural = (n: number) => `${n} transaction${n === 1 ? "" : "s"}`;
const post = <T,>(path: string, body: object) => api<T>(path, { method: "POST", body });

// Files or deletes the picked transactions together. `onDone` runs after a failure too, because some batches may have gone through.
export default function BulkBar({ picked, shown, cats, onPick, onDone }: { picked: Set<string>; shown: Transaction[]; cats: Category[]; onPick: (ids: Set<string> | null) => void; onDone: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const allPicked = picked.size === shown.length;
  const blocked = !picked.size || busy;

  async function forAll(action: (ids: string[]) => Promise<number>, describe: (n: number) => string) {
    const ids = [...picked];
    setBusy(true);
    try {
      let changed = 0;
      for (let i = 0; i < ids.length; i += BATCH) changed += await action(ids.slice(i, i + BATCH));
      toast.success(describe(changed));
      onPick(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      onDone();
    }
  }

  function remove() {
    if (!confirm(`Delete ${plural(picked.size)}? This cannot be undone.`)) return;
    void forAll(async (ids) => (await post<{ deleted: number }>("/transactions/bulk-delete", { ids })).deleted, (n) => `${plural(n)} deleted`);
  }

  function moveTo(category_id: string) {
    const name = cats.find((c) => c.id === category_id)?.name;
    void forAll(
      async (ids) => (await post<{ updated: number }>("/transactions/bulk-category", { assignments: ids.map((id) => ({ id, category_id })) })).updated,
      (n) => (n === 0 ? "Only expenses have a category" : `${plural(n)} moved to ${name}`)
    );
  }

  return (
    <div className="bulk-bar" role="region" aria-label="Selected transactions">
      <strong aria-live="polite">{picked.size} selected</strong>
      <button type="button" className="bulk-btn" onClick={() => onPick(new Set(allPicked ? [] : shown.map((t) => t.id)))}>
        {allPicked ? "Clear" : "Select all shown"}
      </button>
      <select aria-label="Move to category" value="" disabled={blocked} onChange={(e) => e.target.value && moveTo(e.target.value)}>
        <option value="">Move to category</option>
        {cats.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <button type="button" className="bulk-btn bulk-del" disabled={blocked} onClick={remove}>
        <Trash2 size={16} aria-hidden="true" /> Delete
      </button>
    </div>
  );
}
