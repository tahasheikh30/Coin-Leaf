// Reads bank statements and exports from other apps. Everything happens in the browser: the file itself is never uploaded.

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 4000;

export type DateOrder = "dmy" | "mdy" | "ymd";
export type Columns = { date: number; note: number; amount: number; debit: number; credit: number; type: number; label: number; source: number; borrowed: number };
export type Draft = { id: string; type: "income" | "expense"; amount: number; occurred_on: string; note: string | null; label: string | null; borrowed?: boolean };

// A CSV reader that copes with quotes, line breaks inside quotes, and comma, semicolon, tab or bar between the cells.
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const sample = text.split(/\r?\n/).slice(0, 30).join("\n");
  const count = (d: string) => sample.split(d).length;
  const delimiter = [",", ";", "\t", "|"].reduce((a, b) => (count(b) > count(a) ? b : a));
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (c === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      endRow();
    } else cell += c;
  }
  endRow();
  return rows;
}

const NAMES: Record<keyof Columns, RegExp> = {
  date: /\bdate\b/i,
  note: /note|description|details|narration|particulars|remarks|merchant|payee|memo/i,
  debit: /debit|withdraw|paid out|money out|^dr\b/i,
  credit: /credit|deposit|paid in|money in|^cr\b/i,
  amount: /amount|^value$/i,
  type: /^type$|transaction type|dr ?\/ ?cr/i,
  label: /category/i,
  source: /income source/i,
  borrowed: /borrowed/i,
};

// Statements often start with the account holder and a few blank lines, so the heading row has to be looked for.
export function findHeader(rows: string[][]): number {
  const i = rows.slice(0, 40).findIndex((r) => r.some((c) => NAMES.date.test(c)) && r.some((c) => NAMES.amount.test(c) || NAMES.debit.test(c) || NAMES.credit.test(c)));
  return i;
}

export function guessColumns(header: string[]): Columns {
  const used = new Set<number>();
  const pick = (k: keyof Columns) => {
    const i = header.findIndex((h, n) => !used.has(n) && NAMES[k].test(h));
    if (i >= 0) used.add(i);
    return i;
  };
  // The narrower names go first, so "Income source" or "Debit amount" is not taken for something else.
  const source = pick("source");
  const borrowed = pick("borrowed");
  const type = pick("type");
  const date = pick("date");
  const debit = pick("debit");
  const credit = pick("credit");
  return { source, borrowed, type, date, debit, credit, amount: pick("amount"), label: pick("label"), note: pick("note") };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function parseDate(raw: string, order: DateOrder): string | null {
  const s = raw.trim();
  const build = (y: number, m: number, d: number) => {
    const year = y < 100 ? 2000 + y : y;
    const t = new Date(Date.UTC(year, m - 1, d));
    // Rejects dates such as 31 February instead of quietly moving them to March.
    return t.getUTCFullYear() === year && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  };
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return build(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/. ]+([a-z]{3,9})[-/., ]+(\d{2,4})/i);
  if (m) return build(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]);
  m = s.match(/^([a-z]{3,9})[-/. ]+(\d{1,2})[-/., ]+(\d{4})/i);
  if (m) return build(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return order === "mdy" ? build(+m[3], +m[1], +m[2]) : build(+m[3], +m[2], +m[1]);
  return null;
}

// 13/02 can only be day first and 02/13 only month first. When every date could be either, day first is used, as in Pakistan.
export function guessOrder(dates: string[]): DateOrder {
  if (dates.length && dates.every((d) => /^\d{4}[-/.]/.test(d.trim()))) return "ymd";
  let mdy = 0;
  let dmy = 0;
  for (const d of dates) {
    const m = d.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);
    if (!m) continue;
    if (+m[1] > 12) dmy++;
    if (+m[2] > 12) mdy++;
  }
  return mdy > dmy ? "mdy" : "dmy";
}

