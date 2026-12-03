import type { ComponentProps, ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { isThemeDevelopment } from "@elmeragroup/fuse-core/theme/validate-theme";

import { Check } from "../../icons/generated/check";
import { X } from "../../icons/generated/x";
import { definedProps } from "../../internal/defined-props";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { Badge } from "../badge/badge";
import type { BadgeProps } from "../badge/badge";
import { Heading } from "../heading/heading";
import { TimelineStatusLabel } from "./timeline-status-label";
import { timelineVariants } from "./timeline-variants";

// Every part writes `data-slot` first, as its public name, and `data-timeline-part` after the
// consumer's props. The custom variants in `styles/timeline-variants.css` and the recipe's
// cross-part selectors find a part by that marker, so a consumer's `data-slot` cannot take a part
// out of its list's layout or its Item's status; see issue #1021.

/** The slot classes that read no axis, resolved once at module scope. */
const {
  item,
  badges: badgeRow,
  badgeLine,
  opposite: oppositeCell,
  indicator: rail,
  incoming,
  lane,
  outgoing,
  glyph,
  halo,
  content,
  title,
  time,
  description,
} = timelineVariants();

/** Props for `Timeline.Root`, a native `ol`'s props and the list's layout axes. */
export type TimelineRootProps = ComponentProps<"ol"> & {
  /**
   * The direction the list runs. `alternate` is a vertical list with each Item's
   * `Timeline.Content` and `Timeline.Opposite` on either side of the rail, swapped on
   * every other `Timeline.Item`. It folds to one side, the Opposite above the Content, when
   * the list is narrower than 32rem. It measures its own width, so give an alternate list a
   * definite inline size, such as a block parent's width; in a parent that sizes to its content it
   * has no width of its own. `horizontal` runs along the inline axis, with each
   * `Timeline.Item` at least 10rem wide. A horizontal list wider than its parent overflows and
   * neither clips nor scrolls, so wrap it in `ScrollArea.Root` with `orientation="horizontal"`.
   */
  layout?: "vertical" | "alternate" | "horizontal";
  /** The space between the list's `Timeline.Item`s. */
  spacing?: "default" | "compact";
  /**
   * The size of the lane every `Timeline.Item`'s indicator sits in: `dot` is 8px, `md` 24px and
   * `lg` 32px. The status marks fill the lane, and at `md` and `lg` the complete and error marks
   * carry a check and a cross. An Item without `status` keeps the 8px dot when its
   * `Timeline.Indicator` shows the default `Timeline.Mark`. A node in the Indicator shows in place
   * of the dot, and an Indicator of `null` shows no mark. In a vertical or alternate list the mark
   * centers on the Item's leading line: a `Timeline.Badges` row, 22px tall or 30px when it shows an
   * `lg` badge; a `Timeline.Title` from level 3 down; or a `Timeline.Time` or
   * `Timeline.Description` that leads, each 22px tall. A title at level 1 or 2 does not center on
   * the mark. In a horizontal list the text sits under the rail, its start on the mark's start.
   */
  indicatorSize?: "dot" | "md" | "lg";
};

/** Props for `Timeline.Item`, a native `li`'s props and the event's status. */
export type TimelineItemProps = ComponentProps<"li"> &
  (
    | {
        /**
         * The event's status, which draws the item's `Timeline.Mark`. `current` sets
         * `aria-current="step"` and adds no text. An `aria-current` the Item gets, `false`
         * included, replaces it. `complete`, `upcoming` and `error` add visually hidden text as
         * the Item's first child: "Completed", "Upcoming" or "Error" in the reader's locale. That
         * text needs a `LocaleProvider` above the list.
         */
        status: "complete" | "current" | "upcoming" | "error";
        /**
         * The visually hidden text that names the status, in place of the locale text. It also
         * renders for `current`. An empty string renders no text.
         */
        statusLabel?: string;
      }
    | {
        /** Unset, the default mark is the 8px dot and the Item gains no text. */
        status?: undefined;
        /** Not allowed without `status`. */
        statusLabel?: never;
      }
  ) & {
    /**
     * The event's parts, in this order: an optional `Timeline.Opposite`, a
     * `Timeline.Indicator` and a `Timeline.Content`. An Item without an Indicator draws
     * no rail.
     */
    children?: ReactNode;
  };
/** Props for `Timeline.Opposite`, a native `div`'s props. */
export type TimelineOppositeProps = ComponentProps<"div"> & {
  /**
   * The content across the rail from the body, such as a `Timeline.Time`. A vertical list
   * then gives every Item a 7rem column before the rail, and a horizontal list puts the content
   * above the rail; below Chrome 117, which lacks row subgrid, under it. An Opposite with no
   * children, such as one whose condition renders `false`, takes no column or row. A
   * `Timeline.Time` in the `Timeline.Content` stays inline with the body.
   */
  children?: ReactNode;
};
/** Props for `Timeline.Indicator`, a native `div`'s props. */
export type TimelineIndicatorProps = Omit<ComponentProps<"div">, "aria-hidden"> & {
  /**
   * What shows in the lane. Unset, the default `Timeline.Mark` for the Item's `status`.
   * `null`, or any child that renders nothing, shows no mark, and the line runs on to the Item's
   * text. A node shows in the lane, centered, such as a `Timeline.Mark` around a glyph or an
   * `Avatar`. Size the node to the lane that `indicatorSize` on `Timeline.Root` sets. A
   * default `Avatar` is 32px, so it needs `lg`, and it overflows a 24px `md` lane. The rail is
   * hidden from assistive technology by default, so keep the node's meaning in the Item's text,
   * and render no focusable control in it. Write the Indicator between an optional
   * `Timeline.Opposite` and the `Timeline.Content`: a vertical list without opposite
   * content lays the parts out in the order they are written.
   */
  children?: ReactNode;
  /**
   * Whether assistive technology skips the rail. The rail is decorative, so the Indicator hides it
   * from assistive technology by default. Pass `false` to expose the rail and its children. A
   * forwarded `undefined` keeps the rail hidden.
   */
  "aria-hidden"?: ComponentProps<"div">["aria-hidden"];
};
/** Props for `Timeline.Mark`, a native `span`'s props. */
export type TimelineMarkProps = ComponentProps<"span"> & {
  /**
   * The mark's glyph. Unset, the mark draws the Item's `status`: the 8px dot without one, and
   * at `md` and `lg` a check on `complete` and a cross on `error`. With children, the mark fills
   * the lane and holds them, in the status's colors, or on a muted fill without a `status`. The
   * mark sizes a direct `svg` child to 60% of its content box, which a ring's border makes smaller
   * than the lane.
   */
  children?: ReactNode;
};
/** Props for `Timeline.Content`, a native `div`'s props. */
export type TimelineContentProps = ComponentProps<"div">;
/** Props for `Timeline.Badges`, a native `div`'s props. */
export type TimelineBadgesProps = ComponentProps<"div"> & {
  /**
   * The event's `Timeline.Badge`s. Render the Badges first in the `Timeline.Content`, before the
   * `Timeline.Title`. Each row is at least 22px tall, the Title's line, or 30px when it shows an
   * `lg` badge, as is every row before the Title when one of them does, and a one-line badge
   * centers on its row. In a vertical or wide alternate list the mark centers on the first row;
   * where a folded alternate list stacks the Item's `Timeline.Opposite` above its body, the mark
   * stays on the opposite cell. The badges wrap onto more rows when they do not fit. A label too
   * long for the column wraps inside its badge and grows its row downward, while its first line
   * stays on the row's center. A row that is `hidden`, or whose badges are all `hidden` or not
   * rendered, takes no room, and the part after it leads. A class that hides a badge, such as
   * `hidden md:inline-flex`, keeps its line. In a wide alternate list the row lines up at the end
   * on the Items whose body sits before the rail.
   */
  children?: ReactNode;
};
/**
 * Props for `Timeline.Badge`, Badge's props. A `hidden` badge takes no room in its row; a class
 * that hides it, such as `hidden md:inline-flex`, hides the badge and keeps its line, so hide it
 * with `hidden` or by not rendering it.
 */
export type TimelineBadgeProps = Omit<BadgeProps, "size"> & {
  /**
   * The text size and padding: `sm`, 20px tall, `default`, 22px, or `lg`, 30px, on one line of
   * text. `sm` and `default` fit the `Timeline.Badges` row's 22px line. An `lg` badge makes its row
   * 30px tall, and the row's other badges center on it. In a row before the `Timeline.Title` it
   * makes every row there 30px tall and raises the Item's leading line to 30px, so the mark centers
   * on the first row in a vertical or wide alternate list. Where a folded alternate list stacks the
   * Item's `Timeline.Opposite` above its body, the mark stays on the opposite cell.
   */
  size?: BadgeProps["size"];
};
/** The statuses an Item can show. */
type TimelineStatus = NonNullable<TimelineItemProps["status"]>;
type HeadingProps = ComponentPropsWithoutRef<typeof Heading>;

/** Props for `Timeline.Title`, Heading's props except `noMargin`. */
export type TimelineTitleProps = Omit<HeadingProps, "noMargin" | "level" | "size" | "font"> & {
  /** The type size. It replaces the size the `level` sets. */
  size?: HeadingProps["size"];
  /** The font weight. It replaces the medium weight every level sets. */
  font?: HeadingProps["font"];
  /**
   * The outline level, `1` to `6`, which picks the rendered `h1` to `h6`. The title keeps the same
   * type in every theme: 24/33 at level 1, 18/24.75 at level 2 and 16/22 from level 3 down, all at
   * 500, unless `size` or `font` replaces it.
   */
  level?: HeadingProps["level"];
};
/** Props for `Timeline.Time`, a native `time`'s props with `date` in place of `dateTime`. */
export type TimelineTimeProps = Omit<ComponentProps<"time">, "dateTime"> & {
  /**
   * The event's date or instant. An HTML date or date-time string passes through unchanged onto
   * the host `dateTime`, so a server and a browser in different time zones render the same value.
   * Such a string is a date, such as `2026-10-20`, or a date-time with an offset, such as
   * `2026-10-20T10:00Z` or `2026-10-20T10:00+02:00`. A date-time without an offset names a
   * different instant in each time zone, so development builds warn about one. The part normalizes
   * a `Date` with `toISOString()`, and also any other string the JavaScript date parser reads, such
   * as `June 15, 2024`, or `2024-02-30`, which the parser rolls over to March 1. An invalid value
   * throws `RangeError("Timeline.Time received an invalid date")`.
   */
  date: string | Date;
};
/** Props for `Timeline.Description`, a native `div`'s props. */
export type TimelineDescriptionProps = ComponentProps<"div">;

/** The ordered list of events. */
function TimelineRoot({
  className,
  layout = "vertical",
  spacing = "default",
  indicatorSize = "dot",
  // Safari drops the list role of a list whose items draw no marker, as these flex and grid items
  // do, unless the list states it. Destructured, so a forwarded `role={undefined}` keeps it and a
  // defined role replaces it.
  role = "list",
  ...props
}: TimelineRootProps): ReactElement {
  const { root } = timelineVariants({ layout, spacing, indicatorSize });
  return (
    <ol
      role={role}
      data-slot="timeline"
      className={cn(root(), className)}
      {...props}
      // The state the custom variants read comes after the consumer's props, so a forwarded data
      // attribute cannot replace it.
      data-layout={layout}
      data-spacing={spacing}
      data-indicator-size={indicatorSize}
      data-timeline-part="root"
    />
  );
}

/**
 * The mark in the lane. Its fill, ring, shape and glyph follow the Item's `data-status` through
 * the parts between them, so it needs no status of its own. Without children it renders the
 * three glyphs, and its status classes show the one the status draws.
 */
function TimelineMark({ className, children, ...props }: TimelineMarkProps): ReactElement {
  if (children !== undefined) {
    // A mark with children is a lane-sized node around them. Its `null` marker states that it has
    // no skeleton role, so `SkeletonReveal` measures what it holds.
    const { mark } = timelineVariants({ kind: "custom" });
    return (
      <span
        data-slot="timeline-mark"
        className={cn(mark(), className)}
        {...props}
        data-mark="custom"
        data-timeline-part="mark"
        data-skeleton-part={null}>
        {children}
      </span>
    );
  }
  const { mark } = timelineVariants({ kind: "default" });
  return (
    <span
      data-slot="timeline-mark"
      className={cn(mark(), className)}
      {...props}
      data-mark="default"
      data-timeline-part="mark"
      data-skeleton-part={"timeline-mark" satisfies SkeletonPart}>
      <Check data-glyph="check" className={glyph()} />
      <X data-glyph="cross" className={glyph()} />
      <span data-glyph="halo" className={halo()} />
    </span>
  );
}

/** The hidden status text: `statusLabel` when given, else the locale text for a labeled status. */
function TimelineStatusText({
  status,
  statusLabel,
}: {
  readonly status: TimelineStatus;
  readonly statusLabel: string | undefined;
}): ReactElement | null {
  if (statusLabel !== undefined) {
    return statusLabel === "" ? null : <span className="sr-only">{`${statusLabel} `}</span>;
  }
  if (status === "current") {
    return null;
  }
  return <TimelineStatusLabel status={status} />;
}

/** One event: its hidden status text, then its parts. */
function TimelineItem({
  className,
  children,
  status,
  statusLabel,
  "aria-current": ariaCurrent,
  ...props
}: TimelineItemProps): ReactElement {
  return (
    <li
      data-slot="timeline-item"
      // A forwarded `aria-current={undefined}` keeps the automatic `"step"`, and any explicit
      // value, `false` included, replaces it.
      {...definedProps({ "aria-current": ariaCurrent ?? (status === "current" ? "step" : undefined) })}
      className={cn(item(), className)}
      {...props}
      // After the consumer's props, so a forwarded `data-status` cannot replace the status, and an
      // Item without `status` writes none, which React leaves off the element.
      data-status={status}
      data-timeline-part="item">
      {status === undefined ? null : <TimelineStatusText status={status} statusLabel={statusLabel} />}
      {children}
    </li>
  );
}

/** The cell across the rail from the body. */
function TimelineOpposite({ className, ...props }: TimelineOppositeProps): ReactElement {
  return (
    <div
      data-slot="timeline-opposite"
      className={cn(oppositeCell(), className)}
      {...props}
      data-timeline-part="opposite"
    />
  );
}

/**
 * The rail: the incoming connector, the lane with the mark, and the outgoing connector. An empty
 * lane draws no mark, and the two connectors meet.
 */
function TimelineIndicator({
  className,
  children,
  // Destructured, so a forwarded `aria-hidden={undefined}` keeps the rail hidden and a defined
  // value replaces it.
  "aria-hidden": ariaHidden = true,
  ...props
}: TimelineIndicatorProps): ReactElement {
  return (
    <div
      data-slot="timeline-indicator"
      aria-hidden={ariaHidden}
      className={cn(rail(), className)}
      {...props}
      data-timeline-part="indicator">
      <span data-slot="timeline-connector" className={incoming()} data-timeline-part="connector" />
      <div data-slot="timeline-lane" className={lane()} data-timeline-part="lane">
        {/* Unset shows the default mark; `null` stays `null`, which leaves the lane empty. */}
        {children === undefined ? <TimelineMark /> : children}
      </div>
      <span data-slot="timeline-connector" className={outgoing()} data-timeline-part="connector" />
    </div>
  );
}

/** The event's body, beside or across from the rail. */
function TimelineContent({ className, ...props }: TimelineContentProps): ReactElement {
  return (
    <div
      data-slot="timeline-content"
      className={cn(content(), className)}
      {...props}
      data-timeline-part="content"
    />
  );
}

/**
 * The size Heading gave each level before the theme roles: `2xl` at level 1, `lg` at level 2 and
 * the default size from level 3 down.
 */
function levelSize(level: NonNullable<HeadingProps["level"]>): NonNullable<HeadingProps["size"]> {
  switch (level) {
    case 1:
      return "2xl";
    case 2:
      return "lg";
    default:
      return "default";
  }
}

/**
 * An item's title, a level 3 Heading by default. It is not a document section heading, so it
 * keeps Heading's scale from before the theme roles at 500 in every theme instead of reading the
 * level's roles. A `size` or `font` prop still replaces either. The title passes the resolved size
 * and font after the rest props, so a forwarded `undefined` cannot erase them.
 */
function TimelineTitle({ className, level = 3, size, font, ...props }: TimelineTitleProps): ReactElement {
  return (
    <Heading
      data-slot="timeline-title"
      className={cn(title(), className)}
      level={level}
      {...props}
      data-timeline-part="title"
      size={size ?? levelSize(level)}
      font={font ?? "default"}
      noMargin
    />
  );
}

/**
 * An HTML valid date, such as `2026-10-20`, or date-time, such as `2026-10-20T10:00` with optional
 * seconds and fraction. The `time` group holds a date-time's time, and the `offset` group its
 * optional time-zone offset: `Z`, `+02:00` or `+0200`. The JavaScript parser also reads a
 * lowercase `z`; HTML does not.
 */
const HTML_DATE_TIME =
  /^(?<year>\d{4,})-(?<month>\d{2})-(?<day>\d{2})(?<time>[T ](?<hour>\d{2}):\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?<offset>Z|[+-]\d{2}:?\d{2})?)?$/u;

