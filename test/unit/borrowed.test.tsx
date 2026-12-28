import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeApi, renderApp } from "../utils";

const h = vi.hoisted(() => ({ impl: (async () => []) as (p: string, o?: unknown) => Promise<unknown>, add: vi.fn(async (..._a: unknown[]) => ({ queued: false, saved: { id: "1" } })) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/api", () => ({ api: (p: string, o?: unknown) => h.impl(p, o), peek: () => undefined, setApiSpace: vi.fn(), clearApiCache: vi.fn() }));
vi.mock("@/lib/useUserId", () => ({ useUserId: () => "u1" }));
vi.mock("@/lib/offlineQueue", () => ({ addOrQueue: h.add, readLists: () => null, saveLists: vi.fn() }));

import QuickAddSheet from "@/components/transactions/QuickAddSheet";

beforeEach(() => {
  h.add.mockClear();
  h.impl = fakeApi({ "/assets": [], "/categories": [], "/income-sources": [], "/transactions": [] }).impl as typeof h.impl;
});

async function openIncome() {
  const user = userEvent.setup();
  renderApp(<QuickAddSheet />);
  await user.click(await screen.findByRole("button", { name: "Add a transaction" }));
  await user.click(screen.getByRole("button", { name: "Earned" }));
  await user.type(screen.getByLabelText("Amount"), "5000");
  return user;
}

describe("borrowed money", () => {
  it("is sent as borrowed, with no source or savings move", async () => {
    const user = await openIncome();
    await user.click(screen.getByLabelText("This is borrowed money"));
    expect(screen.queryByText("Source")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Add income" }));
    await waitFor(() => expect(h.add).toHaveBeenCalled());
    expect(h.add.mock.calls[0][1]).toMatchObject({ type: "income", amount: 5000, borrowed: true, income_source_id: null });
    expect(h.add.mock.calls[0][1]).not.toHaveProperty("savings");
  });

  it("is left out of ordinary income", async () => {
    const user = await openIncome();
    await user.click(screen.getByRole("button", { name: "Add income" }));
    await waitFor(() => expect(h.add).toHaveBeenCalled());
    expect(h.add.mock.calls[0][1]).not.toHaveProperty("borrowed");
  });
});
