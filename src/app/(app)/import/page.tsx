"use client";

import { FileUp } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/Toast";
import { api, clearApiCache } from "@/lib/api";
import { money, shortDate } from "@/lib/format";
import { newId } from "@/lib/offlineQueue";
import { useSpace } from "@/lib/space";
import { batches, findHeader, guessColumns, guessOrder, guessUnsigned, MAX_FILE_BYTES, MAX_IMPORT_ROWS, parseCsv, readRows, type Columns, type DateOrder, type Draft } from "@/lib/statement";

const FIELDS: { key: keyof Columns; label: string }[] = [
  { key: "date", label: "Date" },
  { key: "note", label: "Description" },
  { key: "amount", label: "Amount (one column)" },
  { key: "debit", label: "Money out" },
  { key: "credit", label: "Money in" },
  { key: "label", label: "Category" },
];
const PREVIEW = 25;

type Sheet = { name: string; header: string[]; rows: string[][] };

export default function ImportPage() {
  const toast = useToast();
  const { isHousehold, household } = useSpace();
  const file = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [cols, setCols] = useState<Columns | null>(null);
  const [order, setOrder] = useState<DateOrder>("dmy");
  const [unsigned, setUnsigned] = useState<"expense" | "income">("expense");
  const [duplicates, setDuplicates] = useState<Set<string> | null>(null);
  const [keepDuplicates, setKeepDuplicates] = useState(false);
  const [createMissing, setCreateMissing] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [done, setDone] = useState<{ added: number; ids: string[] } | null>(null);
  const [error, setError] = useState("");

  const read = useCallback(async (f: File | undefined) => {
    if (!f) return;
    setError("");
    setDone(null);
    setSheet(null);
    if (/\.(xlsx?|pdf|ods|numbers)$/i.test(f.name)) return setError("That is not a CSV file. Open it in Excel or Google Sheets and save it as CSV, or pick CSV when you download it from your bank.");
    if (f.size > MAX_FILE_BYTES) return setError("That file is larger than 2 MB. Split it into shorter periods and import them one at a time.");
    const rows = parseCsv(await f.text());
    const at = findHeader(rows);
    if (at < 0) return setError("We could not find a row of headings with a date and an amount. Check that the file is a transaction list saved as CSV.");
    const header = rows[at];
    const body = rows.slice(at + 1);
    if (body.length === 0) return setError("There are headings in that file but no transactions under them.");
    if (body.length > MAX_IMPORT_ROWS) return setError(`That file has ${body.length.toLocaleString("en")} rows. The most for one import is ${MAX_IMPORT_ROWS.toLocaleString("en")}, so split it into shorter periods.`);
    const guess = guessColumns(header);
    setCols(guess);
    setOrder(guessOrder(body.map((r) => r[guess.date] ?? "")));
    setUnsigned(guessUnsigned(body, guess));
    setKeepDuplicates(false);
    setSheet({ name: f.name, header, rows: body });
  }, []);

  const { drafts, skipped } = useMemo(() => (sheet && cols ? readRows(sheet.rows, cols, { order, unsigned, newId }) : { drafts: [] as Draft[], skipped: 0 }), [sheet, cols, order, unsigned]);

  // Ask the server which of these are already saved, so importing an overlapping statement is harmless.
  useEffect(() => {
    if (!drafts.length) return setDuplicates(new Set());
    let live = true;
    setDuplicates(null);
    const timer = setTimeout(async () => {
      try {
        const hits = new Set<string>();
        for (const part of batches(drafts)) {
          const r = await api<{ duplicates: number[] }>("/transactions/import", { method: "POST", body: { rows: part, dry_run: true }, quiet: true });
          if (!live) return;
          for (const i of r.duplicates) hits.add(part[i].id);
        }
        setDuplicates(hits);
        setError("");
      } catch (e) {
        if (live) setError(`We could not check for repeats: ${(e as Error).message}`);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [drafts]);

  const chosen = useMemo(() => (keepDuplicates ? drafts : drafts.filter((d) => !duplicates?.has(d.id))), [drafts, duplicates, keepDuplicates]);
  const labels = useMemo(() => new Set(chosen.filter((d) => d.label).map((d) => d.label!.toLowerCase())).size, [chosen]);
  const total = (type: Draft["type"]) => chosen.filter((d) => d.type === type).reduce((a, d) => a + d.amount, 0);

  async function run() {
    setError("");
    setProgress(0);
    let added = 0;
    let sent = 0;
    try {
      for (const part of batches(chosen)) {
        const r = await api<{ added: number }>("/transactions/import", { method: "POST", body: { rows: part, create_missing: createMissing }, quiet: true });
        added += r.added;
        sent += part.length;
        setProgress(sent);
      }
      setDone({ added, ids: chosen.map((d) => d.id) });
      setSheet(null);
      toast.success(`${added} transaction${added === 1 ? "" : "s"} imported`);
    } catch (e) {
      // Every row keeps its id, so pressing Import again carries on without adding anything twice.
      setError(`${(e as Error).message} ${sent ? `${sent} of ${chosen.length} rows are in. ` : ""}Press Import again to carry on. Nothing will be added twice.`);
    } finally {
      clearApiCache();
      setProgress(null);
    }
  }

  async function undo() {
    if (!done || !confirm(`Remove the ${done.added} transactions you just imported?`)) return;
    try {
      for (let i = 0; i < done.ids.length; i += 200) await api("/transactions/bulk-delete", { method: "POST", body: { ids: done.ids.slice(i, i + 200) } });
      setDone(null);
      toast.success("Import undone");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const busy = progress !== null;
  const ready = !!cols && cols.date >= 0 && (cols.amount >= 0 || cols.debit >= 0 || cols.credit >= 0);

  return (
    <>
      <div className="page-head">
        <h1>Import transactions</h1>
      </div>
      {isHousehold && household && <p className="muted">These go to {household.name} and everyone in it will see them.</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {done && (
        <section className="card import-done" role="status">
          <h2>{done.added === 0 ? "Everything was already here" : `${done.added} transaction${done.added === 1 ? "" : "s"} added`}</h2>
          <div className="flex-gap wrap">
            <Link href="/transactions" className="btn btn-primary">See transactions</Link>
            {done.added > 0 && <button type="button" className="btn btn-ghost" onClick={undo}>Undo this import</button>}
          </div>
        </section>
      )}

      {!sheet && (
        <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void read(e.dataTransfer.files[0]); }}>
          <FileUp size={32} strokeWidth={1.6} aria-hidden="true" />
          <h2>Choose a CSV file</h2>
          <p className="muted">A bank or wallet statement, an export from another app, or CoinLeaf&apos;s own export. You check everything before it is saved. The file itself is never uploaded, only the transactions in it.</p>
          <button type="button" className="btn btn-accent" onClick={() => file.current?.click()}>Choose file</button>
          <input ref={file} type="file" accept=".csv,.txt,.tsv,text/csv" className="sr-only" aria-label="CSV file" tabIndex={-1} onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      )}

      {sheet && cols && (
        <>
          <section className="card import-map">
            <div className="sec-head">
              <h2>{sheet.name}</h2>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setSheet(null)} disabled={busy}>Choose another file</button>
            </div>
            <p className="muted fs-sm">Check that the columns match. Leave the amount empty if your statement has separate columns for money out and money in.</p>
            <div className="import-fields">
              {FIELDS.map((f) => (
                <div className="field" key={f.key}>
                  <label htmlFor={`col-${f.key}`}>{f.label}</label>
                  <select id={`col-${f.key}`} value={cols[f.key]} disabled={busy} onChange={(e) => setCols({ ...cols, [f.key]: Number(e.target.value) })}>
                    <option value={-1}>Not in this file</option>
                    {sheet.header.map((h, i) => (
                      <option key={i} value={i}>{h || `Column ${i + 1}`}</option>
                    ))}
                  </select>
                </div>
              ))}
              <div className="field">
                <label htmlFor="date-order">Dates are written</label>
                <select id="date-order" value={order} disabled={busy} onChange={(e) => setOrder(e.target.value as DateOrder)}>
                  <option value="dmy">Day first (31/12/2026)</option>
                  <option value="mdy">Month first (12/31/2026)</option>
                  <option value="ymd">Year first (2026-12-31)</option>
                </select>
              </div>
              {cols.amount >= 0 && cols.type < 0 && cols.debit < 0 && cols.credit < 0 && (
                <div className="field">
                  <label htmlFor="unsigned">Amounts with no sign are</label>
                  <select id="unsigned" value={unsigned} disabled={busy} onChange={(e) => setUnsigned(e.target.value as "expense" | "income")}>
                    <option value="expense">Money out</option>
                    <option value="income">Money in</option>
                  </select>
                </div>
              )}
            </div>
          </section>

          {!ready ? (
            <p className="error" role="alert">Choose the date column and at least one amount column.</p>
          ) : drafts.length === 0 ? (
            <p className="error" role="alert">None of the rows could be read. Try a different date order or amount column.</p>
          ) : (
            <section className="sec">
              <h2 className="sec-title">Check before you import</h2>
              <dl className="import-totals">
                <div><dt>To add</dt><dd>{chosen.length}</dd></div>
                <div><dt>Money in</dt><dd className="pos">{money(total("income"))}</dd></div>
                <div><dt>Money out</dt><dd className="neg">{money(total("expense"))}</dd></div>
                <div><dt>Already saved</dt><dd>{duplicates ? duplicates.size : "..."}</dd></div>
              </dl>
              {skipped > 0 && <p className="muted fs-sm">{skipped} row{skipped === 1 ? "" : "s"} without a usable date and amount will be left out, such as opening balances, totals, or anything before 2020.</p>}
              {!!duplicates?.size && (
                <label className="check">
                  <input type="checkbox" checked={keepDuplicates} disabled={busy} onChange={(e) => setKeepDuplicates(e.target.checked)} />
                  Add the {duplicates.size} already saved again
                </label>
              )}
              {labels > 0 && (
                <label className="check">
                  <input type="checkbox" checked={createMissing} disabled={busy} onChange={(e) => setCreateMissing(e.target.checked)} />
                  Create categories and income sources I do not have yet
                </label>
              )}
              <ul className="ledger import-preview" aria-label="Preview">
                {drafts.slice(0, PREVIEW).map((d) => {
                  const repeat = duplicates?.has(d.id);
                  return (
                    <li key={d.id} className={repeat && !keepDuplicates ? "import-skip" : ""}>
                      <span className="ledger-main">
                        {d.note || (d.type === "income" ? "Income" : "Expense")}
                        <span className="ledger-sub">
                          {shortDate(d.occurred_on)}, {d.occurred_on.slice(0, 4)}{d.label ? `, ${d.label}` : ""}{repeat ? ", already saved" : ""}
                        </span>
                      </span>
                      <span className={`ledger-amt ${d.type === "income" ? "pos" : ""}`}>{d.type === "income" ? "+" : "-"}{money(d.amount)}</span>
                    </li>
                  );
                })}
              </ul>
              {drafts.length > PREVIEW && <p className="muted fs-sm">And {drafts.length - PREVIEW} more.</p>}
              <button type="button" className="btn btn-accent import-go" onClick={run} disabled={busy || !duplicates || chosen.length === 0}>
                {busy ? `Importing ${progress} of ${chosen.length}...` : !duplicates ? "Checking for repeats..." : chosen.length === 0 ? "Nothing new to import" : `Import ${chosen.length} transaction${chosen.length === 1 ? "" : "s"}`}
              </button>
            </section>
          )}
        </>
      )}
    </>
  );
}
