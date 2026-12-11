// The parts that wrap marks: Glow, which glows their drawn layers, and Reveal, which dims them past
// the active slot. Each returns its element, and the consumer adds the marks it wraps as children.
import type { MarkScope } from "./chart-mark-scope";
import { OWNER, PART } from "./chart-parts";
import type { TagBuilder } from "./styled";

/** A Glow's or a Reveal's options. */
export type ChartWrapperOptions<Msg, R> = {
  /** The element that wraps the marks, a `div`. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
};

/** The Glow part, or the Reveal part. */
export type ChartWrapperPart<Msg> = <R = never>(
  options?: ChartWrapperOptions<Msg, R>
) => TagBuilder<Msg, R, "div">;

/**
 * The Glow part of one layout.
 *
 * @param scope - The render's mark scope.
 * @returns The Glow part.
 */
export const glowPart =
  <Msg>(scope: MarkScope<Msg>): ChartWrapperPart<Msg> =>
  (options = {}) =>
    (options.element ?? scope.h.div).attrs({ "data-slot": "chart-glow", "aria-hidden": "true" });

/**
 * The Reveal part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Reveal part.
 */
export const revealPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartWrapperPart<Msg> =>
  (options = {}) => {
    scope.plotLayout("Chart.Reveal", owner);
    return (options.element ?? scope.h.div).attrs({
      "data-slot": "chart-reveal",
      [PART]: "reveal",
      [OWNER]: owner,
      "data-follow": "",
      "aria-hidden": "true",
    });
  };
