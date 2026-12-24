export interface RefreshScheduler {
  /** Begin watching visibility and schedule the refresh timer (idempotent). */
  start(): void;
  /** Clear the timer and detach listeners (idempotent). */
  stop(): void;
  /** Record that a refresh just ran so hidden→visible catch-up uses it. */
  markRefreshed(at?: number): void;
}

export interface RefreshSchedulerDeps {
  intervalMs: number;
  onRefresh: () => void;
  now?: () => number;
  isHidden?: () => boolean;
  setTimer?: (callback: () => void, ms: number) => ReturnType<typeof setInterval>;
  clearTimer?: (handle: ReturnType<typeof setInterval>) => void;
  subscribeVisibility?: (listener: () => void) => () => void;
}

/**
 * Owns exactly one refresh interval. While the document is hidden the timer is
 * cleared rather than left ticking; when the page becomes visible again a
 * single timer restarts and an overdue refresh runs immediately.
 */
export function createRefreshScheduler(
  deps: RefreshSchedulerDeps
): RefreshScheduler {
  const now = deps.now ?? (() => Date.now());
  const isHidden =
    deps.isHidden ??
    (() => typeof document !== "undefined" && document.hidden);
  const setTimer =
    deps.setTimer ?? ((callback, ms) => setInterval(callback, ms));
  const clearTimer =
    deps.clearTimer ?? ((handle) => clearInterval(handle));
  const subscribeVisibility =
    deps.subscribeVisibility ??
    ((listener) => {
      if (typeof document === "undefined") return () => {};
      document.addEventListener("visibilitychange", listener);
      return () => document.removeEventListener("visibilitychange", listener);
    });

  let timer: ReturnType<typeof setInterval> | null = null;
  let unsubscribe: (() => void) | null = null;
  let started = false;
  let lastRefresh = now();

  const stopTimer = () => {
    if (timer === null) return;
    clearTimer(timer);
    timer = null;
  };

  const startTimer = () => {
    // Guard against duplicate timers from repeated visibility events or
    // start() calls.
    if (timer !== null || isHidden()) return;
    timer = setTimer(() => {
      if (isHidden()) return;
      lastRefresh = now();
      deps.onRefresh();
    }, deps.intervalMs);
  };

  const handleVisibility = () => {
    if (isHidden()) {
      stopTimer();
      return;
    }
    if (now() - lastRefresh >= deps.intervalMs) {
      lastRefresh = now();
      deps.onRefresh();
    }
    startTimer();
  };

  return {
    start() {
      if (started) return;
      started = true;
      unsubscribe = subscribeVisibility(handleVisibility);
      startTimer();
    },
    stop() {
      if (!started) return;
      started = false;
      stopTimer();
      unsubscribe?.();
      unsubscribe = null;
    },
    markRefreshed(at = now()) {
      lastRefresh = at;
    },
  };
}
