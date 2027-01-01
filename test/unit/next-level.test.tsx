import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeApi, renderApp, uid } from "../utils";

const s = vi.hoisted(() => ({ impl: (async () => ({})) as (p: string, o?: unknown) => Promise<unknown>, push: vi.fn(), signOut: vi.fn(async (_o?: unknown): Promise<{ error: unknown }> => ({ error: null })), signIn: vi.fn(), challenge: vi.fn(), factors: [] as { id: string }[], clear: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: s.push, refresh: vi.fn() }), usePathname: () => "/x" }));
vi.mock("@/lib/api", () => ({ api: (p: string, o?: unknown) => s.impl(p, o), peek: () => undefined, setApiSpace: vi.fn(), clearApiCache: s.clear, requestsWaiting: () => 0, API_URL: "http://api.test", uploadFile: vi.fn(), fetchBlob: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), signOut: s.signOut, signInWithPassword: s.signIn, mfa: { listFactors: async () => ({ data: { totp: s.factors } }), challengeAndVerify: s.challenge } } }) }));
vi.mock("@/components/DashboardCharts", () => ({ TrendChart: ({ data }: { data: unknown[] }) => <i>{data.length} points</i>, MonthlyChart: ({ data }: { data: unknown[] }) => <i>{data.length} bars</i> }));

import CommandPalette, { CommandButton } from "@/components/CommandPalette";
import { ADD_EVENT } from "@/lib/nav";
import ComingUp from "@/components/ComingUp";
import YearReport from "@/components/YearReport";
import Breakdown, { topRows } from "@/components/Breakdown";
import ImportPage from "@/app/(app)/import/page";
import UpcomingPage from "@/app/(app)/upcoming/page";
import TransactionsPage from "@/app/(app)/transactions/page";
import RecurringPage from "@/app/(app)/recurring/page";
import { ToastProvider, useNotifications, useToast } from "@/components/Toast";
import { CODE_NEEDED, confirmIdentity, endOtherSessions, endSession } from "@/lib/session";
import { monthKey } from "@/lib/format";

let api: ReturnType<typeof fakeApi>;
const use = (routes: Parameters<typeof fakeApi>[0]) => { api = fakeApi({ "/households/me": { household: null }, "/ai/status": { available: false, enabled: false }, ...routes }); s.impl = api.impl as typeof s.impl; };
beforeEach(() => { s.push.mockReset(); s.clear.mockReset(); s.signOut.mockClear(); s.signIn.mockReset().mockResolvedValue({ error: null }); s.challenge.mockReset().mockResolvedValue({ error: null }); s.factors = []; vi.stubGlobal("confirm", vi.fn(() => true)); window.history.replaceState(null, "", "/"); });

