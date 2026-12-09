import type { ChartDatum, ChartX } from "./chart-types";
import type { CartesianModel, SeriesModel } from "./layout/cartesian-model";
import { ownFirsts } from "./layout/coarse-slots";
import { keywordSlots, listedSlots, nowSlotOf } from "./layout/datum";
import { ChartCompositionError } from "./layout/errors";
import { numberOf, stringOf } from "./layout/scalar";
import { slotOf } from "./layout/x-domain";

/**
 * How a datum selector picks a series' slots, the one owner Bar `emphasis` and Marker `at` share.
 * A keyword picks among the series' values in the window, and explicit x values resolve to their
 * Root slots. Both then normalize through the series' own slots, so a coarse series' hour takes one
 * pick, at its first Root slot, however many of its quarters a selector names or ties.
 */

/** What a datum reads from Root: the model and its `now`. */
export type DatumContext = {
  readonly model: CartesianModel;
  readonly now: number | undefined;
};

/**
 * The number a child x prop names on a linear axis. Anything but a number throws `x-type-mismatch`
 * in every build.
 *
 * @param part - The part's display name, which the error names.
 * @param x - The x prop.
 * @returns The number.
 */
export function linearX(part: string, x: ChartX): number {
  const value = numberOf(x);
  if (value === undefined) {
    throw new ChartCompositionError(
      part,
      "x-type-mismatch",
      `received a ${stringOf(x) === undefined ? "Date" : "string"} on a linear axis. Pass the x number.`
    );
  }
  return value;
}

/**
 * The slot a child x prop names. A string on a time axis, a `Date` or number on a category axis,
 * or anything but a number on a linear axis throws `x-type-mismatch` in every build.
 *
 * @param context - Root's model.
 * @param part - The part's display name, which the error names.
 * @param x - The x prop.
 * @returns The slot, or -1 for an x the domain lacks.
 */
export function childSlot(
  context: { readonly model: Pick<CartesianModel, "domain"> },
  part: string,
  x: ChartX
): number {
  const { domain } = context.model;
  if (domain.kind === "linear") return slotOf(domain, linearX(part, x));
  const isString = stringOf(x) !== undefined;
  if ((domain.kind === "time") === isString) {
    throw new ChartCompositionError(
      part,
      "x-type-mismatch",
      domain.kind === "time"
        ? "received an x string on a time axis. Pass a Date or epoch milliseconds, because a date-only string parses as UTC midnight and lands on the wrong day."
        : "received a Date or a number on a category axis. Pass the category string."
    );
  }
  return slotOf(domain, x);
}

/**
 * The value a Bar draws at each slot: the stack total for a stacked key, null where none draws.
 *
 * @param model - Root's model.
 * @param series - The Bar's series.
 * @returns One value per slot.
 */
export function drawnValues(model: CartesianModel, series: SeriesModel): (number | null)[] {
  const keys = model.stacks.find(({ id }) => id === series.stack)?.keys ?? [series.key];
  const members = model.series.filter(({ key }) => keys.includes(key));
  return series.readings.map((reading, slot) => {
    if (reading.kind !== "reading") return null;
    let total = 0;
    for (const member of members) {
      const other = member.readings[slot];
      if (other?.kind === "reading") total += other.value;
    }
    return total;
  });
}

/** Whether a datum names x values rather than a keyword. */
function isListed(datum: ChartDatum): datum is { readonly x: ChartX | readonly ChartX[] } {
  return datum !== "first" && datum !== "last" && datum !== "min" && datum !== "max" && datum !== "now";
}

/**
 * The slots a datum selects for a series, each the first Root slot of the series' own slot, once.
 *
 * @param context - Root's model and `now`.
 * @param part - The selecting part's display name, which an x of the wrong type names.
 * @param series - The series.
 * @param datum - A keyword or explicit x values.
 * @param values - The value a keyword compares at each Root slot, null where none draws.
 * @returns The selected slots, ascending.
 * @throws {ChartCompositionError} `x-type-mismatch` for an x of the axis' other type.
 */
export function datumSlots(
  context: DatumContext,
  part: string,
  series: SeriesModel,
  datum: ChartDatum,
  values: readonly (number | null)[]
): number[] {
  const { model } = context;
  if (model.window === null) return [];
  if (isListed(datum)) {
    const xs: readonly ChartX[] = Array.isArray(datum.x) ? datum.x : [datum.x];
    return ownFirsts(
      series,
      listedSlots(
        xs.map((x) => childSlot(context, part, x)),
        model.window
      )
    );
  }
  const nowSlot = nowSlotOf(model.domain, context.now);
  return ownFirsts(series, keywordSlots(datum, { values, window: model.window, nowSlot }));
}
