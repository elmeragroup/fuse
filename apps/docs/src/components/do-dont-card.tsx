"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps, FocusEvent, ReactElement, ReactNode, RefObject } from "react";

import { CheckCircle, XCircle } from "@elmeragroup/fuse/icons";

import { tv } from "../lib/tv";
import { SCROLLER_FOCUS_RING } from "./scroller-focus-ring";

const doDontGrid = tv({
  slots: {
    // The grid sizes from the stage's width, not the viewport's, so the docs sidebar and TOC never
    // squeeze two columns into a narrow stage.
    container: "@container w-full",
    grid: "grid grid-cols-1 gap-4 text-start",
  },
  variants: {
    caseWidth: {
      // Two columns from a 32rem stage, where each card is at least 15.5rem wide.
      narrow: { grid: "@lg:grid-cols-2" },
      // Two columns from a 48rem stage, where each card is at least 23.5rem wide.
      wide: { grid: "@3xl:grid-cols-2" },
    },
  },
  defaultVariants: {
    caseWidth: "narrow",
  },
});

type DoDontGridProps = {
  /**
   * How wide a card must be for every case to show whole. `narrow`, the default, sets two cards
   * side by side once each can be 15.5rem wide. `wide` waits until each can be 23.5rem wide, for a
   * case that cannot shrink, such as a tab strip, a breadcrumb trail or a table, at the comfortable
   * density of the Branded preview too.
   */
  caseWidth?: "narrow" | "wide";
  /** The cases, each a `DoDontCard`, in reading order. */
  children: ReactNode;
};

/**
 * The layout of a guidance page's comparison demo: one column, or two once the stage is wide enough
 * for the cards' cases, so a Do and its Don't sit side by side.
 */
export function DoDontGrid({ caseWidth, children }: DoDontGridProps): ReactElement {
  const { container, grid } = doDontGrid({ caseWidth });
  return (
    <div className={container()}>
      <div className={grid()}>{children}</div>
    </div>
  );
}

const doDontCard = tv({
  slots: {
    // `overflow-clip` rounds the corners without making the card a scroll container, so focus
    // inside a wide case scrolls the stage alone and the header stays in view.
    root: "m-0 flex flex-col overflow-clip rounded-md border border-border bg-card text-start",
    header: "text-xs font-medium flex items-center gap-1.5 px-3.5 py-2 [&>svg]:size-4",
    // The case itself, centered on the page's background, which differs from `muted` in both
    // schemes, so a muted part such as a Skeleton shows. Several parts, such as two badges, share
    // a row; a case that should take the stage's width, such as a field, sets `w-full` itself. A
    // case wider than the stage, such as a long tab list, starts at the start edge and scrolls.
    // Its 12px sides let a three-tab list fit a two-column card at the default desktop width.
    stage: [
      "flex min-h-24 flex-1 flex-wrap items-center justify-center-safe gap-3 overflow-x-auto bg-background px-3 py-5",
      SCROLLER_FOCUS_RING,
    ],
    caption: "text-sm border-t border-border px-3.5 py-3",
  },
  variants: {
    tone: {
      do: { header: "bg-success-soft text-success-soft-foreground" },
      dont: { header: "bg-error-soft text-error-soft-foreground" },
    },
  },
});

/** The header of each tone: its icon and its word. */
const TONES = {
  do: { icon: <CheckCircle aria-hidden="true" />, label: "Do" },
  dont: { icon: <XCircle aria-hidden="true" />, label: "Don't" },
} as const;

/**
 * Whether a stage's case is wider than the stage. It measures once a frame after any change that
 * can widen the case, as Fuse Table's viewport does (`TableContainer`): a ResizeObserver on the
 * stage and each case's root, and a MutationObserver on the text, children, `class` and `style`
 * below the stage. The MutationObserver catches a change deep in a case that resizes none of those
 * boxes, such as a longer label in a full-width root. The stage's tab stop and its focus reveal
 * both read this one measurement.
 *
 * @param ref - The stage.
 * @returns `true` while the case overflows the stage.
 */
function useOverflows(ref: RefObject<HTMLElement | null>): boolean {
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const stage = ref.current;
    if (stage === null) return;
    let frame: number | null = null;
    const measure = (): void => {
      frame = null;
      setOverflows(stage.scrollWidth > stage.clientWidth);
    };
    const schedule = (): void => {
      frame ??= requestAnimationFrame(measure);
    };
    const sizes = new ResizeObserver(schedule);
    sizes.observe(stage);
    for (const root of stage.children) sizes.observe(root);
    const content = new MutationObserver(schedule);
    content.observe(stage, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    return () => {
      sizes.disconnect();
      content.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [ref]);
  return overflows;
}

/** Scrolls a control that takes focus inside a stage fully into the stage's view. */
function revealFocused(event: FocusEvent<HTMLDivElement>): void {
  if (event.target === event.currentTarget) return;
  event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
}

type DoDontCardProps = {
  /** Whether the card shows what to do or what to avoid. */
  tone: "do" | "dont";
  /** What the case shows, under the stage. Unset, the header alone names the case. */
  caption?: ReactNode;
  /** The case: the Fuse setup it shows. */
  children: ReactNode;
};

/**
 * One case of a guidance page's comparison demo: a tinted header that says Do or Don't, the case on
 * a stage, and its caption. The demo file holds the Fuse setup of each case and puts the cards in a
 * `DoDontGrid`, so its printed source shows the setup and this frame alone comes from the docs. A
 * stage too narrow for its case scrolls sideways, by pointer, touch or keyboard: it takes a tab stop
 * while it overflows, and scrolls a control that takes focus fully into view, as a roving tab does
 * on an arrow key.
 */
export function DoDontCard({ tone, caption, children }: DoDontCardProps): ReactElement {
  const { root, header, stage, caption: captionSlot } = doDontCard({ tone });
  const { icon, label } = TONES[tone];
  const stageRef = useRef<HTMLDivElement>(null);
  // While it overflows, the stage takes a tab stop and reveals what takes focus inside it. Unlike
  // a docs table's wrap, which the server renders, the card measures, so only a stage with
  // something to scroll to stops Tab.
  const scrolling: ComponentProps<"div"> = {};
  if (useOverflows(stageRef)) {
    // A named `group`, as a docs table's scroller is, so the stop says what it scrolls.
    scrolling.tabIndex = 0;
    scrolling.role = "group";
    scrolling["aria-label"] = `${label} example`;
    scrolling.onFocus = revealFocused;
  }
  return (
    <figure className={root()}>
      <div className={header()}>
        {icon}
        {label}
      </div>
      <div ref={stageRef} className={stage()} {...scrolling}>
        {children}
      </div>
      {caption === undefined ? null : <figcaption className={captionSlot()}>{caption}</figcaption>}
    </figure>
  );
}
