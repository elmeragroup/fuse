/**
 * The parts Calendar and RangeCalendar share: the kit grid's parts drawn from Fuse's calendar
 * recipe, the parts the kit leaves to the consumer's markup (the header, the visible-range heading,
 * the month frames and the grid's table sections), and the mapping from the kit's day attributes to
 * the flags the recipe styles.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as DateTime from "effect/DateTime";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { Calendar as KitCalendar } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { calendarVariants } from "@elmeragroup/fuse-core/components/calendar/calendar-variants";
import { calendarStrings } from "@elmeragroup/fuse-core/components/calendar/intl/index";
import { weekdayStyle } from "@elmeragroup/fuse-core/components/calendar/weekday-style";
import { CaretLeft as CaretLeftGlyph } from "@elmeragroup/fuse-core/icons/phosphor/caret-left";
import { CaretRight as CaretRightGlyph } from "@elmeragroup/fuse-core/icons/phosphor/caret-right";
import { canonicalSpaces } from "@elmeragroup/fuse-core/intl/canonical-spaces";
import { rangeSeparator } from "@elmeragroup/fuse-core/intl/range-separator";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { decorativeIcon } from "./phosphor-icon";
import { styled, withFinished } from "./styled";
import type { Keyed } from "./styled";

const styles = calendarVariants();
const caretLeft = decorativeIcon(CaretLeftGlyph);
const caretRight = decorativeIcon(CaretRightGlyph);

/** The flags React Fuse's calendar writes on a day and its cell, each a bare `data-*` attribute. */
export type DayFlags = {
  readonly selected: boolean;
  readonly inRange: boolean;
  readonly start: boolean;
  readonly end: boolean;
  readonly highlighted: boolean;
  readonly invalid: boolean;
};

/** A day that holds no flags. */
export const NO_FLAGS: DayFlags = {
  selected: false,
  inRange: false,
  start: false,
  end: false,
  highlighted: false,
  invalid: false,
};

/** What a day's flags and name are worked out from: its date and the kit's attributes on it. */
export type KitDay = {
  readonly date: DateTime.Utc;
  readonly attrs: Readonly<Record<string, string>>;
  /** Whether the kit leaves the day out of the user's reach: disabled, or a neighboring month's. */
  readonly inert: boolean;
  readonly unavailable: boolean;
};

/** How one calendar kind maps the kit's day to React Fuse's flags and name. */
export type Selection = {
  /** The day's flags. */
  readonly flags: (day: KitDay) => DayFlags;
  /** The text before the day's name, such as a range's description, or `""`. */
  readonly namePrefix: (day: KitDay) => string;
};

/** Everything a calendar's parts read besides the kit's own parts. */
export type GridContext = {
  readonly locale: SupportedLocale;
  readonly min: DateTime.Utc | null;
  readonly max: DateTime.Utc | null;
  readonly isDateUnavailable: ((date: DateTime.Utc) => boolean) | undefined;
  /** The calendar kind's selection. Without it, the calendar selects one date. */
  readonly selection?: Selection | undefined;
};

/** A day: midnight UTC of any `DateTime`'s calendar day, as the kit normalizes it. */
export const toDay = (date: DateTime.DateTime): DateTime.Utc => DateTime.removeTime(date);

/** Whether two days are the same. */
export const sameDay = (a: DateTime.Utc, b: DateTime.Utc): boolean => DateTime.Equivalence(a, b);

/** Whether a day lies outside the inclusive bounds. */
export const outOfRange = (date: DateTime.Utc, min: DateTime.Utc | null, max: DateTime.Utc | null): boolean =>
  (min !== null && DateTime.isLessThan(date, min)) || (max !== null && DateTime.isGreaterThan(date, max));

/** What a calendar reads today from: the nearest provider's zone and today, if any. */
export type TodaySource = {
  readonly timeZone: string | undefined;
  readonly today: DateTime.Utc | undefined;
};

/**
 * Today for a calendar the consumer gives no `today`: the provider's, which moves at midnight,
 * else the clock read in the provider's zone, else in the runtime's.
 *
 * @param source - The provider's zone and today, if any.
 * @returns Today.
 */
