/**
 * How Fuse draws the kit's range calendar, for Fuse's RangeCalendar and the calendar in its
 * DateRangePicker: React Fuse's range attributes on each day, the range's description in its ends'
 * names, the hidden prompt, and the held-Enter and still-pointer guards.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import type { RangeCalendar as KitRangeCalendar } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { rangeCalendarStrings } from "@elmeragroup/fuse-core/components/range-calendar/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import {
  NO_FLAGS,
  dayNameFormat,
  editBuilt,
  fuseCalendarParts,
  outOfRange,
  sameDay,
  styledRoot,
  toDay,
  withPresent,
} from "./calendar-grid";
import type { GridMonth, GridParts, KitDay } from "./calendar-grid";
import { EnterRepeatGuard } from "./enter-repeat-guard";
import { failureBoundary } from "./failure-boundary";
import type { FailureBoundary } from "./failure-boundary";
import { StillPointerGuard } from "./still-pointer-guard";
import { styled } from "./styled";
import type { Keyed } from "./styled";

type KitParts = Component.Headless.Parts<typeof KitRangeCalendar>;

/** The parts a Fuse range calendar's `view` draws: the kit's, styled, and the ones Fuse adds. */
export type RangeCalendarParts = Omit<GridParts, "root"> & {
  /**
   * The kit's root, the calendar's `group`. Each day column is at most a seventh of the window,
   * less the calendar's padding and border and 5px at each screen edge, so at large text the
   * calendar fits a phone when it spans the screen edge to edge, as in a picker's popup. The cap
   * reads the window, not the root's parent: inside a page gutter at 200% text the calendar runs
   * past the gutter, and the page scrolls sideways.
   */
  readonly root: KitParts["root"];
  /** The kit's anchor: the first day of a range in progress, or `null`. */
  readonly anchor: KitParts["anchor"];
};

export type Range = { readonly start: DateTime.Utc; readonly end: DateTime.Utc };

/**
 * A day's full name without its year, as React Fuse writes a range's start in the year its end
 * writes.
 *
 * @param format - The format of a day's full name.
 * @param date - The day.
 * @returns The name.
 */
const dayNameWithoutYear = (format: Intl.DateTimeFormat, date: DateTime.Utc): string => {
  const parts = format.formatToParts(DateTime.toDateUtc(date));
  const year = parts.findIndex((part) => part.type === "year");
  // The literal before a trailing year, or after a leading one, goes with it.
  const joiner = parts[year - 1]?.type === "literal" ? year - 1 : year + 1;
  return parts
    .filter((_, index) => year === -1 || (index !== year && index !== joiner))
    .map((part) => part.value)
    .join("");
};

/**
 * The description of a range, as React Fuse writes it: "Selected Range: Monday, October 5 to
 * Friday, October 9, 2026", or "Selected Date: …" for a one-day range.
 *
 * @param format - The format of a day's full name in the locale.
 * @param strings - RangeCalendar's strings in the locale.
 * @param range - The range.
 * @returns The description.
 */
const describeRange = (
  format: Intl.DateTimeFormat,
  strings: LocalizedStringFormatter<string, string>,
  range: Range
): string => {
  if (sameDay(range.start, range.end))
    return strings.format("selectedDateDescription", { date: DateTime.formatIntl(range.start, format) });
  const startDate =
    DateTime.getPartUtc(range.start, "year") === DateTime.getPartUtc(range.end, "year")
      ? dayNameWithoutYear(format, range.start)
      : DateTime.formatIntl(range.start, format);
  const dateRange = strings.format("dateRange", {
    startDate,
    endDate: DateTime.formatIntl(range.end, format),
  });
  return strings.format("selectedRangeDescription", { dateRange });
};

type AnyElement = View.Element<unknown, unknown>;

/** The id of a range calendar's hidden prompt, owned by the calendar, as a headless component. */
const RangePrompt = Html.component({
  name: "FuseRangeCalendarPrompt",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ id: p.id("prompt") }),
});

/** A range's two days in order. */
export const ordered = (a: DateTime.DateTime, b: DateTime.DateTime): Range => {
  const x = toDay(a);
  const y = toDay(b);
  return DateTime.isLessThan(y, x) ? { start: y, end: x } : { start: x, end: y };
};

/** What `rangeCalendarView` reads from its calendar. */
export type RangeCalendarContext = {
  readonly locale: SupportedLocale;
  readonly min: DateTime.Utc | null;
  readonly max: DateTime.Utc | null;
  readonly isDateUnavailable: ((date: DateTime.Utc) => boolean) | undefined;
  /** The value in order, or `null`. */
  readonly value: Range | null;
  /** Whether no day can be picked: the calendar is read-only or disabled. */
  readonly inert: boolean;
  /** Classes the root takes before the calendar's, such as a picker popup's borderless calendar. */
  readonly rootClass: string | undefined;
  /** Whether the tab-stop day takes `autofocus`, so a popover that opens focuses it. */
  readonly focusTabStop?: boolean | undefined;
};

