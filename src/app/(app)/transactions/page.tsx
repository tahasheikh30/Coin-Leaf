"use client";

import { FileUp, ListChecks } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AddButton, Stat } from "@/components/form";
import AiCategorize from "@/components/transactions/AiCategorize";
import BulkBar from "@/components/transactions/BulkBar";
import ReceiptViewer from "@/components/transactions/ReceiptViewer";
import TransactionFilters from "@/components/transactions/TransactionFilters";
import TransactionForm from "@/components/transactions/TransactionForm";
import TransactionTable from "@/components/transactions/TransactionTable";
import { useTransactionSearch } from "@/components/transactions/useTransactionSearch";
import { api } from "@/lib/api";
import { money, monthKey } from "@/lib/format";
import { NO_FILTERS, type Filters } from "@/lib/txFilters";
import type { Category, IncomeSource, Transaction } from "@/lib/types";
import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";

// Long months are drawn in pages of this size so the table stays fast to render.
const PAGE_SIZE = 50;

const NONE: never[] = [];

function totals(items: Transaction[]) {
  const sum = { earned: 0, borrowed: 0, spent: 0 };
  for (const t of items) sum[t.type === "expense" ? "spent" : t.borrowed ? "borrowed" : "earned"] += Number(t.amount);
  return sum;
}

export default function TransactionsPage() {
  const [month, setMonth] = useState(monthKey(new Date()));
  const { data: items = NONE, error: loadError, reload: reloadMonth } = useData<Transaction[]>(`/transactions?month=${month}`);
  const { data: cats = NONE } = useData<Category[]>("/categories");
  const { data: sources = NONE } = useData<IncomeSource[]>("/income-sources");
  const { data: tagCounts, reload: reloadTags } = useData<{ tag: string }[]>("/transactions/tags");
  const tags = useMemo(() => (Array.isArray(tagCounts) ? tagCounts.map((t) => t.tag) : []), [tagCounts]);

  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const { active: filtering, found, error: searchError, search } = useTransactionSearch(filters, month, PAGE_SIZE);
  const [shown, setShown] = useState(PAGE_SIZE);
  // Picking several at once, to file or delete them together. Null when not picking.
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [form, setForm] = useState<{ transaction: Transaction | null } | null>(null);
  const [lastType, setLastType] = useState<Transaction["type"]>("expense");
  const [viewing, setViewing] = useState<Transaction | null>(null);

  // The search box elsewhere in the app opens this page with the words to look for.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (!q) return;
    setFilters({ ...NO_FILTERS, q: q.slice(0, 100), period: "all" });
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const reload = useCallback(() => {
    void reloadMonth();
    void reloadTags();
    if (filtering) void search();
  }, [reloadMonth, reloadTags, filtering, search]);
  const { run } = useAction(reload);

  const pick = useCallback((id: string) => {
    setPicked((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const edit = useCallback((transaction: Transaction) => setForm({ transaction }), []);
  const remove = useCallback(
    (t: Transaction) => {
      if (confirm("Delete this transaction?")) void run(() => api(`/transactions/${t.id}`, { method: "DELETE" }), "Transaction deleted");
    },
    [run]
  );

  const names = useMemo(() => new Map([...cats, ...sources].map((x) => [x.id, x.name])), [cats, sources]);
  const { earned, borrowed, spent } = useMemo(() => totals(items), [items]);
  const list = filtering ? (found?.items ?? NONE) : items;
  const visible = filtering ? list : list.slice(0, shown);
  const left = filtering ? (found ? found.total - found.items.length : 0) : items.length - shown;

  return (
    <>
      <div className="page-head">
        <h1>Transactions</h1>
        <AddButton onClick={() => setForm({ transaction: null })} />
        <input
          type="month"
          value={month}
          className="w-auto"
          onChange={(e) => {
            if (!e.target.value) return;
            setMonth(e.target.value);
            setPicked(null);
            setShown(PAGE_SIZE);
          }}
        />
      </div>

      <div className="page-tools">
        <Link href="/import" className="tool-link">
          <FileUp size={16} aria-hidden="true" /> Import a statement
        </Link>
        {list.length > 0 && (
          <button type="button" className="tool-link" aria-pressed={!!picked} onClick={() => setPicked(picked ? null : new Set())}>
            <ListChecks size={16} aria-hidden="true" /> {picked ? "Stop selecting" : "Select several"}
          </button>
        )}
      </div>

      <AiCategorize items={items} cats={cats} onApplied={reload} />

      {(loadError || searchError) && (
        <p className="error" role="alert">
          {loadError || searchError}
        </p>
      )}
      <TransactionFilters
        filters={filters}
        cats={cats}
        popularTags={tags.slice(0, 12)}
        onChange={(f) => {
          setFilters(f);
          setShown(PAGE_SIZE);
          setPicked((p) => p && new Set());
        }}
      />

      {form && (
        <TransactionForm
          transaction={form.transaction}
          firstType={lastType}
          cats={cats}
          sources={sources}
          tags={tags}
          onClose={() => setForm(null)}
          onSaved={(type) => {
            setLastType(type);
            reload();
          }}
        />
      )}

      {filtering ? (
        <p className="muted filter-count" role="status">
          {found ? `${found.total} ${found.total === 1 ? "match" : "matches"}` : "Searching..."}
        </p>
      ) : (
        <div className="grid grid-2 mb-16">
          <div className="card">
            <div className="stat-label">Earned</div>
            <div className="stat-value pos">{money(earned)}</div>
            {borrowed > 0 && <div className="muted fs-sm">Plus {money(borrowed)} borrowed</div>}
          </div>
          <Stat label="Spent">{money(spent)}</Stat>
        </div>
      )}

      <div className="card table-wrap">
        {list.length === 0 ? (
          <div className="blank">
            <p>{filtering ? (found ? "Nothing matches these filters." : "Searching...") : "Nothing recorded for this month."}</p>
            {!filtering && <p className="muted">Add the first one, or <Link href="/import" className="link">bring in a bank statement</Link>.</p>}
          </div>
        ) : (
          <TransactionTable items={visible} names={names} picked={picked} onPick={pick} onView={setViewing} onEdit={edit} onDelete={remove} />
        )}
        {left > 0 && (
          <button className="btn btn-ghost btn-block mt-14" onClick={() => (filtering ? search(list.length) : setShown((n) => n + PAGE_SIZE))}>
            Show more ({left} left)
          </button>
        )}
      </div>
      {picked && <BulkBar picked={picked} shown={visible} cats={cats} onPick={setPicked} onDone={reload} />}
      <ReceiptViewer id={viewing?.id ?? null} title={viewing ? `${viewing.type === "expense" ? "Expense" : "Income"} on ${viewing.occurred_on}` : ""} onClose={() => setViewing(null)} />
    </>
  );
}
