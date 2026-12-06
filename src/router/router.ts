import { screenFromHash, type Screen } from "./routes";

export type RouterOptions = {
  window?: Window;
  fallback?: Screen;
  onRoute: (screen: Screen) => void;
};

export type Router = {
  start: () => void;
  stop: () => void;
  go: (screen: Screen) => void;
  current: () => Screen;
};

export function createRouter(options: RouterOptions): Router {
  const win = options.window ?? globalThis.window;
  const fallback = options.fallback ?? "day";
  let started = false;
  let current = screenFromHash(win.location.hash, fallback);

  const notify = () => {
    const next = screenFromHash(win.location.hash, fallback);
    const changed = next !== current;
    current = next;
    if (started && (changed || !win.location.hash)) options.onRoute(next);
  };

  const onHashChange = () => notify();

  return {
    start() {
      if (started) return;
      started = true;
      win.addEventListener("hashchange", onHashChange);
      if (!win.location.hash) {
        win.location.hash = fallback;
        return;
      }
      options.onRoute(current);
    },
    stop() {
      if (!started) return;
      started = false;
      win.removeEventListener("hashchange", onHashChange);
    },
    go(screen) {
      const nextHash = `#${screen}`;
      if (win.location.hash === nextHash) {
        current = screen;
        options.onRoute(screen);
        return;
      }
      win.location.hash = nextHash;
    },
    current() {
      return current;
    }
  };
}
