import { expect, vi } from "vitest";

import { mountTimeline, TIMELINE_DEFAULTS } from "../../fixtures/effect/timeline";
import type { TimelineFixtureOptions } from "../../fixtures/effect/timeline";
import { renderTimelineOracle } from "../../fixtures/react/timeline";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

const SLOTS = new Set([
  "timeline",
  "timeline-item",
  "timeline-opposite",
  "timeline-indicator",
  "timeline-connector",
  "timeline-lane",
  "timeline-mark",
  "timeline-content",
  "timeline-badges",
  "timeline-badge-line",
  "timeline-badge",
  "timeline-title",
  "timeline-time",
  "timeline-description",
  "svg",
]);

const STATES: ReadonlyArray<readonly [string, TimelineFixtureOptions]> = [
  ["vertical", TIMELINE_DEFAULTS],
  ["horizontal", { layout: "horizontal", indicatorSize: "dot", badges: false }],
  ["badges", { layout: "vertical", indicatorSize: "dot", badges: true }],
  ["alternate-badges", { layout: "alternate", indicatorSize: "md", badges: true }],
];

/** The Timeline in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Timeline ${state}`, `timeline/${state}`, async (compare) => {
      const { host: oracle } = renderTimelineOracle(options);
      const { host: effect } = mountTimeline(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="timeline"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [
    "data-layout",
    "data-spacing",
    "data-indicator-size",
    "data-timeline-part",
    "data-status",
    "data-mark",
    "data-glyph",
    "data-skeleton-part",
  ],
};
