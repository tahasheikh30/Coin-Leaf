import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeApi, renderApp } from "../utils";

const s = vi.hoisted(() => ({ impl: (async () => ({})) as (p: string, o?: unknown) => Promise<unknown>, peek: vi.fn(() => undefined) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/rates" }));
vi.mock("@/lib/api", () => ({ api: (p: string, o?: unknown) => s.impl(p, o), peek: s.peek, setApiSpace: vi.fn(), clearApiCache: vi.fn(), requestsWaiting: () => 0, API_URL: "http://api.test" }));

import RatesPage from "@/app/(app)/rates/page";

const at = "2026-12-07T09:30:00.000Z";
const rates = (over: Record<string, unknown> = {}) => ({
  gramsPerTola: 11.6638038,
  gold: { perTola: 400_000, perGram: 34_295.5, karat: 24, source: "xaus", fetchedAt: at, stale: false },
  silver: { perTola: 5_000, perGram: 428.7, source: "xaus+fx", fetchedAt: at, stale: false },
  ...over,
});
const use = (routes: Parameters<typeof fakeApi>[0]) => { s.impl = fakeApi({ "/households/me": { household: null }, ...routes }).impl as typeof s.impl; };
beforeEach(() => s.peek.mockReturnValue(undefined));

describe("Gold and silver rates page", () => {
  it("shows gold and silver per tola", async () => {
    use({ "/rates": rates() });
    renderApp(<RatesPage />);
    await waitFor(() => expect(screen.getByTestId("rate-gold")).toHaveTextContent(/400,000/));
    expect(screen.getByTestId("rate-gold")).toHaveTextContent(/per tola/);
    expect(screen.getByTestId("rate-silver")).toHaveTextContent(/5,000/);
  });
  it("works out the value of a weight in tola", async () => {
    use({ "/rates": rates() });
    renderApp(<RatesPage />);
    await waitFor(() => expect(screen.getByTestId("rates-gold-value")).toHaveTextContent(/400,000/));
    const input = screen.getByLabelText("Weight in tola");
    const user = userEvent.setup();
    await user.clear(input);
    await user.type(input, "2.5");
    expect(screen.getByTestId("rates-gold-value")).toHaveTextContent(/1,000,000/);
    expect(screen.getByTestId("rates-silver-value")).toHaveTextContent(/12,500/);
    expect(screen.getByText("That is 29.16 grams.")).toBeInTheDocument();
  });
  it("says so when one price is unavailable", async () => {
    use({ "/rates": rates({ silver: null }) });
    renderApp(<RatesPage />);
    expect(await screen.findByText(/silver price is not available/)).toBeInTheDocument();
    expect(screen.getByTestId("rate-gold")).toHaveTextContent(/400,000/);
    expect(screen.getByTestId("rates-silver-value")).toHaveTextContent("Not available");
  });
  it("marks a last known price", async () => {
    use({ "/rates": rates({ gold: { perTola: 400_000, perGram: 34_295.5, karat: 24, source: "xaus", fetchedAt: at, stale: true } }) });
    renderApp(<RatesPage />);
    await waitFor(() => expect(screen.getByTestId("rate-gold")).toHaveTextContent(/Last known price from/));
  });
  it("refreshes on request and shows a load error", async () => {
    let n = 0;
    use({ "/rates": () => (n++ === 0 ? rates() : rates({ gold: { perTola: 410_000, perGram: 35_000, karat: 24, source: "xaus", fetchedAt: at, stale: false } })) });
    renderApp(<RatesPage />);
    await waitFor(() => expect(screen.getByTestId("rate-gold")).toHaveTextContent(/400,000/));
    await userEvent.click(screen.getByRole("button", { name: "Refresh rates" }));
    await waitFor(() => expect(screen.getByTestId("rate-gold")).toHaveTextContent(/410,000/));
  });
  it("shows an error when the rates cannot be loaded", async () => {
    use({ "/rates": new Error("Rates are unavailable") });
    renderApp(<RatesPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Rates are unavailable");
  });
});
