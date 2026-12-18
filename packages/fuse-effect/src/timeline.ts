/**
 * Fuse's Timeline for Effect UI: an ordered list of events, each with a rail, a status mark and
 * its text, drawn from Fuse's timeline recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. `Timeline` hands its `view` the parts, each of which takes the
 *   consumer's builder and returns it, as the kit's headless parts do. The list keeps no state; an
 *   item's `status` comes from the consumer's model. It returns its `view`'s result, drawn inside a
 *   `LocaleReader` unless `locale` is given.
 * - Parts: `timeline`, `timeline-item`, `timeline-opposite`, `timeline-indicator`,
 *   `timeline-connector`, `timeline-lane`, `timeline-mark`, `timeline-content`, `timeline-badges`,
 *   `timeline-badge-line`, `timeline-badge`, `timeline-title`, `timeline-time` and
 *   `timeline-description`, each but the badge line with its `data-timeline-part`, as React Fuse
 *   writes them. The layout axes and the status are written after the consumer's attributes, so a
 *   consumer's `data-status` or `data-layout` cannot replace them.
 * - Status: `current` writes `aria-current="step"` unless the element sets its own. `complete`,
 *   `upcoming` and `error` add visually hidden text as the item's first child, "Completed",
 *   "Upcoming" or "Error", in `locale`, else in the nearest `LocaleProvider`'s locale, else in
 *   `en-US`. `statusLabel` replaces it, for `current` too, and an empty one adds none.
 * - Indicator: an indicator given no `children` shows the default mark, one given `children` shows
 *   them in the lane, and one given `empty` shows no mark, as React Fuse's `undefined`, node and
 *   `null` children do. It is hidden from assistive technology unless the element sets its own
 *   `aria-hidden`.
 * - Badges: `badges` draws a wrapping row and `badge` a Fuse `Badge` inside a `timeline-badge-line`
 *   box at least the row's line tall, so a leading row centers on the mark. `size` takes Badge's
 *   three sizes, as React Fuse's does, and the box writes it as `data-size`, which an `lg` badge's
 *   row reads to grow to 30px, and its item to raise its leading line. A badge given `hidden` hides
 *   its box too, so it takes no room, and a row with no shown badge takes none. The
 *   recipe counts a `template` child as no badge and no leading part, for the placeholder React's
 *   streamed shell leaves; an Effect UI view draws no such placeholder, so the rule applies only to
 *   a `template` the consumer draws.
 * - Title: the heading's tag picks its outline level, `h3` as in React Fuse's default, where React
 *   Fuse takes `level`.
 * - Time: `date` is a `Date` or an HTML date or date-time string, written as `datetime` as React
 *   Fuse writes it. An invalid date throws the same `RangeError`.
 *
 * **Decided differences from React Fuse**
 *
 * - Each part writes its `data-slot` when it is called, so a `data-slot` the consumer chains on
 *   the part's result replaces it and one set on the builder before the call does not. React Fuse
 *   takes the consumer's either way. The `data-timeline-part` markers, which the recipe's layout
 *   reads, are written last on both sides.
 * - `badge` takes the consumer's `h.span` and returns it as the badge, so `.children(...)` chained
 *   on the result lands on the badge; the line box around it is drawn when the badge is built.
 *   Its `hidden` option hides the badge with its box, where React Fuse's `Timeline.Badge` renders
 *   both from one element and takes `hidden` on it.
 * - `indicator` takes the lane's content as a `children` option, where React Fuse takes its
 *   children, so the rail draws its connectors around the lane without moving children chained on
 *   the builder.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { headingClass } from "@elmeragroup/fuse-core/components/heading/heading-class";
import type {
  HeadingClassOptions,
  HeadingLevel,
} from "@elmeragroup/fuse-core/components/heading/heading-class";
import { timelineStrings } from "@elmeragroup/fuse-core/components/timeline/intl/index";
import { machineDateTime } from "@elmeragroup/fuse-core/components/timeline/machine-date-time";
import { timelineVariants } from "@elmeragroup/fuse-core/components/timeline/timeline-variants";
import { Check } from "@elmeragroup/fuse-core/icons/phosphor/check";
import { X } from "@elmeragroup/fuse-core/icons/phosphor/x";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Badge } from "./badge";
import type { BadgeSize, BadgeVariant } from "./badge";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { phosphorIcon } from "./internal/phosphor-icon";
import { styled, withForward } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { withStatusFirst } from "./internal/timeline-status";

const LocaleReader = makeLocaleReader("Timeline");

const check = phosphorIcon(Check);
const cross = phosphorIcon(X);

/** The slot classes that read no axis. */
const slots = timelineVariants();

