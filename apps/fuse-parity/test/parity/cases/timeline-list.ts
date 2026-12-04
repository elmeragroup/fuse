import { expect, vi } from "vitest";

import { mountTimelineList, TIMELINE_LIST_DEFAULTS } from "../../fixtures/effect/timeline-list";
import type { TimelineListFixtureOptions } from "../../fixtures/effect/timeline-list";
import { renderTimelineListOracle } from "../../fixtures/react/timeline-list";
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
  "timeline-title",
  "timeline-time",
  "timeline-description",
  "svg",
]);

const STATES: ReadonlyArray<readonly [string, TimelineListFixtureOptions]> = [
  ["vertical", TIMELINE_LIST_DEFAULTS],
  ["horizontal", { layout: "horizontal", indicatorSize: "dot" }],
];

/** The TimelineList in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`TimelineList ${state}`, `timeline-list/${state}`, async (compare) => {
      const { host: oracle } = renderTimelineListOracle(options);
      const { host: effect } = mountTimelineList(options);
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
  ],
};
