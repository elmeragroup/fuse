import { expect } from "vitest";

import { mountTimeline, TIMELINE_DEFAULTS } from "../../fixtures/effect/timeline";
import type { TimelineFixtureOptions } from "../../fixtures/effect/timeline";
import { renderTimelineOracle } from "../../fixtures/react/timeline";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, TimelineFixtureOptions]> = [
  ["vertical", TIMELINE_DEFAULTS],
  ["horizontal", { layout: "horizontal", indicatorSize: "dot", badges: false }],
  ["badges", { layout: "vertical", indicatorSize: "dot", badges: true }],
  ["alternate-badges", { layout: "alternate", indicatorSize: "md", badges: true }],
];

/**
 * The Timeline vertical with medium marks, horizontal with dots, and led by badge rows vertical with dots and alternate with medium marks, an item in each status. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both sides to the recipe: every item lays its parts out in a flex box, which a sheet that misses the recipe leaves as a list item, and
 * every badge sits in an inline-flex line box, which the row's flex layout computes as `flex` and such a
 * sheet leaves `block`.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `timeline-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderTimelineOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountTimeline(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="timeline-lane"]',
      check: (sheet) => {
        for (const item of document.querySelectorAll('[data-slot="timeline-item"]'))
          expect(getComputedStyle(item).display, `${sheet}: the item recipe`).not.toBe("list-item");
        const lines = document.querySelectorAll('[data-slot="timeline-badge-line"]');
        expect(lines.length > 0, `${sheet}: badge lines drawn`).toBe(options.badges);
        for (const line of lines)
          expect(getComputedStyle(line).display, `${sheet}: the badge line recipe`).toBe("flex");
      },
    })
  ),
};
