import { expect, vi } from "vitest";

import { mountSlider, SLIDER_DEFAULTS } from "../../fixtures/effect/slider";
import type { SliderFixtureOptions } from "../../fixtures/effect/slider";
import { renderSliderOracle } from "../../fixtures/react/slider";
import { differenceCase, forCases } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { LABELLED_BY } from "../shared-causes";

const SLOTS = new Set([
  "slider",
  "slider-value",
  "slider-control",
  "slider-track",
  "slider-indicator",
  "slider-thumb",
]);

const STATES: ReadonlyArray<readonly [string, SliderFixtureOptions]> = [
  ["single", { ...SLIDER_DEFAULTS, showValue: true }],
  ["range", { ...SLIDER_DEFAULTS, label: "Price", value: [20, 80], showValue: true }],
  ["disabled", { ...SLIDER_DEFAULTS, disabled: true }],
  ["invalid", { ...SLIDER_DEFAULTS, invalid: true }],
  ["vertical", { ...SLIDER_DEFAULTS, orientation: "vertical", showValue: true }],
  ["vertical-range", { ...SLIDER_DEFAULTS, orientation: "vertical", label: "Price", value: [20, 80] }],
];

const NAMES = STATES.map(([state]) => `slider/${state}`);

/** Base UI's slider root takes the Field's wiring; the kit's Field wires the input it decorates. */
const ROOT_FIELD =
  "Base UI's Field wires its slider root as well as the thumb's input; the kit's Field writes aria-invalid and aria-describedby on the input it decorates, which a screen reader reads on focus";

/** The Slider in a Field, in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    differenceCase(`Slider ${state}`, `slider/${state}`, async (compare) => {
      const { host: oracle } = renderSliderOracle(options);
      const { host: effect } = mountSlider(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="slider-thumb"]')).not.toBeNull();
      });
      return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
    })
  ),
  expected: {
    ...forCases(
      NAMES,
      'slider: aria-labelledby="→field-label" only in React',
      "Base UI's Field names the slider's group by its label; the kit's Field label names the one input with <label for>, and a range names each input itself"
    ),
    'slider/invalid slider: aria-describedby="→field-error" only in React': ROOT_FIELD,
    'slider/invalid slider: aria-invalid="true" only in React': ROOT_FIELD,
  },
  recorded: {
    ...forCases(
      ["slider/single", "slider/disabled", "slider/invalid", "slider/vertical"],
      'slider-thumb > input: aria-labelledby="→field-label" only in React',
      LABELLED_BY
    ),
    'slider/single slider-value: for="→slider-thumb > input" only in React':
      "Base UI points the output's for at the inputs it draws; the inputs and their ids are the consumer's here",
    'slider/vertical slider-value: for="→slider-thumb > input" only in React':
      "Base UI points the output's for at the inputs it draws; the inputs and their ids are the consumer's here",
    'slider/range slider-value: for="→slider-thumb #1 > input →slider-thumb #2 > input" only in React':
      "Base UI points the output's for at the inputs it draws; the inputs and their ids are the consumer's here",
    'slider/disabled slider-thumb > input: data-disabled="" only in Effect':
      "the kit's Field marks the control it decorates disabled; Base UI's thumb input carries the native disabled alone",
    'slider/invalid slider-thumb > input: data-invalid="" only in Effect':
      "the kit's Field marks the control it decorates invalid; Base UI writes it on the slider's parts",
  },
  idReferences: [],
  gatedData: ["data-slider-control", "data-dragging", "data-index"],
};
