"use client";

import { ArrowRight, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "@/lib/api";
import { money, shortDate } from "@/lib/format";
import { LINKS } from "@/lib/nav";
import type { Transaction } from "@/lib/types";

const OPEN = "coinleaf:palette";
export const ADD = "coinleaf:add";

export function CommandButton({ compact = false }: { compact?: boolean }) {
  return (
    <button type="button" className={`cmd-btn ${compact ? "cmd-compact" : ""}`} onClick={() => window.dispatchEvent(new Event(OPEN))} aria-label="Search or jump to a page" aria-keyshortcuts="Control+K Meta+K">
      <Search size={18} aria-hidden="true" />
      <span className="cmd-btn-text">Search or jump to</span>
      <kbd className="cmd-key" aria-hidden="true">Ctrl K</kbd>
    </button>
  );
}

type Item = { id: string; label: string; hint?: string; kind: "page" | "add" | "tx"; run: () => void };

// One box that reaches everything: pages, adding an entry, and past transactions. Ctrl+K or Cmd+K opens it.
export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<Transaction[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const listId = useId();

  const show = useCallback(() => {
    // Never on top of the PIN screen or a half filled form.
    if (document.querySelector(".lock-screen") || document.body.classList.contains("sheet-open")) return;
    back.current = document.activeElement as HTMLElement | null;
    setQ("");
    setFound([]);
    setActive(0);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    back.current?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener(OPEN, show);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN, show);
      document.removeEventListener("keydown", onKey);
    };
  }, [show]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    document.body.classList.add("sheet-open");
    return () => document.body.classList.remove("sheet-open");
  }, [open]);

  const text = q.trim();
  useEffect(() => {
    if (!open || text.length < 2) return setFound([]);
    let live = true;
    const t = setTimeout(() => {
      api<{ items: Transaction[] }>(`/transactions/search?q=${encodeURIComponent(text)}&limit=5`, { quiet: true })
        .then((r) => live && setFound(r.items ?? []))
        .catch(() => live && setFound([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [open, text]);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => router.push(href);
    const add = (type: "expense" | "income") => () => {
      if (window.location.pathname === "/dashboard") window.dispatchEvent(new CustomEvent(ADD, { detail: type }));
      else router.push(`/dashboard?add=${type}`);
    };
    const all: Item[] = [
      { id: "add-expense", label: "Add an expense", kind: "add", run: add("expense") },
      { id: "add-income", label: "Add income", kind: "add", run: add("income") },
      ...LINKS.map((l): Item => ({ id: l.href, label: l.label, kind: "page", run: go(l.href) })),
    ];
    const needle = text.toLowerCase();
    const hits = needle ? all.filter((i) => i.label.toLowerCase().includes(needle)) : all;
    const txs = found.map((t): Item => ({
      id: t.id,
      label: t.note || (t.type === "income" ? "Income" : "Expense"),
      hint: `${shortDate(t.occurred_on)}, ${t.type === "income" ? "+" : "-"}${money(Number(t.amount))}`,
      kind: "tx",
      run: go(`/transactions?q=${encodeURIComponent(t.note || String(t.amount))}`),
    }));
    return [...hits, ...txs];
  }, [text, found, router]);

  const at = Math.min(active, Math.max(0, items.length - 1));
  function choose(i: Item | undefined) {
    if (!i) return;
    setOpen(false);
    // Let the page unlock first, so a form this opens is not blocked by it.
    setTimeout(i.run, 0);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") setActive((at + 1) % Math.max(1, items.length));
    else if (e.key === "ArrowUp") setActive((at - 1 + items.length) % Math.max(1, items.length));
    else if (e.key === "Enter") choose(items[at]);
    else if (e.key !== "Tab") return;
    // The text box is the only stop, so Tab stays here while the box is open.
    e.preventDefault();
  }

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${at}`)?.scrollIntoView?.({ block: "nearest" });
  }, [open, at, listId]);

  if (!open) return null;
  return createPortal(
    <div className="cmd-layer">
      <div className="sheet-backdrop" onClick={close} aria-hidden="true" />
      <div className="cmd" role="dialog" aria-modal="true" aria-label="Search or jump to a page">
        <div className="cmd-top">
          <Search size={20} aria-hidden="true" />
          <input
            ref={input}
            value={q}
            maxLength={100}
            placeholder="A page, a note, a category or an amount"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={items.length ? `${listId}-${at}` : undefined}
            aria-label="Search"
            autoComplete="off"
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKey}
          />
          <button type="button" className="cmd-esc" onClick={close} aria-label="Close search">Esc</button>
        </div>
        <ul className="cmd-list" role="listbox" id={listId} aria-label="Results">
          {items.map((i, n) => (
            <li key={i.id} id={`${listId}-${n}`} role="option" aria-selected={n === at} className={`cmd-item ${n === at ? "on" : ""}`} onMouseMove={() => n !== at && setActive(n)} onClick={() => choose(i)}>
              {i.kind === "add" ? <Plus size={16} aria-hidden="true" /> : i.kind === "tx" ? <Search size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
              <span className="cmd-label">{i.label}</span>
              {i.hint && <span className="cmd-hint">{i.hint}</span>}
            </li>
          ))}
        </ul>
        {items.length === 0 && <p className="cmd-none">Nothing found for &quot;{text}&quot;.</p>}
      </div>
    </div>,
    document.body
  );
}
