"use client";

/**
 * A number that rolls its digits. Each digit of the formatted text is a reel of 0 to 9,
 * which the stylesheet slides to the digit on the ticker spring, in tabular figures, and every
 * other character, a group or decimal separator, a sign or a unit, stays where it is. Text of
 * another shape, such as one more digit or another unit, swaps at once instead of rolling, because
 * its reels would not line up. A key step, and a hover step that lands less than 150 ms after the
 * last hover step, swap the digits at once, so a fast scrub never spins reels through digits that mean
 * nothing, while the entrance's count-up, a data update and a deliberate hover roll. The swap
 * applies only to the text the step changes, so a step to an item that prints the same number
 * leaves a running roll or count-up alone, and a data update after a key step rolls. The server
 * writes every reel at rest. Under reduced motion the reels move at once, so the text swaps.
 */
import { useInsertionEffect, useLayoutEffect, useRef } from "react";
import type { ReactElement } from "react";

import type { ActiveSource } from "@elmeragroup/fuse-core/components/chart/chart-store";
import { CHART_SPRINGS } from "@elmeragroup/fuse-core/components/chart/layout/motion";
import { springEasing } from "@elmeragroup/fuse-core/components/chart/layout/spring";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/** The ticker spring the reels slide on, sampled once. */
const TICKER = springEasing(CHART_SPRINGS.ticker);

/** How soon after the last hover step, in milliseconds, a step swaps the digits instead of rolling. */
const FAST_STEP_MS = 150;

/** The text's shape: every digit a slot, every other character itself, which decides whether it rolls. */
function digitMask(text: string): string {
  return text.replace(/[0-9]/gu, "#");
}

/**
 * Formatted text whose digits roll to each new value of the same shape.
 *
 * @param props - The text, the active item it shows, null for none, whose change is a step, the
 *   store's count of key moves, whose change with the step makes it a key step, and the step's
 *   source, where `"pointer"` makes it a hover step.
 * @returns The rolling text.
 */
export function ChartDigitRoll({
  text,
  step = null,
  keySteps = 0,
  source = null,
}: {
  readonly text: string;
  readonly step?: number | null;
  readonly keySteps?: number;
  readonly source?: ActiveSource | null;
}): ReactElement {
  const { duration, easing } = TICKER;
  const digits = useRef<HTMLSpanElement>(null);
  const last = useRef<{
    readonly step: number | null;
    readonly text: string;
    readonly keySteps: number;
    readonly at: number;
  }>({ step, text, keySteps, at: Number.NEGATIVE_INFINITY });
  // The mark goes on in the commit that writes the step's digits, before any layout effect can read
  // styles, so the first style pass over the new digits sees it. That pass starts no roll and
  // cancels a running one. Only text the step changes swaps, so a running roll or count-up of the
  // same number goes on.
  const swapping = useRef(false);
  useInsertionEffect(() => {
    const before = last.current;
    const stepped = before.step !== step;
    const now = performance.now();
    // Only hover steps make a fast scrub, so a focus or a refresh soon after a key step rolls.
    const hovered = stepped && source === "pointer";
    last.current = { step, text, keySteps, at: hovered ? now : before.at };
    swapping.current =
      stepped &&
      before.text !== text &&
      (before.keySteps !== keySteps || (hovered && now - before.at < FAST_STEP_MS));
    if (swapping.current && digits.current !== null) writeAttribute(digits.current, "data-snap", "");
  }, [step, text, keySteps, source]);
  // The mark comes off once a style pass has seen it, so the next change rolls.
  useLayoutEffect(() => {
    const node = digits.current;
    if (!swapping.current || node === null) return;
    swapping.current = false;
    const reel = node.querySelector('[data-part="reel"]');
    if (reel !== null) void getComputedStyle(reel).translate;
    writeAttribute(node, "data-snap", null);
  }, [step, text, keySteps]);
  return (
    <span
      ref={digits}
      key={digitMask(text)}
      data-part="digits"
      style={{ "--_spring-duration": `${String(duration)}ms`, "--_spring-easing": easing }}>
      {text.split("").map((character, index) => {
        const digit = /^[0-9]$/u.test(character) ? Number(character) : -1;
        if (digit === -1) return <span key={index}>{character}</span>;
        return (
          <span key={index} data-part="digit">
            <span data-part="reel" data-reel="" style={{ "--_digit": digit }}>
              {DIGITS.map((shown) => (
                <span key={shown}>{shown}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

Object.assign(ChartDigitRoll, { displayName: "Chart.DigitRoll" });
