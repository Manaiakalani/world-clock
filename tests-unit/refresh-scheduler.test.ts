import test from "node:test";
import assert from "node:assert/strict";
import { createRefreshScheduler } from "../src/lib/refresh-scheduler.ts";

function harness(options: { hidden?: boolean; start?: number; intervalMs?: number } = {}) {
  let current = options.start ?? 10_000;
  let hidden = options.hidden ?? false;
  let nextId = 1;
  let refreshes = 0;
  const timers = new Map<number, { callback: () => void; ms: number }>();
  const listeners = new Set<() => void>();

  const scheduler = createRefreshScheduler({
    intervalMs: options.intervalMs ?? 1_000,
    now: () => current,
    isHidden: () => hidden,
    setTimer: (callback, ms) => {
      const id = nextId++;
      timers.set(id, { callback, ms });
      return id as unknown as ReturnType<typeof setInterval>;
    },
    clearTimer: (handle) => {
      timers.delete(handle as unknown as number);
    },
    subscribeVisibility: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onRefresh: () => {
      refreshes++;
    },
  });

  return {
    scheduler,
    timers,
    listeners,
    advance(ms: number) {
      current += ms;
    },
    setHidden(next: boolean, notify = true) {
      hidden = next;
      if (notify) listeners.forEach((listener) => listener());
    },
    tickAll() {
      for (const { callback } of [...timers.values()]) callback();
    },
    refreshes: () => refreshes,
  };
}

test("schedules one timer while visible and is idempotent on repeated start", () => {
  const h = harness();
  h.scheduler.start();
  h.scheduler.start();
  assert.equal(h.timers.size, 1);
  assert.equal(h.listeners.size, 1);
  assert.equal([...h.timers.values()][0].ms, 1_000);

  h.tickAll();
  assert.equal(h.refreshes(), 1);
  h.tickAll();
  assert.equal(h.refreshes(), 2);
});

test("does not start a timer while the document is hidden", () => {
  const h = harness({ hidden: true });
  h.scheduler.start();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listeners.size, 1);

  h.setHidden(false);
  assert.equal(h.timers.size, 1);
  assert.equal(h.refreshes(), 0);
});

test("pauses while hidden, resumes with one timer, and catches up when overdue", () => {
  const h = harness();
  h.scheduler.start();
  assert.equal(h.timers.size, 1);

  h.setHidden(true);
  assert.equal(h.timers.size, 0);
  h.setHidden(true);
  assert.equal(h.timers.size, 0);

  h.advance(5_000);
  h.setHidden(false);
  assert.equal(h.timers.size, 1);
  assert.equal(h.refreshes(), 1, "overdue refresh runs on becoming visible");

  // Repeated visible notifications must not create duplicate timers or refreshes.
  h.setHidden(false);
  assert.equal(h.timers.size, 1);
  assert.equal(h.refreshes(), 1);
});

test("does not catch up when returning before the interval elapsed", () => {
  const h = harness();
  h.scheduler.start();
  h.advance(200);
  h.setHidden(true);
  h.advance(300);
  h.setHidden(false);
  assert.equal(h.timers.size, 1);
  assert.equal(h.refreshes(), 0);
});

test("markRefreshed resets the catch-up window", () => {
  const h = harness();
  h.scheduler.start();
  h.setHidden(true);
  h.advance(5_000);
  h.scheduler.markRefreshed();
  h.setHidden(false);
  assert.equal(h.timers.size, 1);
  assert.equal(h.refreshes(), 0);
});

test("timer callback is a no-op if hidden before the visibility event fires", () => {
  const h = harness();
  h.scheduler.start();
  h.setHidden(true, false);
  h.tickAll();
  assert.equal(h.refreshes(), 0);
});

test("stop clears the timer and listener and is idempotent", () => {
  const h = harness();
  h.scheduler.start();
  h.scheduler.stop();
  h.scheduler.stop();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listeners.size, 0);
});
