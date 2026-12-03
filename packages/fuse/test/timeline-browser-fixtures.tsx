import type { ReactNode } from "react";

import { expect } from "vitest";
import { page } from "vitest/browser";

import { Timeline } from "../src/components/timeline/timeline";
import type { TimelineItemProps, TimelineRootProps } from "../src/components/timeline/timeline";
import { withLocale } from "./locale-matrix";
import { renderThemed } from "./themed-browser-render";

/** A Step's props: the Item's, and the content of its Opposite and Indicator. */
export type StepProps = TimelineItemProps & {
  /** The Opposite's children; unset renders no Opposite. */
  opposite?: ReactNode;
  /** The Indicator's children; unset renders the default mark. */
  readonly indicator?: ReactNode;
  /** Whether each part gets a consumer's `data-slot` and state attributes; see `renamedSlot`. */
  readonly renamed?: boolean;
};

/** A part's name in a consumer's `data-slot`. */
type SlotPart = "list" | "event" | "when" | "rail" | "mark" | "body" | "time" | "title" | "copy";

/** The state attributes a consumer forwards to each part, which the part's own must replace. */
type ForwardedState = { readonly [P in SlotPart]?: Readonly<Record<string, string>> };
const FORWARDED: ForwardedState = {
  list: { "data-layout": "history", "data-indicator-size": "history" },
  event: { "data-status": "history" },
  mark: { "data-mark": "history" },
};

/** A consumer's `data-slot` and forwarded state attributes for a part when `renamed`, else no props. */
export const renamedSlot =
  (renamed: boolean) =>
  (part: SlotPart): Readonly<Record<string, string>> =>
    renamed ? { "data-slot": `history-${part}`, ...FORWARDED[part] } : {};

/** One event composed from the parts in their order: an optional Opposite, the Indicator, the Content. */
export function Step({ opposite, indicator, renamed = false, children, ...props }: StepProps): ReactNode {
  const slot = renamedSlot(renamed);
  return (
    <Timeline.Item {...slot("event")} {...props}>
      {opposite === undefined ? null : <Timeline.Opposite {...slot("when")}>{opposite}</Timeline.Opposite>}
      {/* An unset indicator reaches the Indicator as unset children, its default mark. */}
      <Timeline.Indicator {...slot("rail")}>{indicator}</Timeline.Indicator>
      <Timeline.Content {...slot("body")}>{children}</Timeline.Content>
    </Timeline.Item>
  );
}

/** The rail gap under the test theme: `--spacing(1)`, 4px, between a mark and each connector. */
const RAIL_GAP = 4;

/** Within half a pixel: the rail invariants hold for any node in the lane, not only the whole-pixel marks. */
export const TOLERANCE = 0.5;

/** Chromium's layout unit, the finest step a box's position takes. */
export const LAYOUT_UNIT = 1 / 64;

/** At dot size, the error square's width and height and the current mark's inner dot's, as the recipe states. */
export const DOT_SQUARE_AND_CORE = [6, 6, 2, 2];

/** Checks that `actual` lies within `TOLERANCE` of `expected`. */
export function expectNear(actual: number, expected: number, label: string): void {
  expect(
    Math.abs(actual - expected),
    `${label}: ${String(actual)} against ${String(expected)}`
  ).toBeLessThanOrEqual(TOLERANCE);
}

/** `value`, which a lookup must have found. */
export function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`expected ${what}`);
  return value;
}

/** The list at `index` on the page, counted from 0 in document order. */
export function listRoot(index = 0): HTMLElement {
  const element = page.getByRole("list").elements()[index];
  if (!(element instanceof HTMLElement)) {
    throw new Error("expected a list");
  }
  return element;
}

/**
 * The Items at `indices` of the list at `list`, counted from 0 in document order, each one
 * required.
 */
export function itemsIn<const T extends readonly number[]>(
  list: number,
  ...indices: T
): { -readonly [K in keyof T]: HTMLElement } {
  const items = itemsOf(listRoot(list));
  const found = indices.map((index) =>
    required(items[index], `item ${String(index)} of list ${String(list)}`)
  );
  // SAFETY: TypeScript cannot map a runtime array back to the tuple of its indices; `found` has one
  // element per index, each checked above.
  return found as { -readonly [K in keyof T]: HTMLElement };
}

/** The Items of a list: its `li` children, a leading template left out. */
export function itemsOf(root: HTMLElement): HTMLElement[] {
  return [...root.children].filter((child): child is HTMLElement => child instanceof HTMLLIElement);
}

/** One Item's rail parts, found by their part markers. */
type Rail = {
  readonly rail: HTMLElement;
  readonly incoming: HTMLElement;
  readonly outgoing: HTMLElement;
  readonly indicator: HTMLElement | undefined;
};

