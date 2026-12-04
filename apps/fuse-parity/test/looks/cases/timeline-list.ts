import { expect } from "vitest";

import { mountTimelineList, TIMELINE_LIST_DEFAULTS } from "../../fixtures/effect/timeline-list";
import type { TimelineListFixtureOptions } from "../../fixtures/effect/timeline-list";
import { renderTimelineListOracle } from "../../fixtures/react/timeline-list";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, TimelineListFixtureOptions]> = [
  ["vertical", TIMELINE_LIST_DEFAULTS],
  ["horizontal", { layout: "horizontal", indicatorSize: "dot" }],
];

/**
 * The TimelineList vertical with medium marks and horizontal with dots, an item in each status. Zero differing pixels proves the renderers match, not that either is styled, so each case
 * first holds both sides to the recipe: every item lays its parts out in a flex box, which a sheet that misses the recipe leaves as a list item.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `timeline-list-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderTimelineListOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountTimelineList(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="timeline-lane"]',
      check: (sheet) => {
        for (const item of document.querySelectorAll('[data-slot="timeline-item"]'))
          expect(getComputedStyle(item).display, `${sheet}: the item recipe`).not.toBe("list-item");
      },
    })
  ),
};
