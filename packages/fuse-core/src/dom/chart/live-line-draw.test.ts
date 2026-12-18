import { expect, it } from "vitest";

import { createLiveClock } from "../../components/chart/layout/live-clock";
import type { LiveText } from "../../components/chart/live-line-chart-text";
import { createLiveTimeAxis, liveTimeLabelWidths } from "./live-line-draw";

const text: LiveText = {
  locale: "en-US",
  timeZone: "Europe/Oslo",
  timeFormat: "time-seconds",
  valueFormat: {},
  label: undefined,
};

// Record the labels the axis appends on its first draw. The clock starts at the last reading.
function pausedLabels(duration: number, end: number, width: number, format?: Intl.DateTimeFormatOptions) {
  const labels: string[] = [];
  // SAFETY: A first draw only creates spans, sets their slot, text and inline styles and appends them.
  // oxlint-disable-next-line anti-slop/no-chained-type-assertions -- the Node unit project has no DOM, so the axis is a stand-in with only what a first draw calls
  const axis = {
    ownerDocument: {
      createElement: () => ({
        setAttribute: () => undefined,
        style: { getPropertyValue: () => "", setProperty: () => undefined },
      }),
    },
    append: (label: Element) => labels.push(label.textContent),
  } as unknown as Element;
  const frame = createLiveClock(
    { epoch: () => end, now: () => 0, requestFrame: () => 0, cancelFrame: () => undefined },
    { points: [{ time: end, value: 10 }], tip: 10, duration }
  ).get();
  createLiveTimeAxis(axis)(
    frame,
    { width, height: 200, window: frame.window, domain: frame.domain },
    { mode: "paused", text, format, widths: liveTimeLabelWidths(text, format), scale: 1 }
  );
  return labels;
}

it("keeps a half-minute label when the minute tick falls too close to the edge", () => {
  // The minute starts 11.25 px into the plot. At 30 seconds the label has 56.25 px to its right.
  expect(pausedLabels(60_000, Date.UTC(2026, 9, 16, 12, 0, 55), 135)).toEqual(["2:00:30\u00a0PM"]);
});

it("tries whole seconds when only the middle second has room for its label", () => {
  // From 14:00:01 to 14:00:05, the even seconds are only 25 px from an edge.
  expect(pausedLabels(4_000, Date.UTC(2026, 9, 16, 12, 0, 5), 100)).toEqual(["2:00:03\u00a0PM"]);
});

it("formats a few labels per step when no label fits a day's window", () => {
  // A time format prints its options spread with the zone, which reads each option once a label.
  let labels = 0;
  const format: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    get minute() {
      labels += 1;
      return "2-digit" as const;
    },
  };
  // No label fits a 10 px plot. Each of the 18 round steps tries the tick on either side of the
  // window's middle, 36 labels, and two more estimate the label widths.
  expect(pausedLabels(86_400_000, Date.UTC(2026, 9, 16, 12), 10, format)).toEqual([]);
  expect(labels).toBeLessThanOrEqual(40);
});
