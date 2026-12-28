import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AllProviders } from "../utils";

const s = vi.hoisted(() => ({ api: vi.fn(), peek: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/" }));
vi.mock("@/lib/api", () => ({ api: s.api, peek: s.peek, setApiSpace: vi.fn(), clearApiCache: vi.fn(), requestsWaiting: () => 0, API_URL: "http://api.test" }));

import { useAction } from "@/lib/useAction";
import { useData } from "@/lib/useData";
import { useEditor } from "@/lib/useEditor";

const waiting = new Map<string, { done: (v: unknown) => void; fail: (e: Error) => void }>();
beforeEach(() => {
  waiting.clear();
  s.peek.mockReset();
  s.api.mockReset();
  s.api.mockImplementation((path: string) => new Promise((done, fail) => waiting.set(path, { done, fail })));
});
const answer = (path: string, value: unknown) => act(async () => waiting.get(path)!.done(value));

describe("useData", () => {
  const open = (path: string | null) => renderHook(({ path }) => useData<string>(path), { initialProps: { path } });
  it("shows the last known answer, then the fresh one", async () => {
    s.peek.mockReturnValue("known");
    const { result } = open("/a");
    expect([result.current.data, result.current.loading, result.current.loaded]).toEqual(["known", true, true]);
    await answer("/a", "fresh");
    expect([result.current.data, result.current.loading]).toEqual(["fresh", false]);
  });
  it("ignores a late answer for an address that was left", async () => {
    const { result, rerender } = open("/a");
    rerender({ path: "/b" });
    await answer("/b", "b");
    await answer("/a", "a");
    expect(result.current.data).toBe("b");
  });
  it("keeps what it has when loading the same address again fails", async () => {
    const { result } = open("/a");
    await answer("/a", "a");
    void act(() => void result.current.reload());
    await act(async () => waiting.get("/a")!.fail(new Error("down")));
    expect([result.current.data, result.current.error]).toEqual(["a", "down"]);
  });
  it("never leaves another address's answer under an error", async () => {
    const { result, rerender } = open("/a");
    await answer("/a", "a");
    rerender({ path: "/b" });
    expect(result.current.data).toBe("a");
    await act(async () => waiting.get("/b")!.fail(new Error("down")));
    expect([result.current.data, result.current.error]).toEqual([undefined, "down"]);
  });
  it("asks for nothing without an address", () => {
    const { result } = open(null);
    expect([s.api.mock.calls.length, result.current.loading, result.current.loaded]).toEqual([0, false, true]);
  });
});

describe("useAction", () => {
  it("returns the value, and does not wait for what comes after", async () => {
    const after = vi.fn(() => new Promise(() => {}));
    const { result } = renderHook(() => useAction(after), { wrapper: AllProviders });
    const r = await act(() => result.current.run(async () => 7, "Done"));
    expect([r, after.mock.calls.length, result.current.busy]).toEqual([{ value: 7 }, 1, false]);
  });
  it("returns null after a failure and skips what comes after", async () => {
    const after = vi.fn();
    const { result } = renderHook(() => useAction(after), { wrapper: AllProviders });
    const r = await act(() => result.current.run(async () => { throw new Error("no"); }));
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect([r, after.mock.calls.length]).toEqual([null, 0]);
  });
});

describe("useEditor", () => {
  it("adds from blank, edits what it is given, and forgets both on closing", () => {
    const { result } = renderHook(() => useEditor(() => ({ name: "", size: "1" })));
    act(() => result.current.edit("x", { name: "Old", size: "9" }));
    act(() => result.current.bind("name").onChange({ target: { value: "New" } } as never));
    expect([result.current.id, result.current.values]).toEqual(["x", { name: "New", size: "9" }]);
    act(() => result.current.add({ size: "3" }));
    expect([result.current.id, result.current.open, result.current.values]).toEqual([null, true, { name: "", size: "3" }]);
    act(() => result.current.close());
    expect([result.current.open, result.current.values]).toEqual([false, { name: "", size: "1" }]);
  });
});
