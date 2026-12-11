import type { SupportedLocale } from "../../intl/supported-locale";
/**
 * What a clock's ReferenceLine and ReferenceArea draw in both renderers: a ring or a spoke, an
 * annulus or a sector, the value or range their label prints, whether they draw, and the label's place.
 */
import type { ClockDrawing } from "./chart-polar-model";
import { joinRange, rangeText, slotLabel, slotRangeLabel } from "./chart-text";
import type { ChartX, ValueFormat, XFormat } from "./chart-types";
import { labelPlace, slotOfX, spokePath } from "./clock-chart-dial";
import type { LabelPlace } from "./clock-chart-dial";
import type { FormattedText } from "./format/formatted-text";
import { formatSlot, isClockInterval, slotRunEnds } from "./format/time-format";
import { formatValue } from "./format/value-format";
import { slotAngles } from "./layout/clock";
import { ringPath, sectorPath } from "./layout/clock-path";
import type { SweepBox } from "./layout/polar-angle";

/** What a clock reference draws: its path, the text `{value}` prints, whether it draws and its label's place. */
export type ClockReference = {
  readonly d: string;
  readonly value: FormattedText;
  /** Whether the reference draws, its label included. Readers hear its sentence either way. */
  readonly drawn: boolean;
  readonly place: LabelPlace;
};

/** A ReferenceLine's value: a ring's `y` or a spoke's `x`, with the format its label prints it in. */
export type ClockLineAt =
  | { readonly y: number; readonly format?: ValueFormat | undefined }
  | { readonly x: ChartX; readonly format?: XFormat | undefined };

/** A ReferenceArea's range: an annulus's `y1` and `y2` or a sector's `x1` and `x2`, with its format. */
export type ClockAreaRange =
  | { readonly y1: number; readonly y2: number; readonly format?: ValueFormat | undefined }
  | { readonly x1: ChartX; readonly x2: ChartX; readonly format?: XFormat | undefined };

/**
 * A ReferenceLine on a dial: a ring at a value, or a spoke at an instant's slot start. A `y` outside
 * the radius domain and an `x` outside the cycle draw nothing.
 *
 * @param clock - The dial.
 * @param box - The sweep's box.
 * @param locale - The locale.
 * @param part - The part's display name, which an x string's error names.
 * @param at - The ring's value or the spoke's instant.
 * @returns What the line draws.
 * @throws {ChartCompositionError} `x-type-mismatch` for an x string.
 */
export function clockReferenceLine(
  clock: ClockDrawing,
  box: SweepBox,
  locale: SupportedLocale,
  part: string,
  at: ClockLineAt
): ClockReference {
  if ("y" in at) {
    const radius = clock.radius(at.y);
    // A value outside the radius domain draws nothing. It reads the value domain, since the
    // area-true scale clamps a value below it to a dial with no hole's center.
    const [min, max] = clock.domain;
    // A ring of radius 0, the minimum on a dial with no hole, has nothing to mark.
    const drawn = at.y >= min && at.y <= max && radius > 0;
    return {
      d: drawn ? ringPath(radius) : "",
      value: formatValue(locale, at.y, at.format ?? clock.format, "full"),
      drawn,
      place: labelPlace(box, 0, radius),
    };
  }
  const slot = slotOfX(clock, part, at.x);
  const angle = slot === -1 ? 0 : slotAngles(slot, clock.count).start;
  const start = clock.starts[slot];
  const domain = clock.text.model.domain;
  const interval = domain.kind === "time" ? domain.interval : "hour";
  // An instant outside the cycle draws nothing, its label included, and has no slot to print, as
  // a cartesian x outside the axis has none. On a dial of slots shorter than a day, or with a
  // format, it prints the instant its spoke marks, "time" by default. A coarser slot starts at
  // midnight, so by default it prints the slot's label, as the cartesian line does.
  let value: FormattedText;
  if (start === undefined) value = { text: "", spoken: "" };
  else if (at.format === undefined && !isClockInterval(interval)) value = slotLabel(clock.text, slot);
  else {
    const timeZone = domain.kind === "time" ? domain.timeZone : "UTC";
    value = formatSlot(locale, timeZone, start, interval, at.format ?? "time", "full");
  }
  return {
    d: slot === -1 ? "" : spokePath(angle, clock.inner, 1),
    value,
    drawn: start !== undefined,
    place: labelPlace(box, angle, 1.02),
  };
}

/**
 * A ReferenceArea on a dial: an annulus between two values, clipped to the radius domain, or a sector
 * from one instant's slot to another's. One outside the domain or the cycle draws nothing.
 *
 * @param clock - The dial.
 * @param box - The sweep's box.
 * @param locale - The locale.
 * @param part - The part's display name, which an x string's error names.
 * @param range - The annulus's values or the sector's instants.
 * @returns What the area draws.
 * @throws {ChartCompositionError} `x-type-mismatch` for an x string.
 */
export function clockReferenceArea(
  clock: ClockDrawing,
  box: SweepBox,
  locale: SupportedLocale,
  part: string,
  range: ClockAreaRange
): ClockReference {
  if ("y1" in range) {
    // The range prints and speaks low to high, as the cartesian ReferenceArea's does.
    const [lowValue, highValue] = range.y1 <= range.y2 ? [range.y1, range.y2] : [range.y2, range.y1];
    // The band clips to the radius domain, from the hole to the rim, and a band outside it draws
    // nothing. It clips the values, since the area-true scale clamps a value below the domain
    // to a dial with no hole's center.
    const [min, max] = clock.domain;
    const from = Math.max(min, lowValue);
    const to = Math.min(max, highValue);
    const drawn = to > from;
    const high = clock.radius(to);
    return {
      d: drawn ? sectorPath(0, 360, clock.radius(from), high) : "",
      value: rangeText(locale, lowValue, highValue, range.format ?? clock.format),
      drawn,
      place: labelPlace(box, 0, high),
    };
  }
  const first = slotOfX(clock, part, range.x1);
  const last = slotOfX(clock, part, range.x2);
  const ok = first !== -1 && last !== -1;
  const start = ok ? slotAngles(Math.min(first, last), clock.count).start : 0;
  const end = ok ? slotAngles(Math.max(first, last), clock.count).end : 0;
  // On a dial of slots shorter than a day, or with a format, `{value}` prints the first slot's
  // start and the last slot's end, in Root's locale and zone. A coarser slot starts at midnight,
  // so by default it prints the two slots' labels, or one slot's label once, as the cartesian
  // ReferenceArea does.
  const domain = clock.text.model.domain;
  const timeZone = domain.kind === "time" ? domain.timeZone : "UTC";
  const interval = domain.kind === "time" ? domain.interval : "hour";
  const from = clock.starts[Math.min(first, last)];
  const until = domain.kind === "time" ? domain.ends[Math.max(first, last)] : undefined;
  const instants = range.format !== undefined || isClockInterval(interval);
  // A sector outside the cycle draws nothing, its label included, and has no range to print, as a
  // cartesian x range outside the axis has none.
  const drawn = ok && from !== undefined && until !== undefined;
  const value: FormattedText =
    !ok || from === undefined || until === undefined
      ? { text: "", spoken: "" }
      : instants
        ? joinRange(locale, ...slotRunEnds(locale, timeZone, from, until, interval, range.format ?? "time"))
        : slotRangeLabel(clock.text, Math.min(first, last), Math.max(first, last));
  return {
    d: ok ? sectorPath(start, end, clock.inner, 1) : "",
    value,
    drawn,
    place: labelPlace(box, (start + end) / 2, 1.02),
  };
}