/**
 * Whether a grammar match names a day that fits its month and an hour from 00 to 23. The
 * JavaScript parser rolls `2024-02-30` over to March 1 and `T24:00` over to the next day, where
 * HTML rejects both.
 */
function fitsCalendar({ year, month, day, hour }: Record<string, string | undefined>): boolean {
  const calendarDay = new Date(0);
  calendarDay.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  return calendarDay.getUTCDate() === Number(day) && (hour === undefined || Number(hour) < 24);
}

function machineDateTime(date: string | Date): string {
  const timeDate = new Date(date);
  if (Number.isNaN(timeDate.getTime())) {
    throw new RangeError("Timeline.Time received an invalid date");
  }
  const grammar = date instanceof Date ? null : HTML_DATE_TIME.exec(date);
  if (grammar?.groups === undefined || !fitsCalendar(grammar.groups)) {
    return timeDate.toISOString();
  }
  const { time, offset } = grammar.groups;
  if (isThemeDevelopment() && time !== undefined && offset === undefined) {
    console.warn(
      `Timeline.Time: "${grammar.input}" has no time-zone offset, so it names a different instant in each time zone. Add an offset such as "Z" or "+02:00", or pass a Date.`
    );
  }
  return grammar.input;
}

/** The event's date, as a `time` element whose `dateTime` comes from `date`. */
function TimelineTime({ children, className, date, ...props }: TimelineTimeProps): ReactElement {
  return (
    <time
      data-slot="timeline-time"
      className={cn(time(), className)}
      {...props}
      data-timeline-part="time"
      dateTime={machineDateTime(date)}>
      {children}
    </time>
  );
}

