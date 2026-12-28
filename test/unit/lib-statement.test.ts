import { describe, expect, it } from "vitest";
import { batches, findHeader, guessColumns, guessOrder, guessUnsigned, parseAmount, parseCsv, parseDate, readRows, type Draft } from "@/lib/statement";
import { nextMonthly } from "@/lib/format";

let n = 0;
const newId = () => `id${n++}`;
const read = (csv: string, over: Partial<Parameters<typeof readRows>[2]> = {}) => {
  const rows = parseCsv(csv);
  const at = findHeader(rows);
  const cols = guessColumns(rows[at]);
  const body = rows.slice(at + 1);
  return readRows(body, cols, { order: guessOrder(body.map((r) => r[cols.date])), unsigned: guessUnsigned(body, cols), newId, ...over });
};
const brief = (d: Draft) => [d.type, d.amount, d.occurred_on, d.note, d.label].join("|");

describe("reading CSV", () => {
  it("handles quotes, doubled quotes, commas and line breaks in cells", () => expect(parseCsv('a,b\r\n"x, ""y""","line\ntwo"\r\n')).toEqual([["a", "b"], ['x, "y"', "line\ntwo"]]));
  it.each([[";"], ["\t"], ["|"]])("notices %j between cells", (d) => expect(parseCsv(`a${d}b\n1${d}2`)).toEqual([["a", "b"], ["1", "2"]]));
  it("drops the byte order mark and empty lines", () => expect(parseCsv("\uFEFFa,b\n\n,\n1,2")).toEqual([["a", "b"], ["1", "2"]]));
  it("keeps a quote in the middle of a cell", () => expect(parseCsv('5" pipe,1')).toEqual([['5" pipe', "1"]]));
});

describe("dates", () => {
  it.each([
    ["2026-12-31", "dmy", "2026-12-31"], ["31/12/2026", "dmy", "2026-12-31"], ["12/31/2026", "mdy", "2026-12-31"], ["03-Dec-26", "dmy", "2026-12-03"],
    ["3 December 2026", "dmy", "2026-12-03"], ["Dec 3, 2026", "dmy", "2026-12-03"], ["31/12/2026 14:22", "dmy", "2026-12-31"],
    ["31/02/2026", "dmy", null], ["Opening balance", "dmy", null], ["12-Foo-2026", "dmy", null], ["", "dmy", null],
  ] as const)("%s as %s", (raw, order, want) => expect(parseDate(raw, order)).toBe(want));
  it("works out the order from the dates themselves", () => {
    expect(guessOrder(["01/02/2026", "13/02/2026"])).toBe("dmy");
    expect(guessOrder(["01/02/2026", "02/13/2026"])).toBe("mdy");
    expect(guessOrder(["01/02/2026"])).toBe("dmy");
    expect(guessOrder(["2026-01-02"])).toBe("ymd");
  });
});

describe("amounts", () => {
  it.each([
    ["1,250.50", 1250.5, 0], ["Rs. 500", 500, 0], ["PKR 1,00,000", 100000, 0], ["(300)", 300, -1], ["-300", 300, -1], ["- Rs 300", 300, -1], ["300-", 300, -1],
    ["300 Dr", 300, -1], ["300 CR", 300, 1], ["+300", 300, 1], ["1.250,50", 1250.5, 0], ["12,5", 12.5, 0],
  ])("%s", (raw, value, sign) => expect(parseAmount(raw)).toEqual({ value, sign }));
  it.each(["", "0.00", "-", "abc"])("%j is no amount", (raw) => expect(parseAmount(raw)).toBeNull());
});

describe("statements", () => {
  it("finds the headings under a bank's preamble and splits debit from credit", () => {
    const r = read("Meezan Bank\nAccount,0101\nTransaction Date,Description,Debit,Credit,Balance\n05/12/2026,POS  IMTIAZ,\"1,500.00\",0.00,9000\n06/12/2026,SALARY,,90000,99000\n,Closing balance,,,99000");
    expect(r.drafts.map(brief)).toEqual(["expense|1500|2026-12-05|POS IMTIAZ|", "income|90000|2026-12-06|SALARY|"]);
    expect(r.skipped).toBe(1);
  });
  it("uses the sign of a single amount column", () => expect(read("Date,Details,Amount\n2026-12-05,Shop,-20\n2026-12-06,Pay,50").drafts.map((d) => d.type)).toEqual(["expense", "income"]));
  it("treats a column without any sign as spending unless told otherwise", () => {
    const csv = "Date,Details,Amount\n2026-12-05,Shop,20";
    expect(read(csv).drafts[0].type).toBe("expense");
    expect(read(csv, { unsigned: "income" }).drafts[0].type).toBe("income");
  });
  it("reads CoinLeaf's own export back, with its guard against formulas removed", () => {
    const r = read("Date,Type,Amount,Category,Income source,Note,Borrowed\n2026-12-05,expense,20,Food,,'=1+1,\n2026-12-06,income,50,,Salary,Pay,\n2026-12-07,income,70,,,From Ali,yes");
    expect(r.drafts.map(brief)).toEqual(["expense|20|2026-12-05|=1+1|Food", "income|50|2026-12-06|Pay|Salary", "income|70|2026-12-07|From Ali|"]);
    expect(r.drafts.map((d) => d.borrowed)).toEqual([undefined, undefined, true]);
  });
  it("leaves out dates the server would refuse", () => expect(read("Date,Amount\n2019-12-05,20\n2099-01-01,20").skipped).toBe(2));
  it("says when there is no heading row", () => expect(findHeader(parseCsv("hello,there\n1,2"))).toBe(-1));
});

describe("batches", () => {
  const d = (note: string): Draft => ({ id: "x", type: "expense", amount: 1, occurred_on: "2026-12-05", note, label: null });
  it("splits by count and by size", () => {
    expect(batches(Array.from({ length: 450 }, () => d("a"))).map((b) => b.length)).toEqual([200, 200, 50]);
    expect(batches([d("x".repeat(400)), d("x".repeat(400)), d("y")], 200, 700).map((b) => b.length)).toEqual([1, 2]);
  });
});

describe("the next monthly date", () => {
  it("clamps to short months and skips the past", () => {
    expect(nextMonthly("2026-01-31", "2026-02-01")).toBe("2026-02-28");
    expect(nextMonthly("2026-01-05", "2026-02-10")).toBe("2026-03-05");
    expect(nextMonthly("2026-12-21", "2026-12-28")).toBe("2027-01-21");
  });
});
