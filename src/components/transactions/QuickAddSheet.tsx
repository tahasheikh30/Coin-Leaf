"use client";

import { currencySymbol } from "@/lib/currency";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Sheet from "@/components/Sheet";
import BorrowedField from "@/components/transactions/BorrowedField";
import TagInput from "@/components/transactions/TagInput";
import ReceiptScan from "@/components/transactions/ReceiptScan";
import { readLists, saveLists } from "@/lib/offlineQueue";
import { useUserId } from "@/lib/useUserId";
import { useToast } from "@/components/Toast";
import { useEntry } from "@/components/transactions/useEntry";
import { api } from "@/lib/api";
import { SavingsSplitFields } from "@/components/transactions/SavingsSplit";
import { monthKey, today } from "@/lib/format";
import { ADD_EVENT } from "@/lib/nav";
import { useSpace } from "@/lib/space";
import type { Category, IncomeSource, ReceiptScan as Scan, Transaction } from "@/lib/types";

const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// The floating add button and its sheet: type an amount, tap a category, done.
export default function QuickAddSheet() {
  const toast = useToast();
  const { household, isHousehold, refresh } = useSpace();
  const userId = useUserId();
  const [open, setOpen] = useState(false);
  const entry = useEntry(open);
  const { values: v, set, isBorrowed } = entry;
  const { type, amount, note, tags, date, borrowed } = v;

  const [cats, setCats] = useState<Category[]>([]);
  const [sources, setSources] = useState<IncomeSource[]>([]);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const touchedCategory = useRef(false);

  const openSheet = useCallback(() => {
    setOpen(true);
    setError("");
    Promise.all([api<Category[]>("/categories"), api<IncomeSource[]>("/income-sources"), api<Transaction[]>(`/transactions?month=${monthKey(new Date())}`)])
      .then(([c, s, t]) => {
        setCats(c);
        setSources(s);
        setRecent(t);
        if (!isHousehold && userId) saveLists(userId, c, s);
      })
      .catch(() => {
        // No connection: use the lists kept on this device so an entry can still be filed under a category.
        const kept = !isHousehold && userId ? readLists(userId) : null;
        if (kept) {
          setCats(kept.categories as Category[]);
          setSources(kept.sources as IncomeSource[]);
        }
      });
  }, [isHousehold, userId]);

  // The home screen shortcuts open the form straight away: /dashboard?add=expense or ?add=income.
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("add");
    if (want !== "expense" && want !== "income") return;
    window.history.replaceState(null, "", window.location.pathname);
    set({ type: want });
    openSheet();
  }, [openSheet]);

  // The search box can ask for the form too.
  useEffect(() => {
    const onAdd = (e: Event) => {
      set({ type: (e as CustomEvent<"expense" | "income">).detail });
      openSheet();
    };
    window.addEventListener(ADD_EVENT, onAdd);
    return () => window.removeEventListener(ADD_EVENT, onAdd);
  }, [openSheet]);

  // Press N anywhere (outside a text box) to add something.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (document.body.classList.contains("sheet-open")) return;
      e.preventDefault();
      openSheet();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openSheet]);

  // If this note was used before, pick the category it had last time.
  const remembered = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of [...recent].reverse()) if (t.type === "expense" && t.note && t.category_id) map.set(t.note.trim().toLowerCase(), t.category_id);
    return map;
  }, [recent]);

  function onNote(note: string) {
    const hit = type === "expense" && !touchedCategory.current ? remembered.get(note.trim().toLowerCase()) : undefined;
    set({ note, ...(hit ? { categoryId: hit } : {}) });
  }

  function applyScan(scan: Scan, blob: Blob) {
    entry.applyScan(scan, blob);
    if (scan.category_id) touchedCategory.current = true;
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { queued, moved, photoProblem } = await entry.save();
      const added = type === "expense" ? "Expense added" : isBorrowed ? "Borrowed money added" : `Income added${moved && `. ${moved}`}`;
      toast.success(queued ? `Saved on this device${hasPhoto ? " without its photo" : ""}. It will sync when you are back online.` : added);
      if (photoProblem) toast.error(photoProblem);
      entry.reset();
      touchedCategory.current = false;
      setOpen(false);
      if (!queued) refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const hasPhoto = !!v.photo.file;
  const options = type === "expense" ? cats : sources;
  const selected = type === "expense" ? v.categoryId : v.sourceId;
  const setDate = (d: string) => set({ date: d });
  // Tapping the chosen one again clears it.
  function select(id: string) {
    const next = id === selected ? "" : id;
    if (type === "expense") touchedCategory.current = true;
    set(type === "expense" ? { categoryId: next } : { sourceId: next });
  }

  return (
    <>
      <button type="button" className="fab" onClick={openSheet} aria-label="Add a transaction" title="Add a transaction (N)">
        <Plus size={26} strokeWidth={2.4} aria-hidden="true" />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Add a transaction" subtitle={isHousehold && household ? `Goes to ${household.name}, visible to everyone in it` : undefined}>
        <form className="qa" onSubmit={submit}>
          <div className="qa-type" role="group" aria-label="Type">
            {(["expense", "income"] as const).map((t) => (
              <button key={t} type="button" className={`${type === t ? "on" : ""} ${t}`} aria-pressed={type === t} onClick={() => set({ type: t })}>
                {t === "expense" ? "Spent" : "Earned"}
              </button>
            ))}
          </div>

          {type === "expense" && <ReceiptScan onScanned={applyScan} onError={setError} />}
          {hasPhoto && type === "expense" && (
            <p className="muted fs-sm scan-kept" role="status">
              Filled in from your receipt. Check it, then save. The photo will be kept with this expense.{" "}
              <button type="button" className="link link-btn" onClick={() => set({ photo: { file: null, remove: false } })}>Remove</button>
            </p>
          )}

          <label className="qa-amount">
            <span className="qa-currency">{currencySymbol()}</span>
            <input inputMode="decimal" type="number" min="0.01" step="any" placeholder="0" value={amount} onChange={(e) => set({ amount: e.target.value })} aria-label="Amount" required />
          </label>

          <input className="qa-note" maxLength={200} placeholder={type === "expense" ? "What was it? e.g. Careem" : "Where did it come from?"} value={note} onChange={(e) => onNote(e.target.value)} aria-label="Note" />
          <TagInput value={tags} onChange={(t) => set({ tags: t })} />

          {type === "income" && <BorrowedField checked={borrowed} onChange={(b) => set({ borrowed: b })} />}

          {!isBorrowed && (
          <div className="qa-block">
            <div className="qa-label">{type === "expense" ? "Category" : "Source"}</div>
            {options.length === 0 ? (
              <p className="muted fs-sm">{type === "expense" ? "No categories yet. You can add some on the Categories page." : "No income sources yet. You can add some on the Income sources page."}</p>
            ) : (
              <div className="chips">
                {options.map((o) => (
                  <button type="button" key={o.id} className={`chip ${selected === o.id ? "chip-on" : ""}`} aria-pressed={selected === o.id} onClick={() => select(o.id)}>
                    {"color" in o && (
                      <svg className="chip-dot" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                        <circle cx="5" cy="5" r="5" fill={(o as Category).color} />
                      </svg>
                    )}
                    {o.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          )}

          <div className="qa-block">
            <div className="qa-label">When</div>
            <div className="chips">
              <button type="button" className={`chip ${date === today() ? "chip-on" : ""}`} onClick={() => setDate(today())}>
                Today
              </button>
              <button type="button" className={`chip ${date === dayOffset(-1) ? "chip-on" : ""}`} onClick={() => setDate(dayOffset(-1))}>
                Yesterday
              </button>
              <input className="chip-date" type="date" value={date} max={dayOffset(0)} onChange={(e) => setDate(e.target.value || today())} aria-label="Date" />
            </div>
          </div>

          {entry.canSplit && <SavingsSplitFields s={entry.split} income={amount} />}

          {error && <div className="error">{error}</div>}
          <button className={`btn btn-block qa-submit ${type}`} disabled={busy}>
            {busy ? "Adding..." : type === "expense" ? "Add expense" : "Add income"}
          </button>
        </form>
      </Sheet>
    </>
  );
}
