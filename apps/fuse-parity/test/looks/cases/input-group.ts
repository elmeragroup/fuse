import { expect } from "vitest";

import { INPUT_GROUP_DEFAULTS, mountInputGroup } from "../../fixtures/effect/input-group";
import type { InputGroupFixtureOptions } from "../../fixtures/effect/input-group";
import { renderInputGroupOracle } from "../../fixtures/react/input-group";
import { columnsCase } from "../looks-case";
import type { LooksModule } from "../looks-case";

const STATES: ReadonlyArray<readonly [string, InputGroupFixtureOptions]> = [
  ["default", INPUT_GROUP_DEFAULTS],
  ["sm", { ...INPUT_GROUP_DEFAULTS, size: "sm" }],
  ["disabled", { ...INPUT_GROUP_DEFAULTS, disabled: true }],
  ["textarea", { ...INPUT_GROUP_DEFAULTS, textarea: true }],
];

/**
 * The InputGroup around an input with a text addon and an icon button, at both sizes and disabled,
 * and around a textarea with a block-end addon. Zero differing pixels proves the renderers match,
 * not that either is styled, so each case first holds both sides' field boxes to the group's
 * border, and the icon button to a square of at least 24px inside the box: a sheet that misses the
 * addon axis draws Button's own size there.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: STATES.map(([state, options]) =>
    columnsCase({
      name: `input-group-${state}`,
      draw: (react, effect, theme) => {
        const oracle = renderInputGroupOracle(options, theme);
        react.append(oracle.host);
        const adapter = mountInputGroup(options, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: '[data-slot="input-group-control"]',
      check: (sheet) => {
        const roots = document.querySelectorAll('[data-slot="input-group"]');
        expect(roots.length, `${sheet}: one group per side`).toBe(2);
        for (const root of roots) {
          expect(getComputedStyle(root).borderTopWidth, `${sheet}: the field box's border`).toBe("1px");
          const button = root.querySelector("button");
          if (button === null) continue;
          const box = button.getBoundingClientRect();
          expect(box.width, `${sheet}: the icon button's square`).toBe(box.height);
          expect(box.height, `${sheet}: the icon button's target`).toBeGreaterThanOrEqual(24);
          expect(box.height, `${sheet}: the icon button inside the box`).toBeLessThan(
            root.getBoundingClientRect().height
          );
        }
      },
    })
  ),
};
