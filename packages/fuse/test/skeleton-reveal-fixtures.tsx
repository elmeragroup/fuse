import { Suspense, use, useLayoutEffect, useState } from "react";
import type { ReactElement } from "react";

import { afterEach, beforeEach, expect, onTestFinished } from "vitest";

import { windowOf } from "@elmeragroup/fuse-core/dom/dom-node";

import { Button } from "../src/components/button/button";
import { SkeletonReveal } from "../src/components/skeleton/skeleton-reveal";
import { saveFailure } from "./failure-capture";
import { renderThemed } from "./themed-browser-render";

/** An invoice: a title and its lines. */
export type Invoice = { readonly title: string; readonly lines: readonly string[] };

/** The sample an invoice skeleton is drawn from: one line, shorter than `LONG`. */
export const SAMPLE: Invoice = { title: "Invoice 0000", lines: ["Due 1 January"] };

/** Loaded data: five lines, taller than the sample. */
export const LONG: Invoice = {
  title: "Invoice 4711",
  lines: ["Due 4 May", "Electricity 812 kr", "Grid rent 344 kr", "Fees 39 kr", "Total 1195 kr"],
};

/**
 * An invoice card: a title, a paragraph per line and a Fuse Button, which the skeleton draws as a
 * block.
 *
 * @param props - The invoice to show.
 * @returns The card.
 */
export function InvoiceCard({ invoice }: { invoice: Invoice }): ReactElement {
  return (
    <div className="flex w-72 flex-col gap-2 rounded-lg border p-4">
      <h3 className="text-lg">{invoice.title}</h3>
      {invoice.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <Button>Pay {invoice.title}</Button>
    </div>
  );
}

/** How `renderInvoice` sets up its reveal. */
type InvoiceOptions = {
  /** Called when the reveal reports content in. */
  readonly onReveal?: () => void;
  /** Wraps the reveal, as a scaled ancestor does. */
  readonly around?: (reveal: ReactElement) => ReactElement;
};

/**
 * Renders a `together` invoice reveal drawn from `SAMPLE`, with a `show` that changes its data and
 * loading.
 *
 * @param data - The invoice to show, or null while loading.
 * @param options - `onReveal` and a wrapper.
 * @returns The themed render, with `show(next, loading?)`.
 */
export function renderInvoice(data: Invoice | null, options: InvoiceOptions = {}) {
  const around = options.around ?? ((reveal: ReactElement) => reveal);
  const view = (next: Invoice | null, loading?: boolean) =>
    around(
      <SkeletonReveal
        data={next}
        sample={SAMPLE}
        reveal="together"
        label="Henter faktura"
        loading={loading}
        onReveal={options.onReveal ?? (() => undefined)}>
        {(invoice) => <InvoiceCard invoice={invoice} />}
      </SkeletonReveal>
    );
  const result = renderThemed(view(data));
  return {
    ...result,
    show: (next: Invoice | null, loading?: boolean) => result.rerender(view(next, loading)),
  };
}

/**
 * The reveal parts have no role; locate them by their data-slot.
 *
 * @param name - The part's data-slot.
 * @param within - Where to look; the document unless given.
 * @returns The first part with that slot.
 * @throws Error when there is none, a failure of the suite's setup.
 */
export function slot(name: string, within: ParentNode = document): HTMLElement {
  const element = within.querySelector(`[data-slot="${name}"]`);
  if (!(element instanceof HTMLElement)) throw new Error(`expected data-slot="${name}"`);
  return element;
}

/**
 * The reveal parts have no role; the first part with a data-slot, if any.
 *
 * @param name - The part's data-slot.
 * @param within - The tree to search: the page's document by default, or a parsed one.
 * @returns The part, or null when there is none.
 */
export function querySlot(name: string, within: ParentNode = document): Element | null {
  return within.querySelector(`[data-slot="${name}"]`);
}

/**
 * The pane on screen: the one of a slot that is not leaving, which the swap marks `data-exiting`.
 *
 * @param name - The pane's data-slot.
 * @param within - The root to look in; the document unless given.
 * @returns The current pane.
 * @throws Error when every pane of that slot is leaving.
 */
export function currentPane(name: string, within: ParentNode = document): HTMLElement {
  const pane = [...within.querySelectorAll<HTMLElement>(`:scope > [data-slot="${name}"]`)].find(
    (element) => !element.hasAttribute("data-exiting")
  );
  if (pane === undefined) throw new Error(`expected a current ${name}`);
  return pane;
}

/**
 * The root's own height animation, if one runs.
 *
 * @param root - The reveal's root, which may be in a same-origin frame.
 * @returns The animation of its height, or undefined.
 */
export function heightAnimation(root: HTMLElement): Animation | undefined {
  return root.getAnimations().find((animation) => {
    const effect = animation.effect;
    // A same-origin frame's effects are made by its own window's `KeyframeEffect`.
    return (
      effect instanceof windowOf(root).KeyframeEffect &&
      effect.getKeyframes().some((frame) => "height" in frame)
    );
  });
}

/**
 * Every Web Animation the reveal started under `root`; the bones' CSS pulse is not one.
 *
 * @param root - Where to look, its subtree included.
 * @returns The script animations.
 */
export function scriptAnimations(root: Element): Animation[] {
  return root.getAnimations({ subtree: true }).filter((animation) => !(animation instanceof CSSAnimation));
}

/**
 * Runs every finite animation on the page to its end at once, so a test steps a reveal's hold and
 * fades without the clock. The bones' pulse repeats forever and keeps running.
 */
export function finishAnimations(): void {
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
  }
}