// "1,250.50", "Rs. 500", "(300)", "-300", "300 Dr". The sign says which way the money went, when the cell says so.
export function parseAmount(raw: string): { value: number; sign: -1 | 0 | 1 } | null {
  const s = raw.trim();
  if (!s) return null;
  const digits = s.replace(/^(rs|pkr)\.?/i, "").replace(/[^\d.,]/g, "").replace(/^[.,]+|[.,]+$/g, "");
  if (!digits) return null;
  // 1.250,50 uses a comma for the decimals; 1,250.50 and 1,250 do not.
  const european = /,\d{1,2}$/.test(digits) && !/\.\d+$/.test(digits);
  const value = Number(european ? digits.replace(/\./g, "").replace(",", ".") : digits.replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  const out = /^\(.*\)$/.test(s) || /-\s*(?:rs\.?|pkr)?\s*[\d.,]/i.test(s) || /\d\s*-$/.test(s) || /\bdr\.?$/i.test(s);
  const into = /\bcr\.?$/i.test(s) || /^\s*\+/.test(s);
  return { value: Math.round(value * 100) / 100, sign: out ? -1 : into ? 1 : 0 };
}

const cellAt = (row: string[], i: number) => (i >= 0 ? row[i] ?? "" : "");
// Our own export puts an apostrophe before text a spreadsheet would run as a formula. Take it off again.
const cleanText = (s: string) => s.replace(/^'(?=[=+\-@\t\r])/, "").replace(/\s+/g, " ").trim();

export type ReadOptions = { order: DateOrder; unsigned: "expense" | "income"; newId: () => string };

// Turns the rows under the heading into transactions. Rows that cannot be read (opening balance, page totals) are counted, not guessed.
export function readRows(rows: string[][], cols: Columns, o: ReadOptions): { drafts: Draft[]; skipped: number } {
  const drafts: Draft[] = [];
  let skipped = 0;
  const maxYear = new Date().getFullYear() + 1;
  for (const row of rows) {
    const occurred_on = parseDate(cellAt(row, cols.date), o.order);
    const debit = parseAmount(cellAt(row, cols.debit));
    const credit = parseAmount(cellAt(row, cols.credit));
    const single = parseAmount(cellAt(row, cols.amount));
    const word = cellAt(row, cols.type).toLowerCase();
    let type: Draft["type"];
    let amount: number | undefined;
    if (debit || credit) {
      type = debit ? "expense" : "income";
      amount = (debit ?? credit)!.value;
    } else {
      amount = single?.value;
      if (/expense|debit|withdraw|^dr\b|spent|out/.test(word)) type = "expense";
      else if (/income|credit|deposit|^cr\b|earned|in\b/.test(word)) type = "income";
      else type = single?.sign === -1 ? "expense" : single?.sign === 1 ? "income" : o.unsigned;
    }
    const year = Number(occurred_on?.slice(0, 4));
    if (!occurred_on || !amount || year < 2020 || year > maxYear) {
      skipped++;
      continue;
    }
    const label = cleanText(cellAt(row, type === "expense" ? cols.label : cols.source)).slice(0, 60);
    drafts.push({
      id: o.newId(),
      type,
      amount,
      occurred_on,
      note: cleanText(cellAt(row, cols.note)).slice(0, 500) || null,
      label: label || null,
      ...(type === "income" && /^(yes|true|1)$/i.test(cellAt(row, cols.borrowed)) ? { borrowed: true } : {}),
    });
  }
  return { drafts, skipped };
}

// When most rows of a one-column statement carry a minus, the plain ones are money coming in.
export function guessUnsigned(rows: string[][], cols: Columns): "expense" | "income" {
  return rows.some((r) => parseAmount(cellAt(r, cols.amount))?.sign === -1) ? "income" : "expense";
}

// Up to 200 rows at a time, and never more than the server accepts in one go.
export function batches(drafts: Draft[], maxRows = 200, maxBytes = 240_000): Draft[][] {
  const out: Draft[][] = [];
  let size = 0;
  for (const d of drafts) {
    const bytes = new TextEncoder().encode(JSON.stringify(d)).length + 1;
    const last = out[out.length - 1];
    if (!last || last.length >= maxRows || size + bytes > maxBytes) {
      out.push([d]);
      size = bytes;
    } else {
      last.push(d);
      size += bytes;
    }
  }
  return out;
}
