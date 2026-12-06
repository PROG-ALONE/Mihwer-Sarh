import { describe, expect, it, vi } from "vitest";
import {
  createStore,
  errorSlice,
  idleSlice,
  loadingSlice,
  readySlice,
  staleSlice
} from "../../src/state/store";

describe("store", () => {
  it("notifies subscribers with current and previous state", () => {
    const store = createStore({ count: 0 });
    const listener = vi.fn();
    store.subscribe(listener);
    store.setState((state) => ({ count: state.count + 1 }));
    expect(store.getState()).toEqual({ count: 1 });
    expect(listener).toHaveBeenCalledWith({ count: 1 }, { count: 0 });
  });

  it("unsubscribes cleanly", () => {
    const store = createStore({ count: 0 });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.setState({ count: 2 });
    expect(listener).not.toHaveBeenCalled();
  });

  it("models async states without collapsing data", () => {
    const idle = idleSlice<string[]>([]);
    expect(idle.status).toBe("idle");
    expect(loadingSlice(idle.data).status).toBe("loading");
    expect(readySlice(["a"], 10)).toEqual({ status: "ready", data: ["a"], error: null, updatedAt: 10 });
    expect(errorSlice(idle.data, "failed").error).toBe("failed");
    expect(staleSlice(readySlice(["a"], 10))).toEqual({ status: "stale", data: ["a"], error: null, updatedAt: 10 });
  });
});