describe("search box", () => {
  const setup = () => render(<><CommandButton /><CommandPalette /></>);
  it("opens with Ctrl+K, filters, moves with the arrows and goes there", async () => {
    use({ "/transactions/search": { items: [] } });
    setup();
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    const box = screen.getByRole("combobox");
    expect(box).toHaveFocus();
    await userEvent.type(box, "re");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(expect.arrayContaining(["Recurring", "Reports", "Shared expenses"]));
    const second = screen.getAllByRole("option")[1].textContent;
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent(second!);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowDown}{Enter}");
    await waitFor(() => expect(s.push).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("finds past transactions and opens them in the list", async () => {
    use({ "/transactions/search": { items: [{ id: uid(1), type: "expense", amount: 900, occurred_on: "2026-12-01", note: "Zinger" }] } });
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Search or jump/ }));
    await userEvent.type(screen.getByRole("combobox"), "zing");
    await userEvent.click(await screen.findByRole("option", { name: /Zinger/ }));
    await waitFor(() => expect(s.push).toHaveBeenCalledWith("/transactions?q=Zinger"));
  });
  it("says when nothing matches, and Escape gives focus back", async () => {
    use({ "/transactions/search": () => { throw new Error("down"); } });
    setup();
    const button = screen.getByRole("button", { name: /Search or jump/ });
    await userEvent.click(button);
    await userEvent.type(screen.getByRole("combobox"), "qqqq");
    expect(screen.getByText(/Nothing found/)).toBeInTheDocument();
    await userEvent.keyboard("{Enter}{Escape}");
    expect(button).toHaveFocus();
    expect(s.push).not.toHaveBeenCalled();
  });
  it("asks the dashboard for the form when already there", async () => {
    use({});
    window.history.replaceState(null, "", "/dashboard");
    const heard = vi.fn();
    window.addEventListener(ADD_EVENT, heard);
    setup();
    fireEvent.keyDown(document, { key: "K", metaKey: true });
    await userEvent.click(screen.getByRole("option", { name: "Add income" }));
    await waitFor(() => expect(heard).toHaveBeenCalled());
    window.removeEventListener(ADD_EVENT, heard);
  });
  it("never opens over the PIN screen", () => {
    render(<><div className="lock-screen" /><CommandPalette /></>);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("import", () => {
  const choose = async (text: string, name = "bank.csv") => {
    const f = new File([text], name, { type: "text/csv" });
    Object.defineProperty(f, "text", { value: async () => text });
    await act(async () => { fireEvent.change(screen.getByLabelText("CSV file"), { target: { files: [f] } }); });
  };
  const CSV = "Date,Description,Debit,Credit,Category\n05/12/2026,Imtiaz,1500,,Food\n06/12/2026,Salary,,90000,\n,Total,,,";
  const open = async (routes: Parameters<typeof fakeApi>[0] = {}) => {
    use({ "POST /transactions/import": (c: { body: unknown }) => { const b = c.body as { dry_run?: boolean; rows: unknown[] }; return b.dry_run ? { duplicates: [1] } : { added: b.rows.length }; }, ...routes });
    renderApp(<ImportPage />);
    await screen.findByText("Choose a CSV file");
  };
  const sent = () => api.sent("POST", "/transactions/import").map((c) => c.body as { dry_run?: boolean; rows: { id: string; note: string }[]; create_missing?: boolean }).filter((b) => !b.dry_run);

  it("previews, leaves out what is already saved, imports and can be undone", async () => {
    await open({ "POST /transactions/bulk-delete": { deleted: 1 } });
    await choose(CSV);
    const go = await screen.findByRole("button", { name: "Import 1 transaction" });
    expect(screen.getByText(/already saved$/)).toBeInTheDocument();
    expect(screen.getByText(/1 row without a usable date/)).toBeInTheDocument();
    await userEvent.click(go);
    expect(await screen.findByRole("heading", { name: "1 transaction added" })).toBeInTheDocument();
    expect(sent()[0]).toMatchObject({ create_missing: true, rows: [{ note: "Imtiaz", label: "Food", type: "expense", amount: 1500 }] });
    expect(s.clear).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Undo this import" }));
    await waitFor(() => expect(api.sent("POST", "/transactions/bulk-delete")[0].body).toEqual({ ids: [sent()[0].rows[0].id] }));
    expect(await screen.findByText("Import undone")).toBeInTheDocument();
  });
  it("can add the repeats anyway", async () => {
    await open();
    await choose(CSV);
    await userEvent.click(await screen.findByLabelText(/Add the 1 already saved again/));
    await userEvent.click(screen.getByLabelText(/Create categories/));
    await userEvent.click(screen.getByRole("button", { name: "Import 2 transactions" }));
    await waitFor(() => expect(sent()[0]).toMatchObject({ create_missing: false }));
    expect(sent()[0].rows).toHaveLength(2);
  });
  it("sends the same ids again after a failure, so nothing is added twice", async () => {
    let fail = true;
    await open({ "POST /transactions/import": (c: { body: unknown }) => { if ((c.body as { dry_run?: boolean }).dry_run) return { duplicates: [] }; if (fail) { fail = false; return new Error("Cannot reach the server."); } return { added: 2 }; } });
    await choose(CSV);
    await userEvent.click(await screen.findByRole("button", { name: "Import 2 transactions" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Press Import again/);
    await userEvent.click(screen.getByRole("button", { name: "Import 2 transactions" }));
    await screen.findByRole("heading", { name: "2 transactions added" });
    expect(sent()[1].rows.map((r) => r.id)).toEqual(sent()[0].rows.map((r) => r.id));
  });
  it("lets the columns be corrected", async () => {
    await open();
    await choose("Date,Info,Amount\n05/12/2026,Shop,20");
    await userEvent.selectOptions(await screen.findByLabelText("Description"), "Info");
    expect(await screen.findByText("Shop")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Amounts with no sign are"), "income");
    expect(screen.getByText("Shop").closest("li")).toHaveTextContent("+");
    await userEvent.selectOptions(screen.getByLabelText("Dates are written"), "mdy");
    expect(screen.getByText(/May 12/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Amount (one column)"), "Not in this file");
    expect(screen.getByRole("alert")).toHaveTextContent(/Choose the date column/);
    await userEvent.click(screen.getByRole("button", { name: "Choose another file" }));
    expect(screen.getByText("Choose a CSV file")).toBeInTheDocument();
  });
  it.each([
    ["x", "statement.xlsx", /not a CSV file/], ["hello", "a.csv", /could not find a row of headings/], ["Date,Amount", "a.csv", /no transactions under them/],
    ["Date,Amount\n" + "2026-12-01,1\n".repeat(4001), "a.csv", /4,001 rows/], ["x".repeat(2 * 1024 * 1024 + 1), "a.csv", /larger than 2 MB/],
  ])("explains a file it cannot use", async (text, name, want) => {
    await open();
    await choose(text, name);
    expect(await screen.findByRole("alert")).toHaveTextContent(want);
  });
  it("says when no row can be read, or the repeat check fails", async () => {
    await open({ "POST /transactions/import": () => new Error("down") });
    await choose("Date,Amount\nsoon,20");
    expect(await screen.findByRole("alert")).toHaveTextContent(/None of the rows/);
    await userEvent.click(screen.getByRole("button", { name: "Choose another file" }));
    await choose(CSV);
    expect(await screen.findByText(/could not check for repeats: down/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Checking for repeats..." })).toBeDisabled();
  });
});

const FC = { today: "2026-12-28", until: "2027-02-26", items: [{ id: "a", date: "2027-01-01", type: "expense", amount: 1000, note: "Rent", frequency: "monthly" }, { id: "b", date: "2027-02-05", type: "income", amount: 5000, note: null, frequency: "monthly" }], income: 5000, bills: 1000, everydaySpend: 100, startingCash: 500, balance: [{ date: "2026-12-28", balance: 500 }, { date: "2027-01-01", balance: -900 }], lowest: { date: "2027-01-01", balance: -900 }, leftToSpend: 3800 };

describe("upcoming", () => {
  it("warns before the money runs out and lists what is due by month", async () => {
    use({ "/forecast": FC });
    renderApp(<UpcomingPage />);
    expect(await screen.findByText("You could run short by")).toBeInTheDocument();
    expect(screen.getByText(/usual .*100 a day/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "January 2027" })).toBeInTheDocument();
    expect(await screen.findByText("2 points")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "90 days" }));
    await waitFor(() => expect(api.calls.some((c) => c.path === "/forecast?days=90")).toBe(true));
  });
  it("shows what is left to spend this month next to the cash in the bank", async () => {
    use({ "/forecast": FC });
    renderApp(<UpcomingPage />);
    const now = await screen.findByLabelText("What you have now");
    expect(within(now).getByText("Left to spend this month")).toBeInTheDocument();
    expect(within(now).getByText(/3,800/)).toBeInTheDocument();
    expect(within(now).getByText("Cash in the bank")).toBeInTheDocument();
    expect(within(now).getByText(/500/)).toBeInTheDocument();
  });
  it("says so when this month is already over its income", async () => {
    use({ "/forecast": { ...FC, leftToSpend: -250 } });
    renderApp(<UpcomingPage />);
    const now = await screen.findByLabelText("What you have now");
    expect(within(now).getByText("Over this month's income by")).toBeInTheDocument();
    expect(within(now).getByText(/250/)).toBeInTheDocument();
    expect(within(now).queryByText(/-/)).not.toBeInTheDocument();
  });
  it("still shows what is left to spend when there is no bank cash recorded", async () => {
    use({ "/forecast": { ...FC, startingCash: null, balance: [], lowest: null } });
    renderApp(<UpcomingPage />);
    const now = await screen.findByLabelText("What you have now");
    expect(within(now).getByText(/3,800/)).toBeInTheDocument();
    expect(within(now).queryByText("Cash in the bank")).not.toBeInTheDocument();
  });
  it("shows it on the empty page too, so the page is useful before any bill is set up", async () => {
    use({ "/forecast": { ...FC, items: [], income: 0, bills: 0 } });
    renderApp(<UpcomingPage />);
    const now = await screen.findByLabelText("What you have now");
    expect(within(now).getByText("Left to spend this month")).toBeInTheDocument();
  });
  it("opens on 30 days, and the other periods are one tap away", async () => {
    use({ "/forecast": FC });
    renderApp(<UpcomingPage />);
    await screen.findByText(/Bills due in the next 30 days/);
    expect(screen.getByRole("tab", { name: "30 days" })).toHaveAttribute("aria-selected", "true");
    expect(api.calls.some((c) => c.path === "/forecast?days=30")).toBe(true);
    expect(api.calls.some((c) => c.path === "/forecast?days=60")).toBe(false);
    await userEvent.click(screen.getByRole("tab", { name: "60 days" }));
    await waitFor(() => expect(api.calls.some((c) => c.path === "/forecast?days=60")).toBe(true));
  });
  it("leads with the bills that are due, and the cash outlook comes after the list", async () => {
    use({ "/forecast": FC });
    renderApp(<UpcomingPage />);
    const bills = await screen.findByText(/Bills due in the next 30 days/);
    const month = screen.getByRole("heading", { name: "January 2027" });
    const outlook = screen.getByRole("heading", { name: "Cash outlook" });
    expect(bills.compareDocumentPosition(month) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(month.compareDocumentPosition(outlook) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText(/5,000 is coming in/)).toBeInTheDocument();
  });
  it("shows how the cash figure is worked out", async () => {
    use({ "/forecast": FC });
    renderApp(<UpcomingPage />);
    const how = await screen.findByText(/How this is worked out/);
    expect(how).toHaveTextContent(/500 in cash today/);
    expect(how).toHaveTextContent(/usual .*100 a day on everything that does not repeat/);
    expect(how).toHaveTextContent(/3,000 over 30 days/);
    expect(how).toHaveTextContent(/plus the income and minus the bills listed above/);
  });
  it("says when everyday spending is not counted yet", async () => {
    use({ "/forecast": { ...FC, everydaySpend: null } });
    renderApp(<UpcomingPage />);
    expect(await screen.findByText(/Everyday spending is not counted yet/)).toBeInTheDocument();
    expect(screen.queryByText(/on everything that does not repeat/)).not.toBeInTheDocument();
  });
  it("points out when no repeating income is counted", async () => {
    use({ "/forecast": { ...FC, items: [FC.items[0]], income: 0 } });
    renderApp(<UpcomingPage />);
    expect(await screen.findByText(/No repeating income is due/)).toBeInTheDocument();
    expect(screen.getByText(/No repeating income is counted/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Add your salary as a repeating item/ })).toBeInTheDocument();
  });
  it("asks for cash when there is none", async () => {
    use({ "/forecast": { ...FC, startingCash: null, balance: [], lowest: null } });
    renderApp(<UpcomingPage />);
    expect(await screen.findByRole("link", { name: /Add your cash/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "January 2027" })).toBeInTheDocument();
  });
  it("shows no cash figure when nothing repeating is due, and asks for the real inputs", async () => {
    use({ "/forecast": { ...FC, items: [], income: 0, bills: 0 } });
    renderApp(<UpcomingPage />);
    expect(await screen.findByText(/Nothing repeating is due in the next 30 days/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Add rent, salary or a subscription/ })).toBeInTheDocument();
    expect(screen.queryByText("You could run short by")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Cash outlook" })).not.toBeInTheDocument();
    expect(screen.queryByText("2 points")).not.toBeInTheDocument();
  });
  it("shows a failure", async () => {
    use({ "/forecast": new Error("nope") });
    renderApp(<UpcomingPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("nope");
  });
  it("the dashboard list shows the next few, or how to start", async () => {
    use({ "/forecast": FC });
    const { unmount } = renderApp(<ComingUp />);
    expect(await screen.findByText("Rent")).toBeInTheDocument();
    unmount();
    use({ "/forecast": { ...FC, items: [] } });
    renderApp(<ComingUp />);
    expect(await screen.findByText(/Nothing due/)).toBeInTheDocument();
  });
});

describe("year report", () => {
  const R = { year: "2026", currency: "PKR", partial: true, months: Array.from({ length: 12 }, (_, i) => ({ month: `2026-${String(i + 1).padStart(2, "0")}`, income: 10, spent: 5 })), totals: { income: 1000, spent: 600, net: 400, savingsRate: 40, averageSpent: 50, previousIncome: 900, previousSpent: 700 }, best: { month: "2026-03", net: 90 }, worst: { month: "2026-07", net: -20 }, categories: [{ name: "Food", total: 600, share: 100, previous: 300 }], sources: [{ name: "Salary", total: 1000, share: 100 }] };
  it("shows the year and steps back", async () => {
    use({ "/reports/yearly": R });
    renderApp(<YearReport />);
    expect(await screen.findByText("40% of what you earned")).toBeInTheDocument();
    expect(screen.getByText(/March was the best month/)).toBeInTheDocument();
    expect(screen.getByText(/300 the year before/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next year" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Previous year" }));
    await waitFor(() => expect(api.calls.at(-1)!.path).toBe(`/reports/yearly?year=${new Date().getFullYear() - 1}`));
  });
  it("handles overspending, an empty year and a failure", async () => {
    use({ "/reports/yearly": { ...R, totals: { ...R.totals, net: -50, savingsRate: -5 }, categories: [], sources: [], best: null } });
    let v = renderApp(<YearReport />);
    expect(await screen.findByText("Overspent")).toBeInTheDocument();
    v.unmount();
    use({ "/reports/yearly": { ...R, totals: { ...R.totals, income: 0, spent: 0, net: 0, savingsRate: null } } });
    v = renderApp(<YearReport />);
    expect(await screen.findByText("Nothing was recorded in 2026.")).toBeInTheDocument();
    v.unmount();
    use({ "/reports/yearly": new Error("bad") });
    renderApp(<YearReport />);
    expect(await screen.findByRole("alert")).toHaveTextContent("bad");
  });
  it("folds the smallest categories together", () => {
    render(<Breakdown rows={topRows(Array.from({ length: 9 }, (_, i) => ({ name: `C${i}`, color: "#111", value: 9 - i })))} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByText("3 smaller ones")).toBeInTheDocument();
  });
});

describe("picking several transactions", () => {
  const month = monthKey(new Date());
  const tx = (n: number, over = {}) => ({ id: uid(n), type: "expense", amount: n, occurred_on: "2026-12-01", note: `T${n}`, category_id: null, income_source_id: null, ...over });
  const open = async () => {
    use({ [`/transactions?month=${month}`]: [tx(1), tx(2), tx(3)], "/categories": [{ id: uid(50), name: "Food", color: "#111111" }], "POST /transactions/bulk-delete": { deleted: 2 }, "POST /transactions/bulk-category": { updated: 3 } });
    renderApp(<TransactionsPage />);
    await screen.findByText("T1");
    await userEvent.click(screen.getByRole("button", { name: "Select several" }));
  };
  it("deletes the chosen ones after asking", async () => {
    await open();
    const bar = within(screen.getByRole("region", { name: "Selected transactions" }));
    expect(bar.getByRole("button", { name: "Delete" })).toBeDisabled();
    const boxes = screen.getAllByRole("checkbox", { name: /^Select/ });
    for (const i of [0, 1, 2, 2]) await userEvent.click(boxes[i]);
    expect(bar.getByText("2 selected")).toBeInTheDocument();
    await userEvent.click(bar.getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith("Delete 2 transactions? This cannot be undone.");
    expect(await screen.findByText("2 transactions deleted")).toBeInTheDocument();
    expect(api.sent("POST", "/transactions/bulk-delete")[0].body).toEqual({ ids: [uid(1), uid(2)] });
    expect(screen.queryByRole("region", { name: "Selected transactions" })).toBeNull();
  });
  it("files them all under a category", async () => {
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Select all shown" }));
    await userEvent.selectOptions(screen.getByLabelText("Move to category"), uid(50));
    expect(await screen.findByText("3 transactions moved to Food")).toBeInTheDocument();
  });
  it("opens on a search handed over in the address", async () => {
    window.history.replaceState(null, "", "/transactions?q=Netflix");
    use({ "/transactions/search": { items: [tx(9, { note: "Netflix" })], total: 1 } });
    renderApp(<TransactionsPage />);
    expect(await screen.findByText("1 match")).toBeInTheDocument();
    expect(screen.getByLabelText("Period")).toHaveValue("all");
    expect(window.location.search).toBe("");
  });
});

it("a payment that looks monthly fills in the form", async () => {
  use({ "/recurring/suggestions": [{ type: "expense", note: "Netflix", amount: 1500, category_id: null, income_source_id: null, times: 3, last_on: "2026-12-21" }] });
  renderApp(<RecurringPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Make Netflix repeat" }));
  const form = within(screen.getByRole("dialog"));
  expect(form.getByDisplayValue("Netflix")).toBeInTheDocument();
  expect(form.getByDisplayValue("1500")).toBeInTheDocument();
});

describe("signing out", () => {
  it("clears what was left on the device but keeps entries waiting to sync", async () => {
    for (const k of ["cl-space", "coinleaf.lastUser", "coinleaf.lists.u1", "coinleaf.queue.u1"]) localStorage.setItem(k, "[]");
    const Probe = () => { const t = useToast(); const { notes } = useNotifications(); return <button onClick={() => t.success("Rs 500")}>{notes.length} notes</button>; };
    render(<ToastProvider><Probe /></ToastProvider>);
    await userEvent.click(screen.getByRole("button", { name: "0 notes" }));
    expect(sessionStorage.getItem("cl-notes")).toContain("Rs 500");
    await act(() => endSession());
    expect(Object.keys(localStorage)).toEqual(["coinleaf.queue.u1"]);
    expect(sessionStorage.getItem("cl-notes")).toBeNull();
    expect(screen.getByRole("button", { name: "0 notes" })).toBeInTheDocument();
  });
  it("reports whether the other devices were signed out", async () => {
    expect(await endOtherSessions()).toBe(true);
    s.signOut.mockResolvedValueOnce({ error: new Error("x") });
    expect(await endOtherSessions()).toBe(false);
  });
});

describe("proving who you are", () => {
  it("needs only the password without two-step sign-in", async () => {
    await confirmIdentity("a@b.c", "pw", "", "wrong");
    expect(s.challenge).not.toHaveBeenCalled();
    s.signIn.mockResolvedValue({ error: {} });
    await expect(confirmIdentity("a@b.c", "pw", "", "wrong")).rejects.toThrow("wrong");
  });
  it("needs the code as well with it, and asks before starting a new session", async () => {
    s.factors = [{ id: "f1" }];
    await expect(confirmIdentity("a@b.c", "pw", "", "wrong")).rejects.toThrow(CODE_NEEDED);
    expect(s.signIn).not.toHaveBeenCalled();
    await confirmIdentity("a@b.c", "pw", "123456", "wrong");
    expect(s.challenge).toHaveBeenCalledWith({ factorId: "f1", code: "123456" });
  });
});