/** The children of `parent` that are the part, by the marker a consumer's `data-slot` cannot replace. */
function childParts(parent: Element, part: string): HTMLElement[] {
  return [...parent.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.getAttribute("data-timeline-part") === part
  );
}

/** The Item's rail: its Indicator, both connectors and its lane when the lane holds a mark. */
export function railOf(item: HTMLElement): Rail {
  const rail = required(childParts(item, "indicator")[0], "a rail");
  const connectors = childParts(rail, "connector");
  const [incoming, outgoing] = connectors;
  if (connectors.length !== 2 || incoming === undefined || outgoing === undefined) {
    throw new Error("expected an incoming and an outgoing connector");
  }
  // An empty lane draws no mark, so it counts as no lane.
  const [lane] = childParts(rail, "lane");
  return { rail, incoming, outgoing, indicator: lane?.firstChild === null ? undefined : lane };
}

/** The Item's lane, which must hold a mark. */
export const indicatorOf = (item: HTMLElement): HTMLElement =>
  required(railOf(item).indicator, "an indicator");

/** The Item's default mark, or the node the consumer put in its lane. */
export function markOf(item: HTMLElement): HTMLElement {
  const [mark] = indicatorOf(item).children;
  if (!(mark instanceof HTMLElement)) throw new Error("expected a mark");
  return mark;
}

/** The Item's Content cell. */
export const contentOf = (item: HTMLElement): HTMLElement =>
  required(childParts(item, "content")[0], "a content cell");

/** The Item's Opposite cell. */
export const oppositeOf = (item: HTMLElement): HTMLElement =>
  required(childParts(item, "opposite")[0], "an opposite cell");

/** Each Item's incoming and outgoing connector opacity, as `"in out"`. */
export const paintsOf = (items: readonly HTMLElement[]): string[] =>
  items.map(
    (item) =>
      `${getComputedStyle(railOf(item).incoming).opacity} ${getComputedStyle(railOf(item).outgoing).opacity}`
  );

/** The glyphs a mark shows: its `svg` children that are not `display: none`. */
export function shownGlyphs(mark: HTMLElement): SVGElement[] {
  return [...mark.querySelectorAll("svg")].filter((glyph) => getComputedStyle(glyph).display !== "none");
}

/** An address with no break opportunity, which a text cell must still wrap inside itself. */
export const ADDRESS = "meter-reading-confirmations@grid-company.example";

/** Checks that every line of a cell's text ends inside the cell. */
export function expectTextInside(cell: HTMLElement, label: string): void {
  const range = document.createRange();
  range.selectNodeContents(cell);
  const right = Math.max(...[...range.getClientRects()].map((rect) => rect.right));
  expect(right, `${label} text stays inside its cell`).toBeLessThanOrEqual(box(cell).right + TOLERANCE);
}

/** The box of the first rendered line of an element's text, read through a DOM `Range`. */
export function firstLine(element: Element): DOMRect {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const text = walker.nextNode();
  if (text === null) throw new Error("expected text");
  const range = document.createRange();
  range.selectNodeContents(text);
  const [first] = range.getClientRects();
  if (first === undefined) throw new Error("expected a rendered line");
  return first;
}

/** A box's horizontal center. */
export const centerX = (box: DOMRect): number => box.left + box.width / 2;
/** A box's vertical center. */
export const centerY = (box: DOMRect): number => box.top + box.height / 2;

/** An element's border box in the viewport. */
export const box = (element: Element): DOMRect => element.getBoundingClientRect();

/** A theme color as the browser resolves its token, apart from the recipe. */
export function themeColor(token: string): string {
  const probe = document.createElement("span");
  probe.style.backgroundColor = `var(${token})`;
  listRoot().append(probe);
  const color = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return color;
}

/** The three events `renderEvents` stages, in order. */
export const EVENTS = [
  { title: "Order placed", date: "2024-03-03", time: "3 March 2024", copy: "Confirmed at checkout." },
  {
    title: "Meter reading received",
    date: "2024-03-12",
    time: "12 March 2024",
    copy: "Submitted by the customer.",
  },
  { title: "Invoice issued", date: "2024-04-01", time: "1 April 2024", copy: "Ready for payment." },
] as const;

/** How `renderEvents` stages its list. */
type EventsStage = {
  /** Whether each Time goes across the rail, in `opposite`, instead of among the children. */
  readonly opposite?: boolean;
  /** Each Item's props, by position. */
  readonly item?: (index: number) => StepProps;
  /** The width of the list's parent, in CSS pixels. */
  readonly width?: number;
  /** Whether every part gets a consumer's `data-slot` and state attributes. */
  readonly renamed?: boolean;
  /** A child of the list before the first Item. */
  readonly before?: ReactNode;
};