/** The event's badges, a wrapping row at the top of its `Timeline.Content`. */
function TimelineBadges({ className, ...props }: TimelineBadgesProps): ReactElement {
  return (
    <div
      data-slot="timeline-badges"
      className={cn(badgeRow(), className)}
      {...definedProps(props)}
      data-timeline-part="badges"
    />
  );
}

/**
 * A `Badge` in a `Timeline.Badges` row, inside a box at least the row's line tall that puts the
 * Badge's first line on the line's center. The props go to the Badge, and `hidden` to the box too,
 * so a hidden Badge takes no room. The box writes the size as `data-size`, which an `lg` Badge's
 * row reads to grow, and its Item to raise its leading line when the row leads.
 */
function TimelineBadge({ size = "default", ...props }: TimelineBadgeProps): ReactElement {
  return (
    <span
      data-slot="timeline-badge-line"
      className={badgeLine()}
      {...definedProps({ hidden: props.hidden })}
      data-timeline-part="badge-line"
      data-size={size}>
      <Badge data-slot="timeline-badge" size={size} {...definedProps(props)} data-timeline-part="badge" />
    </span>
  );
}

/** The event's description. */
function TimelineDescription({ className, ...props }: TimelineDescriptionProps): ReactElement {
  return (
    <div
      data-slot="timeline-description"
      className={cn(description(), className)}
      {...props}
      data-timeline-part="description"
    />
  );
}

TimelineRoot.displayName = "Timeline.Root";
TimelineItem.displayName = "Timeline.Item";
TimelineOpposite.displayName = "Timeline.Opposite";
TimelineIndicator.displayName = "Timeline.Indicator";
TimelineMark.displayName = "Timeline.Mark";
TimelineContent.displayName = "Timeline.Content";
TimelineBadges.displayName = "Timeline.Badges";
TimelineBadge.displayName = "Timeline.Badge";
TimelineTitle.displayName = "Timeline.Title";
TimelineTime.displayName = "Timeline.Time";
TimelineDescription.displayName = "Timeline.Description";

export const Timeline = {
  Root: TimelineRoot,
  Item: TimelineItem,
  Opposite: TimelineOpposite,
  Indicator: TimelineIndicator,
  Mark: TimelineMark,
  Content: TimelineContent,
  Badges: TimelineBadges,
  Badge: TimelineBadge,
  Title: TimelineTitle,
  Time: TimelineTime,
  Description: TimelineDescription,
};
