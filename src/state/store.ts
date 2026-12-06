export type Listener<T> = (state: T, previous: T) => void;

export type Store<T> = {
  getState: () => T;
  setState: (next: T | ((previous: T) => T)) => T;
  subscribe: (listener: Listener<T>) => () => void;
};

export function createStore<T>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<Listener<T>>();

  return {
    getState() {
      return state;
    },
    setState(next) {
      const previous = state;
      state = typeof next === "function" ? (next as (previous: T) => T)(previous) : next;
      for (const listener of [...listeners]) listener(state, previous);
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

export type AsyncStatus = "idle" | "loading" | "ready" | "error" | "stale";

export type AsyncSlice<T> = {
  status: AsyncStatus;
  data: T;
  error: string | null;
  updatedAt: number | null;
};

export function idleSlice<T>(data: T): AsyncSlice<T> {
  return { status: "idle", data, error: null, updatedAt: null };
}

export function loadingSlice<T>(data: T): AsyncSlice<T> {
  return { status: "loading", data, error: null, updatedAt: null };
}

export function readySlice<T>(data: T, now: number = Date.now()): AsyncSlice<T> {
  return { status: "ready", data, error: null, updatedAt: now };
}

export function errorSlice<T>(data: T, error: string): AsyncSlice<T> {
  return { status: "error", data, error, updatedAt: null };
}

export function staleSlice<T>(slice: AsyncSlice<T>): AsyncSlice<T> {
  return { ...slice, status: "stale", error: null };
}
