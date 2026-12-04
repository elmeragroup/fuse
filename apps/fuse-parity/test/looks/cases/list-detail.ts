import { expect } from "vitest";
import { commands, page } from "vitest/browser";

import { LIST_DETAIL_OVERLAY, LIST_DETAIL_SPLIT, mountListDetail } from "../../fixtures/effect/list-detail";
import { renderListDetailOracle } from "../../fixtures/react/list-detail";
import { columnsCase, pageCase, settled } from "../looks-case";
import type { LooksModule } from "../looks-case";

/**
 * The ListDetail beside its pane, and with its detail open in the Sheet below the breakpoint. Zero
 * differing pixels proves the renderers match, not that either is styled, so the split case first
 * holds both panes to the recipe's 22rem column with its start border, and the overlay case holds
 * the Sheet's panel to the right edge.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    columnsCase({
      name: "list-detail-split",
      draw: (react, effect, theme) => {
        const oracle = renderListDetailOracle(LIST_DETAIL_SPLIT, theme);
        react.append(oracle.host);
        const adapter = mountListDetail(LIST_DETAIL_SPLIT, effect);
        return async () => {
          oracle.unmount();
          await adapter.stop();
        };
      },
      ready: 'aside[data-slot="list-detail-detail"]',
      check: (sheet) => {
        const panes = document.querySelectorAll('aside[data-slot="list-detail-detail"]');
        expect(panes, `${sheet}: one pane per side`).toHaveLength(2);
        for (const pane of panes) {
          const style = getComputedStyle(pane);
          expect([style.width, style.borderInlineStartWidth], `${sheet}: the pane's column`).toEqual([
            "352px",
            "1px",
          ]);
        }
      },
    }),
    pageCase({
      name: "list-detail-overlay",
      oracle: (theme) => renderListDetailOracle(LIST_DETAIL_OVERLAY, theme),
      effect: () => mountListDetail(LIST_DETAIL_OVERLAY),
      shoot: async (name, side) => {
        await expect.element(page.getByRole("dialog", { name: "Henrik Aasen" })).toBeInTheDocument();
        await settled();
        const panel = page.getByRole("dialog").element();
        expect(panel.getBoundingClientRect().right, `${name} ${side}`).toBe(
          document.documentElement.clientWidth
        );
        return [
          ["", await commands.shoot('[role="dialog"]', `looks/shots/${name}-${side}.png`)],
          ["-frame", await commands.shoot("html", `looks/shots/${name}-frame-${side}.png`)],
        ];
      },
    }),
  ],
};
