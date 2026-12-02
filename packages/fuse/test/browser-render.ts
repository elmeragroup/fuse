import type { ReactNode } from "react";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach } from "vitest";

type BrowserRenderResult = {
  host: HTMLDivElement;
  rerender: (node: ReactNode) => void;
  unmount: () => void;
};

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

export function render(node: ReactNode): BrowserRenderResult {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const mount = (next: ReactNode): void => {
    flushSync(() => {
      root.render(next);
    });
  };
  mount(node);
  let didUnmount = false;
  const unmount = (): void => {
    if (didUnmount) {
      return;
    }
    didUnmount = true;
    flushSync(() => {
      root.unmount();
    });
    host.remove();
  };
  cleanups.push(unmount);
  return { host, rerender: mount, unmount };
}

/**
 * Waits until the work React can run now has drained, so a test can assert that a dehydrated
 * boundary was left alone rather than not yet touched by a retry the last commit scheduled.
 *
 * React's scheduler runs each slice of work as a posted task and posts the next slice before it
 * yields, and an update scheduled in a microtask posts its task before the microtask ends. A
 * background-priority task runs only when no task of higher priority is runnable, so it runs
 * once that work has drained, however long it takes. Delayed work is not covered: a background
 * task can run while timers are still pending, such as the one React sets to throttle a Suspense
 * reveal, so work behind a timer may run after this resolves.
 *
 * Not an idle callback: while a streamed boundary is still pending, Linux Chromium starts no idle
 * period as long as other tasks keep arriving, even a timer every 10 ms, so `requestIdleCallback`
 * starved past the test timeout on CI where macOS Chromium ran it at once.
 *
 * WebKit has no `scheduler.postTask`; only tests in the Chromium `browser` project call this.
 */
export async function settleScheduledWork(): Promise<void> {
  await scheduler.postTask(() => undefined, { priority: "background" });
}