/** The direction a list runs. `alternate` is vertical, with each item's content and opposite swapped on every other item. */
export type TimelineLayout = "vertical" | "alternate" | "horizontal";

/** The space between a list's items. */
export type TimelineSpacing = "default" | "compact";

/** The size of the lane every item's indicator sits in: `dot` is 8px, `md` 24px and `lg` 32px. */
export type TimelineIndicatorSize = "dot" | "md" | "lg";

/** The statuses an item can show. */
export type TimelineStatus = "complete" | "current" | "upcoming" | "error";

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/** A title's type size and weight, Heading's `size` and `font` axes. */
export type TimelineTitleOptions = {
  /** The type size. It replaces the size the heading's level sets. */
  readonly size?: HeadingClassOptions["size"];
  /** The font weight. It replaces the medium weight every level sets. */
  readonly font?: HeadingClassOptions["font"];
};

/** What a badge takes: Badge's `variant` and `size`, and whether it is hidden. */
export type TimelineBadgeOptions = {
  /**
   * Whether the badge and its line box are hidden, so the badge takes no room in the row. A
   * `hidden` chained on the badge's builder hides the badge alone and keeps its line.
   */
  readonly hidden?: boolean | undefined;
  /** The fill and text color, as Badge's `variant`. `default` when left out. */
  readonly variant?: BadgeVariant | undefined;
  /**
   * The text size and padding: `sm`, 20px tall, `default`, 22px, or `lg`, 30px, on one line of
   * text. `sm` and `default` fit the badges row's 22px line. An `lg` badge makes its row 30px tall,
   * and the row's other badges center on it. In a row before the title it makes every row there
   * 30px tall and raises the item's leading line to 30px, so the mark centers on the first row.
   * `default` when left out.
   */
  readonly size?: BadgeSize | undefined;
};

/**
 * What an indicator takes: what its lane shows. Without `children` it shows the default mark, with
 * `children` it shows them, and with `empty` it shows no mark, so the line runs on to the text.
 *
 * @template Msg - The message the lane's children send.
 * @template R - What the lane's children require.
 */
export type TimelineIndicatorOptions<Msg, R = never> =
  | {
      /** The lane's content, such as a `mark` with an icon. The default mark when left out. */
      readonly children?: View.Input<Msg, R> | undefined;
      readonly empty?: false | undefined;
    }
  | {
      /** Whether the lane shows no mark. */
      readonly empty: true;
      readonly children?: undefined;
    };

/** What an item takes: its status and the hidden text that names it. */
export type TimelineItemOptions =
  | {
      /** The event's status, which draws the item's mark. */
      readonly status: TimelineStatus;
      /** The visually hidden text that names the status, in place of the locale's. An empty string adds none. */
      readonly statusLabel?: string | undefined;
    }
  | { readonly status?: undefined; readonly statusLabel?: undefined };

/**
 * The parts a timeline gives its `view`. Each takes the consumer's builder and returns it.
 *
 * @template Msg - The message the list's view sends.
 */