/** Three events, with the Time inline or across the rail. */
export function renderEvents(
  root: TimelineRootProps,
  { opposite = false, item = () => ({}), width = 640, renamed = false, before }: EventsStage = {}
): void {
  const slot = renamedSlot(renamed);
  renderThemed(
    withLocale(
      "en-US",
      <div style={{ width }}>
        <Timeline.Root {...slot("list")} {...root}>
          {before}
          {EVENTS.map((event, index) => {
            const time = (
              <Timeline.Time {...slot("time")} date={event.date}>
                {event.time}
              </Timeline.Time>
            );
            const placed: StepProps = { renamed, ...item(index) };
            if (opposite) placed.opposite = time;
            return (
              <Step key={event.title} {...placed}>
                <Timeline.Title {...slot("title")}>{event.title}</Timeline.Title>
                {opposite ? null : time}
                <Timeline.Description {...slot("copy")}>{event.copy}</Timeline.Description>
              </Step>
            );
          })}
        </Timeline.Root>
      </div>
    )
  );
}

/** The first heading in an Item's content, the line its mark centers on or starts at. */
export function titleOf(item: HTMLElement): HTMLElement {
  const title = contentOf(item).querySelector("h1, h2, h3, h4, h5, h6");
  if (!(title instanceof HTMLElement)) throw new Error("expected a title");
  return title;
}

/**
 * The rail invariants over a list's Items, against independently stated expectations: every mark
 * and segment sits on one line; a mark centers on its anchor's first line in a vertical rail and
 * starts at it in a horizontal one; the gap before and after every mark is `RAIL_GAP`; a markless
 * Item's segments meet; and each Item's outgoing segment ends where the next Item's incoming
 * segment starts.
 *
 * @param items - The list's Items, in order.
 * @param options - Whether the rail runs horizontally, and the element each mark aligns to, the
 *   title by default.
 */
export function expectRail(
  items: readonly HTMLElement[],
  {
    horizontal = false,
    anchor = titleOf,
  }: { horizontal?: boolean; anchor?: (item: HTMLElement) => Element } = {}
): void {
  const across = horizontal ? centerY : centerX;
  const [first] = items;
  if (first === undefined) throw new Error("expected an item");
  const line = across(box(railOf(first).outgoing));
  const before = (mark: DOMRect, incoming: DOMRect): number =>
    horizontal ? mark.left - incoming.right : mark.top - incoming.bottom;
  const after = (mark: DOMRect, outgoing: DOMRect): number =>
    horizontal ? outgoing.left - mark.right : outgoing.top - mark.bottom;
  items.forEach((item, index) => {
    const label = `item ${String(index)}`;
    const incoming = box(railOf(item).incoming);
    const outgoing = box(railOf(item).outgoing);
    expectNear(across(incoming), line, `${label} incoming segment on the line`);
    expectNear(across(outgoing), line, `${label} outgoing segment on the line`);
    if (railOf(item).indicator === undefined) {
      expectNear(
        horizontal ? incoming.right : incoming.bottom,
        horizontal ? outgoing.left : outgoing.top,
        `${label} segments meet`
      );
    } else {
      const mark = box(markOf(item));
      const text = firstLine(anchor(item));
      expectNear(across(mark), line, `${label} mark on the line`);
      expectNear(
        horizontal ? mark.left : centerY(mark),
        horizontal ? text.left : centerY(text),
        `${label} mark on its text`
      );
      expectNear(after(mark, outgoing), RAIL_GAP, `${label} gap after the mark`);
      if (!(horizontal && index === 0))
        expectNear(before(mark, incoming), RAIL_GAP, `${label} gap before the mark`);
    }
    const next = items[index + 1];
    if (next !== undefined) {
      const nextIncoming = box(railOf(next).incoming);
      expectNear(
        horizontal ? outgoing.right : outgoing.bottom,
        horizontal ? nextIncoming.left : nextIncoming.top,
        `${label} segment meets the next`
      );
    }
  });
}

/** A list of Items, each the given Content, in a host `width` CSS pixels wide. */
export function renderContents(contents: readonly ReactNode[], width = 320): void {
  renderThemed(
    <div style={{ width }}>
      <Timeline.Root>
        {contents.map((content, index) => (
          <Step key={index}>{content}</Step>
        ))}
      </Timeline.Root>
    </div>
  );
}

/** The part each Item's mark centers on: its first shown badge, its Time or its Description. */
export function leadOf(item: HTMLElement): Element {
  const badge = "[data-slot=timeline-badges]:not([hidden]) [data-slot=timeline-badge]:not([hidden])";
  const leading = `${badge}, time, [data-slot=timeline-description]`;
  return required(contentOf(item).querySelector(leading) ?? undefined, "a leading part");
}
