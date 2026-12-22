import { startTransition, Suspense, use, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { onTestFinished } from "vitest";

import { renderThemed } from "./themed-browser-render";

/**
 * A sibling that suspends on a promise the test resolves, as a lazy part of the page would.
 *
 * @returns The suspending component, `release` to resolve its promise, and `suspending`, which
 *   settles once a render reaches the component and suspends.
 */
export function createSuspender() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reached: () => void = () => undefined;
  const suspending = new Promise<void>((resolve) => {
    reached = resolve;
  });
  function Suspender({ suspend }: { suspend: boolean }) {
    if (suspend) {
      reached();
      use(pending);
    }
    return null;
  }
  return { Suspender, release: () => release(), suspending };
}

/**
 * Renders `view(false)` beside a sibling that suspends on demand, under one Suspense boundary.
 *
 * @param view - What to render, given whether the transition's props apply.
 * @returns The host element, and `startPendingTransition`, which renders `view(true)` in a
 *   transition that suspends and settles once it has. React keeps `view(false)` on screen, and the
 *   next update discards the transition's render.
 */
export function renderBesideSuspender(view: (next: boolean) => ReactNode) {
  const { Suspender, release, suspending } = createSuspender();
  onTestFinished(release);
  let setNext: (next: boolean) => void = () => undefined;
  function Host(): ReactElement {
    const [next, set] = useState(false);
    setNext = set;
    return (
      <Suspense fallback={<p>Waiting</p>}>
        {view(next)}
        <Suspender suspend={next} />
      </Suspense>
    );
  }
  const { host } = renderThemed(<Host />);
  return {
    host,
    startPendingTransition: async (): Promise<void> => {
      startTransition(() => setNext(true));
      await suspending;
    },
  };
}
