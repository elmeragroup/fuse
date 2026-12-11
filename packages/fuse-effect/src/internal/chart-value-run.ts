// A formatted value as every polar center prints it, its number in a part of its own whose digits
// roll, from React Fuse's `ChartValueRun` and `ChartDigitRoll`. Each digit is a reel of 0 to 9 that
// the stylesheet slides to the digit on the ticker spring, and every other character stays where it
// is. Text of another shape swaps at once, since the reels are keyed by the shape. The server writes
// every reel at rest, and under reduced motion the reels move at once.
import type * as Html from "effect/ui/html/Html";

import type { ValueRun } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { CHART_SPRINGS } from "@elmeragroup/fuse-core/components/chart/layout/motion";
import { springEasing } from "@elmeragroup/fuse-core/components/chart/layout/spring";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/** The ticker spring the reels slide on, sampled once. */
const TICKER = springEasing(CHART_SPRINGS.ticker);

/** The reels' spring, as the digits part writes it. */
const REEL_STYLE = `--_spring-duration:${String(TICKER.duration)}ms;--_spring-easing:${TICKER.easing}`;

/** The text's shape: every digit a slot, every other character itself, which decides whether it rolls. */
const digitMask = (text: string) => text.replace(/[0-9]/gu, "#");

/**
 * Formatted text whose digits roll to each new value of the same shape.
 *
 * @param h - The view helper.
 * @param text - The number's text.
 * @param snaps - The count of steps that swap the digits at once, such as the polar core's. A new
 *   count draws the digits fresh, so they land without rolling.
 * @returns The digits part.
 */
export const digitRoll = <Msg>(h: Html.H<Msg>, text: string, snaps = 0) =>
  h.span
    .key(`${digitMask(text)}\u0000${String(snaps)}`)
    .attrs({ "data-part": "digits", style: REEL_STYLE })
    .children(
      ...text.split("").map((character, index) =>
        /^[0-9]$/u.test(character)
          ? h.span
              .key(String(index))
              .attr("data-part", "digit")
              .children(
                h.span
                  .attrs({ "data-part": "reel", "data-reel": "", style: `--_digit:${character}` })
                  .children(...DIGITS.map((shown) => h.span.key(shown).children(shown)))
              )
          : h.span.key(String(index)).children(character)
      )
    );

/** A unit's text as a center prints it, and whether a space parts it from the number. */
type UnitText = { readonly text: string; readonly apart: boolean };

/**
 * A unit's text, breakable at its first space only, and whether the formatter set it apart from the
 * number. The run's spaces are canonical, every one U+00A0. The first space parts the unit from what
 * qualifies it, such as `øre/kWh` from `inkl. mva`, so a narrow center wraps there.
 */
const unitOf = (text: string, apart: RegExp): UnitText => {
  const kept = text.replace(/^ +| +$/gu, "");
  return { text: kept.replace(" ", " "), apart: apart.test(text) };
};

/**
 * A value's number and the unit text around it, in the order the formatter wrote them.
 *
 * @param h - The view helper.
 * @param run - The value's run.
 * @param digits - `"roll"` draws the number as digit reels, and `"plain"` as its text, as the
 *   Clock center does.
 * @param snaps - The count of steps that swap rolling digits at once, as `digitRoll` takes it.
 * @returns The number part, with a unit part before or after it where the run has one.
 */
export const valueRun = <Msg>(
  h: Html.H<Msg>,
  run: ValueRun,
  digits: "roll" | "plain" = "roll",
  snaps = 0
) => {
  const before = unitOf(run.before, / $/u);
  const after = unitOf(run.after, /^ /u);
  return [
    before.text === "" ? null : h.span.attr("data-part", "unit").children(before.text),
    before.text !== "" && before.apart ? " " : null,
    h.span
      .attr("data-part", "number")
      .children(digits === "roll" ? digitRoll(h, run.number, snaps) : run.number),
    after.text !== "" && after.apart ? " " : null,
    after.text === "" ? null : h.span.attr("data-part", "unit").children(after.text),
  ];
};
