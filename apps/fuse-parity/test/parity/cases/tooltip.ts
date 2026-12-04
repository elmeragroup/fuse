import { expect, vi } from "vitest";
import { page } from "vitest/browser";

import { mountTooltip } from "../../fixtures/effect/anchored-popups";
import { renderTooltipOracle } from "../../fixtures/react/anchored-popups";
import { differenceCase } from "../parity-module";
import type { ParityModule } from "../parity-module";
import { BASE_UI_FOCUSABLE, BASE_UI_TRIGGER } from "../shared-causes";

/** The parts of the tooltip. Its positioner and arrow carry no slot on either side. */
const SLOTS = new Set(["tooltip-trigger", "tooltip-content"]);

/** The tooltip, open from the start. */
export const parity: ParityModule = {
  order: 130,
  cases: [
    differenceCase("Tooltip, open", "tooltip/open", async (compare) => {
      const oracle = renderTooltipOracle();
      await expect.element(page.getByRole("tooltip", { name: "Add to library" })).toBeInTheDocument();
      const react = compare.describe([oracle.host], SLOTS);
      oracle.unmount();

      const effect = mountTooltip();
      await vi.waitFor(() => {
        expect(page.getByRole("tooltip", { name: "Add to library" }).element().checkVisibility()).toBe(true);
      });
      return compare.differences(react, compare.describe([effect.host], SLOTS));
    }),
  ],
  expected: {},
  // The tooltip's role, its description and its side match. Only the two libraries' own markers differ.
  recorded: {
    'tooltip/open tooltip-trigger: data-base-ui-tooltip-trigger="" only in React': BASE_UI_TRIGGER,
    'tooltip/open tooltip-trigger: data-tooltip-trigger="→?" only in Effect':
      "the kit's marker that pairs a trigger with its tooltip, a generated key that no element carries as its id",
    'tooltip/open tooltip-content: data-base-ui-focusable="" only in React': BASE_UI_FOCUSABLE,
  },
  idReferences: [
    // The kit's marker that pairs a tooltip's trigger with its tooltip: a generated key that no element
    // carries as its id, which would otherwise print the mount's key.
    "data-tooltip-trigger",
  ],
  gatedData: [],
};
