import { expect, vi } from "vitest";

import { CHECKBOX_DEFAULTS, mountCheckbox } from "../../fixtures/effect/checkbox";
import { mountSwitch, SWITCH_DEFAULTS } from "../../fixtures/effect/form-controls";
import { LONG_FIELD_TEXT } from "../../fixtures/field-content-text";
import { renderCheckboxOracle } from "../../fixtures/react/checkbox";
import { renderSwitchOracle } from "../../fixtures/react/form-controls";
import { checkCase } from "../parity-module";
import type { ParityModule } from "../parity-module";

/** A field narrow enough that the label's two long words take a line each. */
const WIDTH = "280px";

/** Where a field's label, description and control sit, read from the page. */
type Geometry = {
  /** The label's line height. */
  readonly line: number;
  /** The label's height. */
  readonly labelHeight: number;
  /** The control's vertical center, from the label's top. */
  readonly controlCenter: number;
  /** The space between the label's bottom and the description's top. */
  readonly descriptionGap: number;
};

/** Measures the field drawn in `host`, which must hold one label, description and `control`. */
const geometry = (host: HTMLElement, control: string): Geometry => {
  host.style.width = WIDTH;
  const part = (slot: string): Element => {
    const element = host.querySelector(`[data-slot="${slot}"]`);
    if (element === null) throw new Error(`Expected ${slot}`);
    return element;
  };
  const labelElement = part("field-label");
  const label = labelElement.getBoundingClientRect();
  const description = part("field-description").getBoundingClientRect();
  const box = part(control).getBoundingClientRect();
  return {
    line: Number.parseFloat(getComputedStyle(labelElement).lineHeight),
    labelHeight: label.height,
    controlCenter: box.top + box.height / 2 - label.top,
    descriptionGap: description.top - label.bottom,
  };
};

/** Holds one side's field to the layout `Field.Content` promises. */
const expectContentLayout = (side: string, measured: Geometry): void => {
  // The label wraps, so its first line is not its middle and the center check below can fail.
  expect(measured.labelHeight, `${side}: the label wraps`).toBeGreaterThanOrEqual(2 * measured.line);
  expect(measured.controlCenter, `${side}: the control sits on the label's first line`).toBeGreaterThan(0);
  expect(measured.controlCenter, `${side}: the control sits on the label's first line`).toBeLessThan(
    measured.line
  );
  expect(measured.descriptionGap, `${side}: the description sits 4px below the label`).toBeCloseTo(4, 1);
};

/**
 * Draws `control`'s field with `options` in React Fuse and in Effect, and holds both to the layout
 * `Field.Content` promises, with Effect's control where React's is.
 */
const contentCase = <O>(
  control: "switch" | "checkbox",
  options: O,
  renderOracle: (options: O) => { readonly host: HTMLElement },
  mount: (options: O) => { readonly host: HTMLElement }
) =>
  checkCase(
    `FieldContent sets a ${control} on its wrapped label's first line, as Field.Content does`,
    async () => {
      const { host: oracle } = renderOracle(options);
      const { host: effect } = mount(options);
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="field-content"]')).not.toBeNull();
      });
      const react = geometry(oracle, control);
      const adapter = geometry(effect, control);
      expectContentLayout("React", react);
      expectContentLayout("Effect", adapter);
      expect(adapter.controlCenter).toBeCloseTo(react.controlCenter, 1);
    }
  );

/**
 * Unit under test: Effect's `FieldContent` in a horizontal field. Oracles: the layout React Fuse's
 * `Field.Content` documents, a control on the first line of a label that wraps and a description
 * 4px below the label, and React Fuse's measured layout for the same field.
 */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    contentCase("switch", { ...SWITCH_DEFAULTS, ...LONG_FIELD_TEXT }, renderSwitchOracle, mountSwitch),
    contentCase(
      "checkbox",
      { ...CHECKBOX_DEFAULTS, ...LONG_FIELD_TEXT },
      renderCheckboxOracle,
      mountCheckbox
    ),
  ],
  expected: {},
  recorded: {},
  idReferences: [],
  gatedData: [],
};
