"use client";

import { useState } from "react";
import { EditorSheet, Field, LinkField } from "@/components/form";
import { useToast } from "@/components/Toast";
import BorrowedField from "@/components/transactions/BorrowedField";
import ReceiptField from "@/components/transactions/ReceiptField";
import ReceiptScan from "@/components/transactions/ReceiptScan";
import { SavingsSplitFields } from "@/components/transactions/SavingsSplit";
import TagInput from "@/components/transactions/TagInput";
import { useEntry, type EntryValues } from "@/components/transactions/useEntry";
import type { Category, IncomeSource, Transaction } from "@/lib/types";
import { useAction } from "@/lib/useAction";

type Props = {
  transaction: Transaction | null; // null when adding
  firstType: EntryValues["type"];
  cats: Category[];
  sources: IncomeSource[];
  tags: string[];
  onClose: () => void;
  onSaved: (type: EntryValues["type"]) => void;
};

// The full form on the transactions page. It is only on the page while it is open, so it always starts fresh.
export default function TransactionForm({ transaction, firstType, cats, sources, tags, onClose, onSaved }: Props) {
  const toast = useToast();
  const { run, busy } = useAction();
  const entry = useEntry(true, transaction, firstType);
  const [scanned, setScanned] = useState(false);
  const { values: v, set } = entry;
  const editing = !!transaction;

  async function save() {
    if (busy) return;
    const saved = await run(entry.save);
    if (!saved) return;
    const { queued, moved, photoProblem } = saved.value;
    onClose();
    if (queued) return toast.success(v.photo.file ? "Saved on this device without its photo. Add the photo once you are back online." : "Saved on this device. It will sync when you are back online.");
    toast.success(editing ? "Transaction updated" : `Transaction added${moved && `. ${moved}`}`);
    if (photoProblem) toast.error(photoProblem);
    onSaved(v.type);
  }

  return (
    <EditorSheet
      open
      editing={editing}
      accent
      title={editing ? "Edit transaction" : "Add a transaction"}
      submit="Add"
      onSubmit={save}
      onClose={onClose}
      before={
        <>
          {!editing && v.type === "expense" && (
            <ReceiptScan
              onScanned={(scan, photo) => {
                entry.applyScan(scan, photo);
                setScanned(true);
              }}
              onError={toast.error}
            />
          )}
          {scanned && <p className="muted fs-sm scan-kept" role="status">Filled in from your receipt. Check it, then save.</p>}
        </>
      }
    >
      <Field label="Type">
        <select value={v.type} disabled={editing} onChange={(e) => set({ type: e.target.value as EntryValues["type"] })}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
      </Field>
      <Field label="Amount">
        <input type="number" required min="0.01" step="0.01" value={v.amount} onChange={(e) => set({ amount: e.target.value })} />
      </Field>
      <Field label="Date">
        <input type="date" required value={v.date} onChange={(e) => set({ date: e.target.value })} />
      </Field>
      {!entry.isBorrowed && <LinkField type={v.type} cats={cats} sources={sources} categoryId={v.categoryId} sourceId={v.sourceId} onChange={set} />}
      {v.type === "income" && <BorrowedField checked={v.borrowed} onChange={(borrowed) => set({ borrowed })} />}
      <Field label="Note">
        <textarea rows={2} maxLength={500} value={v.note} onChange={(e) => set({ note: e.target.value })} placeholder="Optional" />
      </Field>
      <TagInput value={v.tags} onChange={(t) => set({ tags: t })} suggestions={tags} />
      <ReceiptField existingId={transaction?.receipt_path ? transaction.id : null} change={v.photo} onChange={(photo) => set({ photo })} onError={toast.error} />
      {entry.canSplit && <SavingsSplitFields s={entry.split} income={v.amount} />}
    </EditorSheet>
  );
}
