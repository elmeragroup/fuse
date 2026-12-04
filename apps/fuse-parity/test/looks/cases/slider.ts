import { expect } from "vitest";

import { mountSlider, SLIDER_DEFAULTS } from "../../fixtures/effect/slider";
import type { SliderFixtureOptions } from "../../fixtures/effect/slider";
import { renderSliderOracle } from "../../fixtures/react/slider";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const CASES: ReadonlyArray<readonly [string, SliderFixtureOptions]> = [
  ["slider", { ...SLIDER_DEFAULTS, showValue: true }],
  ["slider-range", { ...SLIDER_DEFAULTS, label: "Price", value: [20, 80], showValue: true }],
  ["slider-invalid", { ...SLIDER_DEFAULTS, invalid: true }],
  ["slider-vertical", { ...SLIDER_DEFAULTS, orientation: "vertical", showValue: true }],
  ["slider-vertical-max", { ...SLIDER_DEFAULTS, orientation: "vertical", value: 100 }],
  [
    "slider-vertical-range",
    { ...SLIDER_DEFAULTS, orientation: "vertical", label: "Price", value: [20, 80], showValue: true },
  ],
];

/**
 * The Slider with its value shown, a range, and invalid, then vertical: one thumb, one at the top
 * bound, and a range. Zero differing pixels proves the renderers match, not that either is styled or
 * placed, so each case first holds every thumb to the recipe's 16px and its center to the value's
 * share of the control, from the left or from the bottom: an unplaced thumb sits at the control's
 * start, and a sheet that misses the recipe leaves it with no size. A vertical control must also be
 * taller than its 160px minimum, since its fixture's 280px box less the label row leaves more.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: CASES.map(([name, options]) =>
    columnsCase({
      name,
      draw: (react, effect, theme) => {
        const oracle = renderSliderOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountSlider(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="slider-thumb"]',
      check: (sheet) => {
        const values = [options.value].flat();
        for (const control of document.querySelectorAll('[data-slot="slider-control"]')) {
          const box = control.getBoundingClientRect();
          const thumbs = [...control.querySelectorAll('[data-slot="slider-thumb"]')];
          expect(thumbs, `${sheet}: one thumb per value`).toHaveLength(values.length);
          const vertical = options.orientation === "vertical";
          if (vertical) expect(box.height, `${sheet}: the frame fills its parent`).toBeGreaterThan(160.5);
          thumbs.forEach((thumb, index) => {
            const rect = thumb.getBoundingClientRect();
            expect(Math.abs(rect.width - 16), `${sheet}: the thumb recipe's size`).toBeLessThan(0.05);
            const share = (values[index] ?? 0) / 100;
            const [center, at] = vertical
              ? [rect.top + rect.height / 2, box.bottom - box.height * share]
              : [rect.left + rect.width / 2, box.left + box.width * share];
            expect(Math.abs(center - at), `${sheet}: thumb ${String(index)} at its value`).toBeLessThan(0.5);
          });
        }
      },
    })
  ),
};