export const todayFrom = (source: TodaySource): DateTime.Utc => source.today ?? todayIn(source.timeZone);

/**
 * Today's date in a time zone, as the midnight-UTC day the kit takes: the provider's zone, else the
 * runtime's.
 *
 * @param timeZone - An IANA time zone, or `undefined` for the runtime's.
 * @returns Today.
 */
export const todayIn = (timeZone: string | undefined): DateTime.Utc =>
  toDay(
    DateTime.makeZonedUnsafe(Date.now(), {
      timeZone: timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
  );

const utcFormat = (locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, calendar: "gregory", timeZone: "UTC" });

/**
 * The visible months' name, as React Fuse's visible-range heading writes it: "October 2026", or the
 * first and last month joined by the locale's range separator, with a shared year written once.
 *
 * @param locale - The locale.
 * @param first - The first visible month.
 * @param last - The last visible month.
 * @returns The name.
 */
export const monthRangeName = (locale: SupportedLocale, first: DateTime.Utc, last: DateTime.Utc): string => {
  const monthYear = utcFormat(locale, { month: "long", year: "numeric" });
  const end = DateTime.formatIntl(last, monthYear);
  if (DateTime.formatIsoDateUtc(first) === DateTime.formatIsoDateUtc(last)) return canonicalSpaces(end);
  const sameYear = DateTime.getPartUtc(first, "year") === DateTime.getPartUtc(last, "year");
  const start = DateTime.formatIntl(first, sameYear ? utcFormat(locale, { month: "long" }) : monthYear);
  return canonicalSpaces(`${start}${rangeSeparator(locale)}${end}`);
};

/**
 * The format of a day's full name, "Monday, October 12, 2026", as the kit's day label and React Fuse
 * write it.
 *
 * @param locale - The locale.
 * @returns The format.
 */
export const dayNameFormat = (locale: string): Intl.DateTimeFormat =>
  utcFormat(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" });

/**
 * Edits the element a kit part's builder builds, after the part's own attributes. It runs as the
 * builder's outermost hook, so it sees what the kit and the consumer wrote. It builds the element
 * for two changes `effect/ui` gives no part for, which are upstream debt. The day and its cell read
 * the kit's day state, which the day's part does not expose (#1433). The range calendar's root puts
 * its prompt before the consumer's children, and a `forward` hook adds children only after them
 * (#1434).
 *
 * @param part - What the kit's part returned.
 * @param edit - The change to the built element.
 * @returns The builder with the hook, typed as the part returned it.
 */
export const editBuilt = <T>(
  part: T,
  edit: (element: View.Element<unknown, unknown>) => View.Element<unknown, unknown>
): T => {
  if (!(part instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.div");
  const out: unknown = part.forward((node) => edit(View.build(node, [])));
  // SAFETY: `forward` returns a copy of the same builder class and tag, which is the part's result
  // type, and the hook returns the element the builder built, changed only in its attributes and
  // children.
  return out as T;
};

/**
 * Writes `own` over an element's attributes. An `undefined` value removes the attribute.
 *
 * @param element - The element.
 * @param own - The attributes.
 * @returns The element with them.
 */
const withAttrs = <E extends View.Element<unknown, unknown>>(
  element: E,
  own: Readonly<Record<string, string | undefined>>
): E => {
  const attrs = Object.fromEntries(
    Object.entries({ ...element.attrs, ...own }).filter(
      (entry): entry is [string, string] => entry[1] !== undefined
    )
  );
  return { ...element, attrs };
};

/**
 * Writes the defined values of `own` over an element's attributes and leaves the rest as they are.
 *
 * @param element - The element.
 * @param own - The attributes, `undefined` for one to leave alone.
 * @returns The element with them.
 */
export const withPresent = <E extends View.Element<unknown, unknown>>(
  element: E,
  own: Readonly<Record<string, string | undefined>>
): E => ({
  ...element,
  attrs: {
    ...element.attrs,
    ...Object.fromEntries(
      Object.entries(own).filter((entry): entry is [string, string] => entry[1] !== undefined)
    ),
  },
});

const flag = (on: boolean): string | undefined => (on ? "" : undefined);

/** The flag attributes, written or removed, the day and its cell share. */
const flagAttributes = (flags: DayFlags) => ({
  "data-selected": flag(flags.selected),
  "data-in-range": flag(flags.inRange),
  "data-selection-start": flag(flags.start),
  "data-selection-end": flag(flags.end),
  "data-highlighted": flag(flags.highlighted),
  "data-invalid": flag(flags.invalid),
});

const isPresent = (attrs: Readonly<Record<string, string>>, name: string): boolean =>
  attrs[name] !== undefined;

/**
 * A part the kit leaves to the consumer's markup: the builder with the recipe's classes and the
 * part's attributes.
 *
 * @param recipe - The recipe's classes.
 * @param attributes - The slot and any fixed attributes.
 * @returns The part.
 */
const slotted =
  (recipe: string, attributes: Readonly<Record<string, string>>) =>
  <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
    styled(element, recipe, attributes);

/** The kit's parts, which RangeCalendar's share. */
type KitParts = Component.Headless.Parts<typeof KitCalendar>;

/** The kit's parts for one visible month. */
type KitMonth = KitParts["months"][number];

/** A part the kit leaves to the consumer's markup, for the builder of one tag. */
export type MarkupPart<Tag extends string> = <B extends View.PartTarget<Tag>>(
  element: B
) => ReturnType<B["attr"]>;

/** One visible month's parts: the kit's, styled, and the ones Fuse adds. */
export type GridMonth = KitMonth & {
  /** The month's frame around its heading and grid, `calendar-month`. */
  readonly root: MarkupPart<string>;
  /** The weekday row's section, `calendar-day-grid-header`, hidden from assistive technology. */
  readonly gridHeader: MarkupPart<"thead">;
  /** The weekday row, `calendar-day-grid-header-row`. */
  readonly gridHeaderRow: MarkupPart<"tr">;
  /** The weeks' section, `calendar-day-grid-body`. */
  readonly gridBody: MarkupPart<"tbody">;
  /** One week, `calendar-day-grid-row`. */
  readonly gridRow: MarkupPart<"tr">;
};

/** A day as a render drew it: its date as ISO text, its flags, and whether the user cannot pick it. */
type DrawnDay = { readonly date: string; readonly flags: DayFlags; readonly blocked: boolean };

/**
 * The key a built day's element keeps its `DrawnDay` under. A symbol key stays out of the
 * element's attributes, and an object spread copies it, so it outlasts the copies a decoration of
 * the day makes, such as RangeCalendar's tab stop.
 */
const DRAWN_DAY = Symbol("fuse.calendar.drawnDay");

type DrawnElement = View.Element<unknown, unknown> & { readonly [DRAWN_DAY]?: DrawnDay };

/**
 * The state of the first day drawn for `date` in `element` or under it.
 *
 * @param element - A built element, such as a cell.
 * @param date - The day's ISO text.
 * @returns Its state, or `undefined` when no day for `date` is drawn there.
 */
const drawnDayIn = (element: DrawnElement, date: string): DrawnDay | undefined => {
  const own = element[DRAWN_DAY];
  if (own?.date === date) return own;
  for (const child of element.children) {
    const found = child._tag === "Element" ? drawnDayIn(child, date) : undefined;
    if (found !== undefined) return found;
  }
  return undefined;
};

/** The parts `fuseCalendarParts` draws: the kit's, styled, and the ones Fuse adds. */
export type GridParts = Omit<KitParts, "months"> & {
  /** Each visible month's parts, from the first. */
  readonly months: readonly [GridMonth, ...ReadonlyArray<GridMonth>];
  /** The row above the months, `calendar-header`. */
  readonly header: MarkupPart<string>;
  /** The visible months as one heading, `calendar-visible-range-heading`, named unless the builder has children. */
  readonly visibleRangeHeading: MarkupPart<string>;
  /** The visible months' row, `calendar-months`. */
  readonly monthList: MarkupPart<string>;
};

/**
 * Draws the kit's calendar parts from Fuse's recipe.
 *
 * @param h - The consumer's view helper.
 * @param kit - The kit's parts.
 * @param context - The locale, the bounds and the calendar kind's selection.
 * @returns The parts with Fuse's styles and its added parts.
 */
export const fuseCalendarParts = <Msg>(h: Html.H<Msg>, kit: KitParts, context: GridContext): GridParts => {
  const { locale, min, max } = context;
  const selection: Selection = context.selection ?? {
    flags: (day) =>
      day.attrs["data-selected"] === undefined
        ? NO_FLAGS
        : { ...NO_FLAGS, selected: true, invalid: day.unavailable || outOfRange(day.date, min, max) },
    namePrefix: () => "",
  };
  const strings = new LocalizedStringFormatter(locale, calendarStrings);
  const single = kit.months.length === 1;
  const weekdayFormat = utcFormat(locale, { weekday: weekdayStyle(locale) });
  const dayFormat = dayNameFormat(locale);
  const firstWeek = kit.months[0].weeks[0] ?? [];

  const monthButton = <B extends View.PartTarget<"button">>(
    element: B,
    slot: string,
    labelKey: "previous" | "next"
  ) =>
    styled(element, cn(buttonVariants({ variant: "ghost", size: "icon" }), styles.nav()), {
      "data-slot": slot,
      "data-size": "icon",
      "data-skeleton-part": "button",
      "aria-label": strings.format(labelKey),
    });

  /** The caret a month button shows unless the builder has children, pointing along the writing direction. */
  const withCaret = <B extends View.PartTarget<"button">>(
    part: B,
    caret: typeof caretLeft
  ): ReturnType<B["attr"]> =>
    // React Fuse's month button stays focusable when disabled, so focus that paged to the last
    // month stays on it. The kit's step refuses a press past the bound, so the native `disabled`
    // goes and `aria-disabled` carries the state.
    withFinished(part, (button) => ({
      attrs: {
        "aria-disabled": isPresent(button.elementAttrs, "data-disabled") ? "true" : "false",
        disabled: undefined,
      },
      append: button.hasChildren ? [] : [caret("rtl:-scale-x-100")],
    }));

  const dayName_ = (day: KitDay, flags: DayFlags): string => {
    let name = DateTime.formatIntl(day.date, dayFormat);
    const prefix = day.inert ? "" : selection.namePrefix(day);
    if (prefix !== "") name = `${prefix}, ${name}`;
    if (isPresent(day.attrs, "data-today"))
      name = strings.format(flags.selected ? "todayDateSelected" : "todayDate", { date: name });
    else if (flags.selected) name = strings.format("dateSelected", { date: name });
    if (min !== null && sameDay(min, day.date)) name = `${name}, ${strings.format("minimumDate")}`;
    else if (max !== null && sameDay(max, day.date)) name = `${name}, ${strings.format("maximumDate")}`;
    return name;
  };

  /**
   * What the kit's day says of a date, with React Fuse's markers: its attributes, whether the user
   * can reach it, and its flags. The day and its cell both read it, so the cell's flags follow its
   * date whatever else the consumer draws in it.
   */
  const dayState = (button: View.Element<unknown, unknown>, date: DateTime.Utc, unavailable: boolean) => {
    // A neighboring month's day is invisible and out of the user's reach, so it carries React
    // Fuse's disabled markers, though the kit leaves it an enabled button.
    const { attrs } = isPresent(button.attrs, "data-outside-month")
      ? withAttrs(button, { "data-disabled": "", "aria-disabled": "true" })
      : button;
    const inert = isPresent(attrs, "data-disabled");
    const kitDay: KitDay = { date, attrs, inert, unavailable: !inert && unavailable };
    // A day the user cannot reach holds no flags, as in React Fuse.
    return { kitDay, flags: inert ? NO_FLAGS : selection.flags(kitDay) };
  };

  const monthParts = (month: KitMonth): GridMonth => {
    const heading: KitMonth["heading"] = View.wrapPart(
      month.heading,
      <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
        month.heading(
          styled(element, cn(styles.monthHeading(), single && "sr-only"), {
            "data-slot": "calendar-month-heading",
          })
        )
    );
    const grid: KitMonth["grid"] = View.wrapPart(
      month.grid,
      <B extends View.PartTarget<"table">>(element: B): ReturnType<B["attr"]> =>
        month.grid(styled(element, styles.dayGrid(), { "data-slot": "calendar-day-grid" }))
    );
    /**
     * What the kit's day for `date` says, built and dropped, for a cell drawn without its day. The
     * kit's day exposes no state on its part, which is upstream debt (#1433).
     */
    const probedDay = (date: DateTime.Utc): DrawnDay => {
      const unavailable = context.isDateUnavailable?.(date) ?? false;
      const probe = View.build(month.day({ element: h.button, date, unavailable }), []);
      const { kitDay, flags } = dayState(probe, date, unavailable);
      return { date: DateTime.formatIsoDateUtc(date), flags, blocked: kitDay.inert || unavailable };
    };
    const cell: KitMonth["cell"] = View.wrapPart(
      month.cell,
      <B extends Keyed<"td">>(options: {
        readonly element: B;
        readonly date: DateTime.DateTime;
      }): ReturnType<B["attr"]> =>
        editBuilt(
          month.cell({
            ...options,
            element: styled(options.element, styles.dayGridCell(), { "data-slot": "calendar-day-grid-cell" }),
          }),
          (td) => {
            // The day's flags reach its cell, so the recipe paints a range's band across cells. They
            // come from the day drawn inside the cell for its date, which a day's hook builds before
            // the cell's own runs, so they follow the `unavailable` passed to that day. A cell drawn
            // without one reads the kit's day for its date, built and dropped.
            const date = toDay(options.date);
            const { flags, blocked } = drawnDayIn(td, DateTime.formatIsoDateUtc(date)) ?? probedDay(date);
            return withAttrs(td, {
              ...flagAttributes(flags),
              // As React Fuse writes them: selected from the day's flags, present only when true.
              "aria-selected": flags.selected ? "true" : undefined,
              "aria-disabled": blocked ? "true" : undefined,
            });
          }
        )
    );
    const day: KitMonth["day"] = View.wrapPart(
      month.day,
      <B extends Keyed<"button">>(options: {
        readonly element: B;
        readonly date: DateTime.DateTime;
        readonly unavailable?: boolean | undefined;
      }): ReturnType<B["attr"]> => {
        const date = toDay(options.date);
        const unavailable = options.unavailable ?? context.isDateUnavailable?.(date) ?? false;
        const drawn = month.day({
          ...options,
          unavailable,
          element: styled(options.element, styles.day(), { "data-slot": "calendar-day-button" }),
        });
        return editBuilt(drawn, (button) => {
          const { kitDay, flags } = dayState(button, date, unavailable);
          const { inert } = kitDay;
          const stated = withAttrs(button, {
            ...flagAttributes(flags),
            "aria-label": dayName_(kitDay, flags),
            "data-current": flag(isPresent(kitDay.attrs, "data-today")),
            // Rewrite the kit's marker here because only the built button tells us if the day is disabled.
            "data-unavailable": flag(kitDay.unavailable),
          });
          // Written only when they hold, so a Field's own `aria-invalid` on the day stays.
          const labelled = withPresent(stated, {
            "aria-invalid": flags.invalid ? "true" : undefined,
            "data-disabled": flag(inert),
            // React Fuse marks every day the user cannot pick, disabled ones included.
            "aria-disabled": inert || unavailable ? "true" : undefined,
          });
          const result =
            labelled.children.length > 0
              ? labelled
              : { ...labelled, children: [View.text(String(DateTime.getPartUtc(date, "day")))] };
          const drawnDay: DrawnDay = {
            date: DateTime.formatIsoDateUtc(date),
            flags,
            blocked: inert || unavailable,
          };
          return { ...result, [DRAWN_DAY]: drawnDay };
        });
      }
    );
    return {
      ...month,
      /** The month's frame around its heading and grid, `calendar-month`. */
      root: slotted(styles.month(), { "data-slot": "calendar-month" }),
      /** The kit's heading, `calendar-month-heading`, visually hidden while one month shows. */
      heading,
      /** The kit's grid, `calendar-day-grid`. */
      grid,
      /** The weekday row's section, `calendar-day-grid-header`, hidden from assistive technology. */
      gridHeader: slotted(styles.dayGridHeader(), {
        "data-slot": "calendar-day-grid-header",
        "aria-hidden": "true",
      }),
      /** The weekday row, `calendar-day-grid-header-row`. */
      gridHeaderRow: slotted(styles.dayGridHeaderRow(), { "data-slot": "calendar-day-grid-header-row" }),
      /** The weeks' section, `calendar-day-grid-body`. */
      gridBody: slotted(styles.dayGridBody(), { "data-slot": "calendar-day-grid-body" }),
      /** One week, `calendar-day-grid-row`. */
      gridRow: slotted(styles.dayGridRow(), { "data-slot": "calendar-day-grid-row" }),
      /** The kit's cell, `calendar-day-grid-cell`, which carries its day's flags. */
      cell,
      /** The kit's day, `calendar-day-button`, with the day number unless the builder has children. */
      day,
    };
  };

  const weekday: KitParts["weekday"] = View.wrapPart(
    kit.weekday,
    <B extends Keyed<"th">>(options: {
      readonly element: B;
      readonly index: number;
    }): ReturnType<B["attr"]> => {
      const date = firstWeek[options.index];
      return withFinished(
        kit.weekday({
          ...options,
          element: styled(options.element, styles.dayGridHeaderCell(), {
            "data-slot": "calendar-day-grid-header-cell",
          }),
        }),
        (th) => ({
          append: th.hasChildren || date === undefined ? [] : [DateTime.formatIntl(date, weekdayFormat)],
        })
      );
    }
  );

  const previous: KitParts["previous"] = View.wrapPart(
    kit.previous,
    <B extends View.PartTarget<"button">>(element: B): ReturnType<B["attr"]> =>
      withCaret(kit.previous(monthButton(element, "calendar-decrement-month", "previous")), caretLeft)
  );
  const next: KitParts["next"] = View.wrapPart(
    kit.next,
    <B extends View.PartTarget<"button">>(element: B): ReturnType<B["attr"]> =>
      withCaret(kit.next(monthButton(element, "calendar-increment-month", "next")), caretRight)
  );

  const first = kit.months[0].month;
  const last = kit.months[kit.months.length - 1]?.month ?? first;
  const [firstMonth, ...rest] = kit.months;
  return {
    ...kit,
    months: [monthParts(firstMonth), ...rest.map(monthParts)] as const,
    /** The row above the months, `calendar-header`. */
    header: slotted(styles.header(), { "data-slot": "calendar-header" }),
    /** The kit's previous-month button, `calendar-decrement-month`, a ghost icon button with a caret. */
    previous,
    /** The kit's next-month button, `calendar-increment-month`, a ghost icon button with a caret. */
    next,
    /** The visible months as one heading, `calendar-visible-range-heading`, named unless the builder has children. */
    visibleRangeHeading: <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
      withFinished(
        styled(element, styles.visibleRangeHeading(), {
          "data-slot": "calendar-visible-range-heading",
          "aria-atomic": "true",
        }),
        (heading) => ({ append: heading.hasChildren ? [] : [monthRangeName(locale, first, last)] })
      ),
    /** The visible months' row, `calendar-months`. */
    monthList: slotted(styles.months(), { "data-slot": "calendar-months" }),
    /** The kit's weekday cell, `calendar-day-grid-header-cell`, with the locale's label unless the builder has children. */
    weekday,
  };
};

/**
 * The root's Fuse attributes: its slot, `role="group"`, the recipe, and `data-invalid` and any
 * other state React Fuse writes on it.
 *
 * @param element - The consumer's builder.
 * @param slot - `calendar` or `range-calendar`.
 * @param state - The state attributes, each present when true.
 * @returns The styled builder.
 */
export const styledRoot = <B extends View.PartTarget<string>>(
  element: B,
  slot: string,
  state: Readonly<Record<string, boolean>>
): ReturnType<B["attr"]> => {
  const flags = Object.entries(state).flatMap(([name, on]) => (on ? [[name, ""] as const] : []));
  return styled(element, styles.root(), { "data-slot": slot, role: "group", ...Object.fromEntries(flags) });
};