/**
 * Fails every test of the calling file during which the page reports a ResizeObserver loop: the
 * window `error` event a browser fires when an observer's callback changes the layout it observes,
 * which a consumer's error monitoring would log on every reveal. Call it once at the top level.
 */
export function failOnResizeObserverLoop(): void {
  let loops: string[] = [];
  const listen = (event: ErrorEvent): void => {
    if (event.message.includes("ResizeObserver loop")) loops.push(event.message);
  };
  beforeEach(() => {
    loops = [];
    window.addEventListener("error", listen);
  });
  afterEach(async ({ task }) => {
    await saveFailure(task);
    window.removeEventListener("error", listen);
    // Soft, so the test fails without throwing out of the hooks: hooks run as a stack, and a throw
    // here would skip the render cleanup registered before it, leaving this test's tree mounted.
    expect.soft(loops, "ResizeObserver loop errors").toEqual([]);
  });
}

/**
 * The page's scroll state, as a scroll lock would change it: html and body inline styles and
 * overflow.
 *
 * @returns The state as one comparable string.
 */
export function pageScrollState(): string {
  const { documentElement: html, body } = document;
  return [
    html.getAttribute("style"),
    body.getAttribute("style"),
    getComputedStyle(html).overflowY,
    getComputedStyle(body).overflowY,
  ].join("|");
}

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

/** What a host renders around the reveal under test: the reveal's loading and text, and a sibling. */
export type SuspendingHostState = {
  readonly loading: boolean;
  readonly text: string;
  readonly suspend: boolean;
};

/**
 * Renders a reveal of plain children beside a sibling that suspends on demand, under one Suspense
 * boundary, starting with a skeleton drawn from "Balance 0 kr".
 *
 * @param onCommit - Called in the host's layout effect after each commit, with the state it rendered.
 * @returns `show`, which sets the host's state, and `suspending`, which settles once the sibling suspends.
 */
export function renderSuspendingHost(onCommit?: (shown: SuspendingHostState) => void) {
  const { Suspender, release, suspending } = createSuspender();
  onTestFinished(release);
  let setShown: (next: SuspendingHostState) => void = () => undefined;
  function Host(): ReactElement {
    const [shown, set] = useState<SuspendingHostState>({
      loading: true,
      text: "Balance 0 kr",
      suspend: false,
    });
    useLayoutEffect(() => {
      setShown = set;
    }, []);
    useLayoutEffect(() => onCommit?.(shown));
    return (
      <>
        <SkeletonReveal loading={shown.loading} label="Henter" reveal="together">
          <p>{shown.text}</p>
        </SkeletonReveal>
        <Suspender suspend={shown.suspend} />
      </>
    );
  }
  renderThemed(
    <Suspense fallback={<p>Waiting</p>}>
      <Host />
    </Suspense>
  );
  return { show: (next: SuspendingHostState) => setShown(next), suspending };
}

/** The slot and text of each pane on its way out of a reveal root. */
export function leavingPanes(root: HTMLElement): readonly (readonly [string | null, string | null])[] {
  return [...root.querySelectorAll(":scope > [data-exiting]")].map(
    (pane) => [pane.getAttribute("data-slot"), pane.textContent] as const
  );
}
