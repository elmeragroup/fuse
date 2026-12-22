/**
 * How a polar mark reaches one commit's numbers, which both renderers ask for each mark's draw.
 * The mark's first draw in the Root's first commit plays the entrance, or snaps without one. A mark
 * that first draws in a data update enters: it grows from its start on the update's clock, as its
 * key is new. A later data update moves it from what it drew, and any other commit lets a running
 * tween finish. An update never replays the entrance. While the entrance still waits for the chart
 * to come into view, every commit places the entrance again under its numbers, so the chart plays
 * it with the latest data. Once the entrance has started it is spent: a mark that draws again from
 * nothing, or that mounts later while the chart shows its first data, snaps to rest. A mark that
 * mounts after a data update counts as born in it until newer data arrives, so one that remounts
 * then grows again.
 */
import { SAME_PLOT } from "./chart-motion";
import type { MarkValues, Placement } from "./chart-motion";
import type { PolarUpdate } from "./chart-polar-model";
import type { EntrancePhase } from "./chart-store";
import { introDelay, introTiming } from "./layout/polar-motion";
import type { IntroPace, PolarIntro } from "./layout/polar-motion";

/** One draw of one polar mark: what it drew last and what this commit asks. */
export type PolarDraw = {
  /** The commit the mark drew last, or null for its first draw. */
  readonly previous: PolarUpdate | null;
  /** This commit. */
  readonly update: PolarUpdate;
  /** The Root's entrance phase. */
  readonly phase: EntrancePhase;
  /** Whether the Root plays an entrance: its intro is on and the reader allows motion. */
  readonly entrance: boolean;
  /** Whether the mark was born in this commit while its Root showed, and draws while it shows. */
  readonly born: boolean;
  /** The family whose entrance paces the mark. */
  readonly family: PolarIntro;
  /** The entrance's pace, read only when the mark plays the entrance. */
  readonly pace: () => IntroPace;
  /** The mark's place in its family's stagger: a slice, a ring or a series. */
  readonly index: number;
  /** Where the mark starts when it enters: zero width at its start angle, or radius 0. */
  readonly from: MarkValues;
  /** The route between two lists of numbers that differ in length, as a clock's slots pair. */
  readonly via?: { readonly from: MarkValues; readonly to: MarkValues } | undefined;
};

/**
 * The placement for one draw of a polar mark.
 *
 * @param draw - The mark's draw.
 * @returns How the loop reaches the draw's numbers.
 */
export function polarPlacement(draw: PolarDraw): Placement {
  const { previous, update, phase, entrance, family, index, from, via } = draw;
  // While the entrance waits, every commit places the entrance again under its numbers, since the
  // held loop would snap a move or a settle to rest.
  const waiting = entrance && phase === "waiting";
  if (previous === null && phase === "started")
    return update.kind === "data" && draw.born ? { kind: "enter", from, delay: 0 } : { kind: "snap" };
  if (previous === null || waiting) {
    if (!entrance) return { kind: "snap" };
    const pace = draw.pace();
    return { kind: "enter", from, delay: introDelay(family, index, pace), ...introTiming(family, pace) };
  }
  // The dial scales with its cell, so a commit with no new data leaves the numbers in place.
  if (previous === update) return { kind: "settle", scale: SAME_PLOT };
  return via === undefined ? { kind: "move" } : { kind: "move", via };
}
