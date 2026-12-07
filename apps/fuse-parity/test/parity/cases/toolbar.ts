import { expect, vi } from "vitest";

import { mountComposedToolbar, mountToolbar, TOOLBAR_DEFAULTS } from "../../fixtures/effect/toolbar";
import type { ToolbarFixtureOptions } from "../../fixtures/effect/toolbar";
import { renderComposedToolbarOracle, renderToolbarOracle } from "../../fixtures/react/toolbar";
import { differenceCase, forParts, upTo } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_TRIGGER, KIT_TRIGGER } from "../shared-causes";
import { BUTTON_GATED_DATA } from "./button";
import { TOGGLE_GROUP_GATED_DATA } from "./toggle-group";

/** Base UI's `aria-disabled="false"` on an enabled toolbar item. */
const ENABLED_BUTTON =
  'Base UI writes aria-disabled="false" on an enabled toolbar button; the kit\'s button writes aria-disabled only while disabled and focusable';

const SLOTS = new Set([
  "toolbar",
  "toolbar-group",
  "toolbar-button",
  "toolbar-separator",
  "toolbar-link",
  "button",
]);

/** The slots of the composed toolbar: the toolbar's, and those of the parts drawn on its items. */
const COMPOSED_SLOTS = new Set([
  ...SLOTS,
  "toggle-group",
  "toggle-group-item",
  "popover-trigger",
  "tooltip-trigger",
]);

const STATES: ReadonlyArray<readonly [string, ToolbarFixtureOptions]> = [
  ["horizontal", TOOLBAR_DEFAULTS],
  ["vertical disabled", { orientation: "vertical", disabled: true }],
];

/** The Toolbar in each of its states. */
export const parity: ParityModule = {
  order: 1000,
  cases: [
    ...STATES.map(([state, options]) =>
      differenceCase(`Toolbar ${state}`, `toolbar/${state}`, async (compare) => {
        const { host: oracle } = renderToolbarOracle(options);
        const { host: effect } = mountToolbar(options);
        await vi.waitFor(() => {
          expect(effect.querySelector('[data-slot="toolbar-button"]')).not.toBeNull();
        });
        return compare.differences(compare.describe([oracle], SLOTS), compare.describe([effect], SLOTS));
      })
    ),
    differenceCase("Toolbar composed", "toolbar/composed", async (compare) => {
      const { host: oracle } = renderComposedToolbarOracle();
      const { host: effect } = mountComposedToolbar();
      await vi.waitFor(() => {
        expect(effect.querySelector('[data-slot="tooltip-trigger"]')).not.toBeNull();
      });
      return compare.differences(
        compare.describe([oracle], COMPOSED_SLOTS),
        compare.describe([effect], COMPOSED_SLOTS)
      );
    }),
  ],
  expected: {
    ...forParts(
      "toolbar/horizontal toolbar-button",
      upTo(3),
      'aria-disabled="false" only in React',
      ENABLED_BUTTON
    ),
    ...forParts(
      "toolbar/composed toggle-group-item",
      upTo(2),
      'aria-disabled="false" only in React',
      ENABLED_BUTTON
    ),
    'toolbar/composed toolbar-button: aria-disabled="false" only in React': ENABLED_BUTTON,
    'toolbar/composed tooltip-trigger: aria-disabled="false" only in React': ENABLED_BUTTON,
    ...forParts(
      "toolbar/composed toggle-group-item",
      upTo(2),
      'data-orientation="horizontal" only in Effect',
      "a ToggleGroup item is drawn on the kit's toolbar button, which writes the toolbar's orientation on each item; Base UI's ToggleGroup joins the toolbar without a Toolbar.Button. No class selects the item's own data-orientation"
    ),
    'toolbar/composed tooltip-trigger: aria-describedby="→tooltip-content" only in Effect':
      "the kit keeps a closed tooltip's content in the page, so its trigger stays described; Base UI mounts the content only while the tooltip is open",
  },
  recorded: {
    ...forParts(
      "toolbar/composed toggle-group-item",
      upTo(2),
      'data-focusable="" only in Effect',
      "the kit's toolbar marks a button that stays focusable when disabled"
    ),
    "toolbar/composed toolbar > div: 0 in React, 3 in Effect":
      "the kit keeps a closed tooltip's positioner, popup and arrow in the page; Base UI mounts them only while the tooltip is open",
    "toolbar/composed toolbar > span: 0 in React, 1 in Effect":
      "the fixture's span around the tooltip's trigger and content",
    'toolbar/composed toolbar-button: data-base-ui-click-trigger="" only in React': BASE_UI_TRIGGER,
    'toolbar/composed toolbar-button: data-dialog-trigger="→?" only in Effect': KIT_TRIGGER,
    'toolbar/composed tooltip-trigger: data-base-ui-tooltip-trigger="" only in React': BASE_UI_TRIGGER,
    'toolbar/composed tooltip-trigger: data-tooltip-trigger="→?" only in Effect': KIT_TRIGGER,
  },
  idReferences: ["data-dialog-trigger", "data-tooltip-trigger"],
  gatedData: [...TOGGLE_GROUP_GATED_DATA, ...BUTTON_GATED_DATA],
};
