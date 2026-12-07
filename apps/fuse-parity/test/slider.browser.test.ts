import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../src/standalone.css";
import { stampDocumentPerTest } from "./document-stamp";
import { mountSlider, SLIDER_DEFAULTS } from "./fixtures/effect/slider";
import type { SliderFixtureOptions } from "./fixtures/effect/slider";
import { renderSliderOracle } from "./fixtures/react/slider";

// Oracle: React Fuse's vertical Slider, drawn beside Fuse's for Effect UI under the same sheet and
// theme. React Fuse's own suite covers only the horizontal axis, so the vertical keys and placement
// are held to its live rendering here. The horizontal behavior is in packages/fuse-effect's suite.

stampDocumentPerTest();

const VERTICAL: SliderFixtureOptions = { ...SLIDER_DEFAULTS, orientation: "vertical" };

const RENDERERS = [
  ["React Fuse", (options: SliderFixtureOptions) => renderSliderOracle(options).host],
  ["Effect UI", (options: SliderFixtureOptions) => mountSlider(options).host],
] as const;

function slidersIn(host: Element): Array<HTMLInputElement> {
  return page
    .getByRole("slider")
    .elements()
    .filter(
      (slider): slider is HTMLInputElement => slider instanceof HTMLInputElement && host.contains(slider)
    );
}

/**
 * Where the thumb holding `input` sits along its control, in percent from the control's bottom.
 *
 * @param input - The thumb's range input.
 * @returns The thumb center's share of the control's height.
 */
function heightShare(input: HTMLInputElement): number {
  const thumb = input.closest('[data-slot="slider-thumb"]');
  const control = input.closest('[data-slot="slider-control"]');
  if (thumb === null || control === null) throw new Error("Expected the input in a thumb in a control");
  const box = control.getBoundingClientRect();
  const rect = thumb.getBoundingClientRect();
  return ((box.bottom - (rect.top + rect.height / 2)) / box.height) * 100;
}

async function drawn(draw: (options: SliderFixtureOptions) => Element, options: SliderFixtureOptions) {
  const host = draw(options);
  await vi.waitFor(() => {
    expect(slidersIn(host)).toHaveLength([options.value].flat().length);
  });
  return slidersIn(host);
}

describe("vertical Slider for Effect UI, against React Fuse", () => {
  it.each(RENDERERS)(
    "%s: steps the thumb up on ArrowUp and ArrowRight and down on ArrowDown and ArrowLeft, by largeStep on PageUp and Shift, to the bounds on Home and End, and places it that share up the control",
    async (_, draw) => {
      const [input] = await drawn(draw, VERTICAL);
      if (input === undefined) throw new Error("Expected the thumb's input");
      expect(input.getAttribute("aria-orientation")).toBe("vertical");
      input.focus();
      const steps = [
        ["{ArrowUp}", 41],
        ["{ArrowRight}", 42],
        ["{ArrowDown}", 41],
        ["{ArrowLeft}", 40],
        ["{PageUp}", 50],
        ["{Shift>}{ArrowDown}{/Shift}", 40],
        ["{End}", 100],
        ["{Home}", 0],
      ] as const;
      for (const [keys, value] of steps) {
        await userEvent.keyboard(keys);
        await vi.waitFor(() => {
          expect(input.getAttribute("aria-valuenow"), keys).toBe(String(value));
        });
        await vi.waitFor(() => {
          expect(
            Math.abs(heightShare(input) - value),
            `${keys}: the thumb ${String(value)}% up`
          ).toBeLessThan(0.5);
        });
      }
    }
  );

  it.each(RENDERERS)(
    "%s: places a range's thumbs their values up the control, the lower one at the bottom of the range, and steps the upper one on ArrowUp",
    async (_, draw) => {
      const inputs = await drawn(draw, { ...VERTICAL, label: "Price", value: [20, 80] });
      expect(inputs.map((input) => input.getAttribute("aria-label"))).toEqual([
        "Price, minimum",
        "Price, maximum",
      ]);
      const [low, high] = inputs;
      if (low === undefined || high === undefined) throw new Error("Expected two thumbs");
      expect(Math.abs(heightShare(low) - 20)).toBeLessThan(0.5);
      expect(Math.abs(heightShare(high) - 80)).toBeLessThan(0.5);
      high.focus();
      await userEvent.keyboard("{ArrowUp}");
      await vi.waitFor(() => {
        expect(high.getAttribute("aria-valuenow")).toBe("81");
        expect(Math.abs(heightShare(high) - 81)).toBeLessThan(0.5);
      });
      expect(low.getAttribute("aria-valuenow")).toBe("20");
    }
  );
});
