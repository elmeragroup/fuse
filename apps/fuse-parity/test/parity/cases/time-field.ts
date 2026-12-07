import { expect, vi } from "vitest";

import { mountTimeField, TIME_FIELD_DEFAULTS } from "../../fixtures/effect/time-field";
import type { TimeFieldFixtureOptions } from "../../fixtures/effect/time-field";
import { renderTimeFieldOracle } from "../../fixtures/react/time-field";
import { checkCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** The box properties the field box's recipe sets, which the two inputs must share. */
const BOX = [
  "height",
  "min-width",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "border-top-width",
  "border-top-color",
  "border-top-left-radius",
  "background-color",
  "color",
  "font-size",
  "line-height",
  "font-variant-numeric",
  "box-shadow",
] as const;

const STATES: ReadonlyArray<readonly [string, TimeFieldFixtureOptions]> = [
  ["default", TIME_FIELD_DEFAULTS],
  ["sm", { ...TIME_FIELD_DEFAULTS, size: "sm" }],
  ["invalid", { ...TIME_FIELD_DEFAULTS, invalid: true }],
  ["disabled", { ...TIME_FIELD_DEFAULTS, disabled: true }],
];

/**
 * React Fuse has no TimeField, so its parts have no counterpart to compare. Its oracle is the
 * field box it draws from: the TimeField's input must compute React Fuse's Input box, at the same
 * size and state, with the same text.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    checkCase(`TimeField ${state} draws React Fuse's Input box`, async () => {
      const { host: oracle } = renderTimeFieldOracle(options);
      const { host: effect } = mountTimeField(options);
      const input = (host: Element) => host.querySelector<HTMLInputElement>("input:not([type=hidden])");
      await vi.waitFor(() => {
        expect(input(effect)).not.toBeNull();
      });
      const react = input(oracle);
      const adapter = input(effect);
      if (react === null || adapter === null) throw new Error("Expected both inputs");
      expect(adapter.value).toBe(react.value);
      const box = (element: Element) => {
        const style = getComputedStyle(element);
        return Object.fromEntries(BOX.map((name) => [name, style.getPropertyValue(name)]));
      };
      expect(box(adapter)).toEqual(box(react));
      expect(adapter.getAttribute("data-size")).toBe(react.getAttribute("data-size"));
    })
  ),
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
