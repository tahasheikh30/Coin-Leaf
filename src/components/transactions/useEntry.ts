"use client";

import { useState } from "react";
import type { PhotoChange } from "@/components/transactions/ReceiptField";
import { useSavingsSplit } from "@/components/transactions/SavingsSplit";
import { linksOf } from "@/components/form";
import { api, uploadFile } from "@/lib/api";
import { money, today } from "@/lib/format";
import { addOrQueue } from "@/lib/offlineQueue";
import { useSpace } from "@/lib/space";
import type { ReceiptScan, Transaction } from "@/lib/types";
import { textOf } from "@/lib/useEditor";
import { useUserId } from "@/lib/useUserId";

export type EntryValues = {
  type: Transaction["type"];
  amount: string;
  date: string;
  note: string;
  tags: string[];
  categoryId: string;
  sourceId: string;
  borrowed: boolean;
  photo: PhotoChange;
};

type Saved = { id?: string; savings?: { asset_name: string }[] };
export type EntryResult = { queued: boolean; moved: string; photoProblem: string };

const NO_PHOTO: PhotoChange = { file: null, remove: false };

const blank = (type: EntryValues["type"]): EntryValues => ({ type, amount: "", date: today(), note: "", tags: [], categoryId: "", sourceId: "", borrowed: false, photo: NO_PHOTO });

const valuesOf = (t: Transaction): EntryValues => ({
  type: t.type,
  amount: String(t.amount),
  date: t.occurred_on,
  note: textOf(t.note),
  tags: t.tags ?? [],
  categoryId: textOf(t.category_id),
  sourceId: textOf(t.income_source_id),
  borrowed: !!t.borrowed,
  photo: NO_PHOTO,
});

// "Rs 1,000 moved to Bank and Gold fund", or nothing when no part of it went to savings.
function describeMove(total: number, saved?: Saved) {
  const names = (saved?.savings ?? []).map((m) => m.asset_name);
  if (names.length === 0) return "";
  return `${money(total)} moved to ${names.length > 2 ? `${names.length} items` : names.join(" and ")}`;
}

// One transaction being typed in. The quick add sheet and the full form look different and share everything here:
// what is filled in, moving part of an income to savings, waiting for a connection, and the photo of the receipt.
export function useEntry(open: boolean, editing: Transaction | null = null, firstType: EntryValues["type"] = "expense") {
  const { household, isHousehold } = useSpace();
  const userId = useUserId();
  const [values, setValues] = useState(() => (editing ? valuesOf(editing) : blank(firstType)));
  const set = (patch: Partial<EntryValues>) => setValues((v) => ({ ...v, ...patch }));

  const isIncome = values.type === "income";
  const isBorrowed = isIncome && values.borrowed;
  // Part of a new income can go to savings. Savings are personal, and borrowed money is not income.
  const canSplit = isIncome && !editing && !isHousehold && !isBorrowed;
  const split = useSavingsSplit(open, canSplit);

  function applyScan(scan: ReceiptScan, photo: Blob) {
    set({
      type: "expense",
      amount: String(scan.amount),
      photo: { file: photo, remove: false },
      ...(scan.date && scan.date <= today() ? { date: scan.date } : {}),
      ...(scan.note ? { note: scan.note } : {}),
      ...(scan.category_id ? { categoryId: scan.category_id } : {}),
    });
  }

  function reset() {
    setValues((v) => blank(v.type));
    split.reset();
  }

  // Returns a message instead when the photo could not be saved: the transaction itself is safe by then.
  async function savePhoto(id: string | undefined): Promise<string> {
    const { file, remove } = values.photo;
    if (!id) return "";
    try {
      if (file) await uploadFile(`/transactions/${id}/receipt`, file);
    } catch (e) {
      return `Saved, but the photo was not uploaded: ${(e as Error).message}`;
    }
    if (!file && remove) await api(`/transactions/${id}/receipt`, { method: "DELETE" }).catch(() => {});
    return "";
  }

  // Saves it, or throws with a message for the person.
  async function save(): Promise<EntryResult> {
    const amount = Number(values.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount greater than zero.");
    const parts = canSplit ? split.build(amount) : null;
    if (parts && "error" in parts) throw new Error(parts.error);

    const body: Record<string, unknown> = {
      type: values.type,
      amount,
      occurred_on: values.date,
      note: values.note.trim() || null,
      ...linksOf({ ...values, sourceId: isBorrowed ? "" : values.sourceId }),
      // Only sent when they matter, so an ordinary entry stays small.
      ...(values.tags.length || editing ? { tags: values.tags } : {}),
      ...(isBorrowed || editing?.borrowed ? { borrowed: isBorrowed } : {}),
      ...(parts ? { savings: parts.savings } : {}),
    };
    if (editing) {
      await api(`/transactions/${editing.id}`, { method: "PATCH", body });
      return { queued: false, moved: "", photoProblem: await savePhoto(editing.id) };
    }
    // A new entry is kept on this device when there is no connection, and sent later.
    const result = await addOrQueue<Saved>(userId, body, isHousehold && household ? household.id : "personal");
    if (result.queued) return { queued: true, moved: "", photoProblem: "" };
    return { queued: false, moved: parts ? describeMove(parts.total, result.saved) : "", photoProblem: await savePhoto(result.saved?.id) };
  }

  return { values, set, isBorrowed, canSplit, split, applyScan, reset, save };
}
