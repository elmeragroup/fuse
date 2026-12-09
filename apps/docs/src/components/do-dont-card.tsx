"use client";

import { Children, createContext, isValidElement, use, useEffect, useRef, useState } from "react";
import type { ComponentProps, FocusEvent, ReactElement, ReactNode, RefObject } from "react";

import { CheckCircle, XCircle } from "@elmeragroup/fuse/icons";

import { TONE_WORDS } from "../lib/do-and-dont";
import type { CaseTone } from "../lib/do-and-dont";
import { tv } from "../lib/tv";
import { SCROLLER_FOCUS_RING } from "./scroller-focus-ring";

/** The caption of each case of the comparison, in card order: the items of the page's list. */
const CaptionsContext = createContext<readonly ReactNode[]>([]);

/** The position of a card among the comparison's cards. */
const CardIndexContext = createContext(0);

type DoDontCaptionsProps = {
  /** One caption per card, in card order, each the matching item of the page's list. */
  captions: readonly ReactNode[];
  /** The comparison demo. */
  children: ReactNode;
};

/**
 * Hands each card of a comparison demo its caption. A guidance page's `<DoAndDont>` reads the list
 * it pairs with the demo and passes its items here, so the list the markdown prints is the one the
 * cards show.
 */
export function DoDontCaptions({ captions, children }: DoDontCaptionsProps): ReactElement {
  return <CaptionsContext value={captions}>{children}</CaptionsContext>;
}

const doDontGrid = tv({
  slots: {
    // The grid sizes from the width it has, not the viewport's, so the docs sidebar and TOC never
    // squeeze two columns into a narrow content column.
    container: "@container w-full",
    // Each card spans three rows, header, stage and caption, and shares them with the card beside
    // it, so the stages and the dividers line up across a pair.
    grid: "grid grid-cols-1 gap-4 text-start",
  },
  variants: {
    caseWidth: {
      // Two columns from a 32rem grid, where each card is at least 15.5rem wide.
      narrow: { grid: "@lg:grid-cols-2" },
      // Two columns from a 46rem grid, where each card is at least 22.5rem wide.
      wide: { grid: "@[46rem]:grid-cols-2" },
    },
  },
  defaultVariants: {
    caseWidth: "narrow",
  },
});

type DoDontGridProps = {
  /**
   * How wide a card must be for every case to show whole. `narrow`, the default, sets two cards
   * side by side once each can be 15.5rem wide. `wide` waits until each can be 22.5rem wide, for a
   * case that cannot shrink, such as a tab strip, a breadcrumb trail or a table, at the comfortable
   * density of the Branded preview too.
   */
  caseWidth?: "narrow" | "wide";
  /** The cases, each a `DoDontCard`, a Do then its Don't, pair after pair. */
  children: ReactNode;
};

/**
 * The layout of a guidance page's comparison demo: one column, or two once the grid is wide enough
 * for the cards' cases, so each Do sits beside its Don't and the left column holds every Do.
 */
export function DoDontGrid({ caseWidth, children }: DoDontGridProps): ReactElement {
  const { container, grid } = doDontGrid({ caseWidth });
  return (
    <div className={container()}>
      <div className={grid()}>
        {Children.toArray(children)
          // A card's position among the elements is its identity: it picks the caption at the same
          // position. The text between cards, such as the `{" "}` oxfmt writes, is no case, and
          // generation reads the demo file by the same rule.
          .filter(isValidElement)
          .map((card, index) => (
            <CardIndexContext key={index} value={index}>
              {card}
            </CardIndexContext>
          ))}
      </div>
    </div>
  );
}

const doDontCard = tv({
  slots: {
    // The card takes three rows of the grid and lays its parts on them. `overflow-clip` rounds the
    // corners without making the card a scroll container, so focus inside a wide case scrolls the
    // stage alone and the header stays in view.
    root: "row-span-3 m-0 grid grid-rows-subgrid gap-0 overflow-clip rounded-md border border-border bg-card text-start",
    header: "text-sm font-medium flex items-center gap-1.5 px-3.5 py-2 [&>svg]:size-4",
    // The case, centered on the muted surface. A case that paints `muted` itself, such as a
    // Skeleton, sets itself on a surface of its own in its demo. Several parts, such as two badges,
    // share a row; a case that should take the stage's width, such as a field, sets `w-full`
    // itself. A case wider than the stage, such as a long tab list, starts at the start edge and
    // scrolls. Its 20px sides match the design's.
    stage: [
      "flex min-h-32 flex-wrap items-center justify-center-safe gap-3 overflow-x-auto bg-muted p-5",
      SCROLLER_FOCUS_RING,
    ],
    // The caption is an item of the page's list, so a link in it looks as the prose's links do.
    caption: "text-sm [&_a]:font-medium border-t border-border px-3.5 py-3 [&_a]:underline",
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
  do: { icon: <CheckCircle aria-hidden="true" />, label: TONE_WORDS.do },
  dont: { icon: <XCircle aria-hidden="true" />, label: TONE_WORDS.dont },
} as const satisfies Record<CaseTone, { icon: ReactElement; label: string }>;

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
  tone: CaseTone;
  /** The case: the Fuse setup it shows. */
  children: ReactNode;
};

/**
 * One case of a guidance page's comparison demo: a tinted header that says Do or Don't, the case on
 * a stage, and its caption, the item of the page's list at the card's position. The demo file holds
 * the Fuse setup of each case and puts the cards in a `DoDontGrid`, so its printed source shows the
 * setup and this frame alone comes from the docs. A stage too narrow for its case scrolls sideways,
 * by pointer, touch or keyboard: it takes a tab stop while it overflows, and scrolls a control that
 * takes focus fully into view, as a roving tab does on an arrow key.
 */
export function DoDontCard({ tone, children }: DoDontCardProps): ReactElement {
  const { root, header, stage, caption: captionSlot } = doDontCard({ tone });
  const { icon, label } = TONES[tone];
  const caption = use(CaptionsContext)[use(CardIndexContext)];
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
      <figcaption className={captionSlot()}>{caption}</figcaption>
    </figure>
  );
}
