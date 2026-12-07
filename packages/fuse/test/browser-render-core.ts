import type { ReactNode } from "react";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

// `render` without Vitest, for a page outside a test run such as the parity gallery.
// `browser-render.ts` re-exports it and unmounts every root after each test.

type BrowserRenderResult = {
  host: HTMLDivElement;
  rerender: (node: ReactNode) => void;
  unmount: () => void;
};

const cleanups: Array<() => void> = [];

/** Unmounts every root `render` mounted that is still on the page. */
export function unmountAll(): void {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
}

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