/**
 * Draws a kit range calendar's parts from Fuse's calendar recipe, inside the still-pointer guard
 * and the held-Enter guard. The guards and the prompt take the kit call's `fallback` and
 * `onFailure`. If the view throws, the innermost layer shows the consumer's `fallback` and calls
 * its `onFailure`.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit call's `fallback` and `onFailure` from `failureBoundary`, the kit range
 *   calendar's parts, the locale, bounds, value and state, and the consumer's view over the styled
 *   parts.
 * @returns The guards around the consumer's view.
 */
export const rangeCalendarView = <Msg, RV, RF = never>(
  h: Html.H<Msg>,
  options: FailureBoundary<Msg, RF> & {
    readonly calendar: KitParts;
    readonly context: RangeCalendarContext;
    readonly view: (parts: RangeCalendarParts) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { calendar, context, view } = options;
  const boundary = failureBoundary(options);
  const { locale, min, max, isDateUnavailable, value, inert, rootClass, focusTabStop = false } = context;
  // React Fuse's rule: only the ends count, against the bounds and `isDateUnavailable`.
  const valueInvalid =
    value !== null &&
    (outOfRange(value.start, min, max) ||
      outOfRange(value.end, min, max) ||
      isDateUnavailable?.(value.start) === true ||
      isDateUnavailable?.(value.end) === true);
  const strings = new LocalizedStringFormatter(locale, rangeCalendarStrings);
  const choosing = calendar.anchor !== null;
  const invalid = !choosing && valueInvalid;
  const flags = (day: KitDay) => {
    const { attrs } = day;
    if (attrs["data-in-range"] === undefined || (!invalid && day.unavailable)) return NO_FLAGS;
    return {
      selected: true,
      inRange: true,
      start: attrs["data-range-start"] !== undefined,
      end: attrs["data-range-end"] !== undefined,
      highlighted: choosing,
      invalid,
    };
  };
  const parts = fuseCalendarParts(h, calendar, {
    locale,
    min,
    max,
    isDateUnavailable,
    selection: {
      flags,
      namePrefix: (day) =>
        !choosing && value !== null && (sameDay(day.date, value.start) || sameDay(day.date, value.end))
          ? describeRange(dayNameFormat(locale), strings, value)
          : "",
    },
  });
  const promptText = strings.format(choosing ? "finishRangeSelectionPrompt" : "startRangeSelectionPrompt");
  // Paging draws new days under a resting pointer, and the kit previews to the day a pointer enters,
  // so the root holds that enter back until the pointer moves, as React Fuse's day does.
  //
  // A held Enter would anchor and complete a range in turn on each repeat, so the root cancels
  // repeats, as React Fuse's day does.
  return StillPointerGuard(h, {
    ...boundary,
    view: (still) =>
      EnterRepeatGuard(h, {
        ...boundary,
        view: (guard) =>
          RangePrompt(h, {
            ...boundary,
            view: (prompt) => {
              /**
               * The tab-stop day: described by the prompt while the user can pick it, and with
               * `autofocus`, the kit popover's `initialFocus` marker, when a popover that opens focuses
               * it, as the kit's DatePicker does.
               */
              const tabStop = (day: AnyElement): AnyElement => {
                const { attrs } = day;
                if (attrs.tabindex !== "0") return day;
                const pickable =
                  !inert && attrs["data-unavailable"] === undefined && attrs["data-disabled"] === undefined;
                // Joins a Field's description rather than replacing it.
                const describedBy = !pickable
                  ? attrs["aria-describedby"]
                  : attrs["aria-describedby"] === undefined
                    ? prompt.id
                    : `${attrs["aria-describedby"]} ${prompt.id}`;
                return withPresent(day, {
                  "aria-describedby": describedBy,
                  autofocus: focusTabStop ? "" : undefined,
                });
              };
              const month = (drawn: GridMonth): GridMonth => ({
                ...drawn,
                day: View.wrapPart(
                  drawn.day,
                  <B extends Keyed<"button">>(options: {
                    readonly element: B;
                    readonly date: DateTime.DateTime;
                    readonly unavailable?: boolean | undefined;
                  }): ReturnType<B["attr"]> => editBuilt(drawn.day(options), tabStop)
                ),
              });
              const [first, ...rest] = parts.months;
              // The prompt goes first, so the consumer's last child stays the root's last. A `forward`
              // hook adds children only after the consumer's, which is upstream debt (#1434), so the
              // root is built to put the prompt in front.
              const root: KitParts["root"] = View.wrapPart(
                calendar.root,
                <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
                  editBuilt(
                    still.root(
                      guard.root(
                        calendar.root(
                          styledRoot(
                            rootClass === undefined ? element : styled(element, rootClass),
                            "range-calendar",
                            {
                              "data-invalid": invalid,
                              "data-selecting": choosing,
                            }
                          )
                        )
                      )
                    ),
                    (built) => ({
                      ...built,
                      children: [
                        View.build(h.span.attr("id", prompt.id).attr("hidden", "").children(promptText), []),
                        ...built.children,
                      ],
                    })
                  )
              );
              return view({
                ...parts,
                months: [month(first), ...rest.map(month)] as const,
                root,
                anchor: calendar.anchor,
              });
            },
          }),
      }),
  });
};