export type TimelineParts<Msg> = {
  /** The consumer's `h.ol`, drawn as the list. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "ol">) => TagBuilder<Msg, R, "ol">;
  /** The consumer's `h.li`, drawn as one event, with its hidden status text first. */
  readonly item: <R = never>(
    element: TagBuilder<Msg, R, "li">,
    options?: TimelineItemOptions
  ) => TagBuilder<Msg, R, "li">;
  /**
   * The consumer's `h.div`, drawn as the cell across the rail from the content. A vertical list
   * then gives every item a column before the rail, from 1rem to 7rem wide. In a narrow list or at
   * large text the column narrows so the content keeps 5rem, or three quarters of the item less
   * the rail and the gaps beside it where that is less, and long text wraps inside the column. At a
   * 32px root the content keeps at least 40% of each item in a 320px list. A parent that holds the
   * list below its content width, such as one sized to `min-content`, narrows the column first.
   */
  readonly opposite: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as the rail: a connector, the lane and a connector. The lane shows
   * `children`, else the default mark, and with `empty` no mark, so the line runs on to the text.
   * Pass the lane's content as `children`; children chained on the result land after the rail's
   * last connector.
   */
  readonly indicator: <R = never>(
    element: TagBuilder<Msg, R, "div">,
    options?: TimelineIndicatorOptions<Msg, R>
  ) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.span`, drawn as the mark in the lane. Without children it draws the item's
   * status; with children it fills the lane and holds them.
   */
  readonly mark: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /** The consumer's `h.div`, drawn as the event's body. */
  readonly content: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as the event's row of badges. Draw it first in the content, before
   * the title: each row is at least the title's 22px line, and a one-line badge centers on it, so the
   * mark centers on the first row. The badges wrap onto more rows when they do not fit. A row that is
   * `hidden`, or whose badges are all `hidden`, takes no room, and the part after it leads.
   */
  readonly badges: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.span`, drawn as a `Badge` in the badges row, inside a box at least the row's
   * line tall that centers it. Chain the label on the result. A badge given `hidden` takes no room;
   * a class that hides it, such as `hidden md:inline-flex`, keeps its line.
   */
  readonly badge: <R = never>(
    element: TagBuilder<Msg, R, "span">,
    options?: TimelineBadgeOptions
  ) => TagBuilder<Msg, R, "span">;
  /** The consumer's heading, such as `h.h3`, drawn as the event's title. Its tag picks its level. */
  readonly title: <R = never, T extends HeadingTag = HeadingTag>(
    element: TagBuilder<Msg, R, T>,
    options?: TimelineTitleOptions
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.time`, drawn as the event's date, with `datetime` from `date`. */
  readonly time: <R = never>(
    element: TagBuilder<Msg, R, "time">,
    options: { readonly date: string | Date }
  ) => TagBuilder<Msg, R, "time">;
  /** The consumer's `h.div`, drawn as the event's description. */
  readonly description: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
};

/** Options for `Timeline`. */
export type TimelineOptions<Msg, RV> = {
  /**
   * The direction the list runs. An `alternate` list folds to one side when it is narrower than
   * 32rem, so give it a definite inline size. A `horizontal` list wider than its parent overflows,
   * so wrap it in a horizontal scroll area. `vertical` when left out.
   */
  readonly layout?: TimelineLayout | undefined;
  /** The space between the items. `default` when left out. */
  readonly spacing?: TimelineSpacing | undefined;
  /** The size of every item's lane. `dot` when left out. */
  readonly indicatorSize?: TimelineIndicatorSize | undefined;
  /** The locale of the status text, which wins over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** The list's key for its `LocaleReader`, among its siblings. Give two lists in one view each their own. */
  readonly key?: string | undefined;
  /** Draws the list with the parts. */
  readonly view: (parts: TimelineParts<Msg>) => View.Content<Msg, RV>;
};

/** Each heading tag's level, which sets the title's default size. */
const HEADING_LEVELS: ReadonlyMap<string, HeadingLevel> = new Map<HeadingTag, HeadingLevel>([
  ["h1", 1],
  ["h2", 2],
  ["h3", 3],
  ["h4", 4],
  ["h5", 5],
  ["h6", 6],
]);

/** The size Heading gave each level before the theme roles: `2xl` at level 1, `lg` at level 2, `default` below. */
const levelSize = (level: HeadingLevel): NonNullable<HeadingClassOptions["size"]> =>
  level === 1 ? "2xl" : level === 2 ? "lg" : "default";

/** The text that names a status, or `undefined` for none. */
const statusText = (
  status: TimelineStatus,
  statusLabel: string | undefined,
  format: (status: "complete" | "upcoming" | "error") => string
): string | undefined => {
  if (statusLabel !== undefined) return statusLabel === "" ? undefined : statusLabel;
  return status === "current" ? undefined : format(status);
};

const parts = <Msg>(
  h: Html.H<Msg>,
  options: TimelineOptions<Msg, unknown>,
  locale: SupportedLocale
): TimelineParts<Msg> => {
  const layout = options.layout ?? "vertical";
  const spacing = options.spacing ?? "default";
  const indicatorSize = options.indicatorSize ?? "dot";
  const formatter = new LocalizedStringFormatter(locale, timelineStrings);
  const defaultMark = timelineVariants({ kind: "default" }).mark();
  const customMark = timelineVariants({ kind: "custom" }).mark();
  const mark = <R>(element: TagBuilder<Msg, R, "span">): TagBuilder<Msg, R, "span"> =>
    element.attr("data-slot", "timeline-mark").forward((node) => {
      const custom = (node.content ?? []).length > 0;
      const marked = node.attrs({
        class: cn(custom ? customMark : defaultMark, node.elementAttrs.class),
        "data-mark": custom ? "custom" : "default",
        "data-timeline-part": "mark",
        "data-skeleton-part": custom ? undefined : "timeline-mark",
      });
      return custom
        ? marked
        : marked.children(
            check(h, { element: h.svg.attr("data-glyph", "check").class(slots.glyph()) }),
            cross(h, { element: h.svg.attr("data-glyph", "cross").class(slots.glyph()) }),
            h.span.attr("data-glyph", "halo").class(slots.halo())
          );
    });
  const part =
    (slot: string, recipe: string) =>
    <R>(element: TagBuilder<Msg, R, "div">): TagBuilder<Msg, R, "div"> =>
      styled(element, recipe, { "data-slot": `timeline-${slot}` }).forward((node) =>
        node.attr("data-timeline-part", slot)
      );
  return {
    root: (element) =>
      styled(element, timelineVariants({ layout, spacing, indicatorSize }).root(), {
        "data-slot": "timeline",
      }).forward((node) =>
        // Safari drops the list role of a list whose items draw no marker unless the list states it.
        (node.elementAttrs.role === undefined ? node.attr("role", "list") : node).attrs({
          "data-layout": layout,
          "data-spacing": spacing,
          "data-indicator-size": indicatorSize,
          "data-timeline-part": "root",
        })
      ),
    item: (element, item = {}) =>
      styled(element, slots.item(), { "data-slot": "timeline-item" }).forward((node) => {
        const current =
          node.elementAttrs["aria-current"] === undefined && item.status === "current"
            ? node.attr("aria-current", "step")
            : node;
        const own = current.attrs({
          "data-status": item.status,
          "data-timeline-part": "item",
        });
        const text =
          item.status === undefined
            ? undefined
            : statusText(item.status, item.statusLabel, (status) => formatter.format(status));
        return text === undefined ? own : withStatusFirst(own, text);
      }),
    opposite: part("opposite", slots.opposite()),
    indicator: (element, indicator = {}) => {
      const connector = (recipe: string) =>
        h.span.attrs({ "data-slot": "timeline-connector", "data-timeline-part": "connector" }).class(recipe);
      const lane = h.div
        .attrs({ "data-slot": "timeline-lane", "data-timeline-part": "lane" })
        .class(slots.lane())
        .children(indicator.empty === true ? null : (indicator.children ?? mark(h.span)));
      return withForward(
        styled(element, slots.indicator(), { "data-slot": "timeline-indicator" }),
        (node) => ({
          attrs: {
            "aria-hidden": node.elementAttrs["aria-hidden"] ?? "true",
            "data-timeline-part": "indicator",
          },
        })
      ).children(connector(slots.incoming()), lane, connector(slots.outgoing()));
    },
    mark,
    content: part("content", slots.content()),
    badges: part("badges", slots.badges()),
    badge: (element, options: TimelineBadgeOptions = {}) => {
      const size = options.size ?? "default";
      const hidden = options.hidden === true ? "" : undefined;
      const line = h.span
        .attrs({
          "data-slot": "timeline-badge-line",
          "data-timeline-part": "badge-line",
          "data-size": size,
          hidden,
        })
        .class(slots.badgeLine());
      const badge = Badge(h, { element, variant: options.variant, size }).attr("data-slot", "timeline-badge");
      // The option writes `hidden` only when set, so a consumer's own `hidden` on the badge stays.
      return (hidden === undefined ? badge : badge.attr("hidden", hidden)).forward((node) =>
        line.children(node.attr("data-timeline-part", "badge"))
      );
    },
    title: (element, title = {}) => {
      const level = HEADING_LEVELS.get(element.tag);
      if (level === undefined)
        throw new Error("Timeline: the title part takes a heading builder, such as h.h3");
      return styled(
        element,
        cn(
          headingClass({
            level,
            variant: "default",
            size: title.size ?? levelSize(level),
            font: title.font ?? "default",
            noMargin: true,
          }),
          slots.title()
        ),
        { "data-slot": "timeline-title" }
      ).forward((node) => node.attr("data-timeline-part", "title"));
    },
    time: (element, { date }) =>
      styled(element, slots.time(), { "data-slot": "timeline-time" }).forward((node) =>
        node.attrs({ "data-timeline-part": "time", datetime: machineDateTime(date) })
      ),
    description: part("description", slots.description()),
  };
};

/**
 * Fuse's Timeline. It draws its `view` with the parts, inside a `LocaleReader` that resolves the
 * status text's locale unless `locale` is given, and returns the result.
 *
 * @template Msg - The message the list's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The layout axes, the locale, the reader's key and the `view`.
 * @returns The list's view.
 */
export const Timeline = <Msg, RV = never>(h: Html.H<Msg>, options: TimelineOptions<Msg, RV>) =>
  options.locale === undefined
    ? LocaleReader(h, {
        key: options.key ?? "",
        view: (reader) => options.view(parts(h, options, reader.locale ?? DEFAULT_LOCALE)),
      })
    : options.view(parts(h, options, options.locale));
