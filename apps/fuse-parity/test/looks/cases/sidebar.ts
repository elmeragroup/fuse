import { expect, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

import { mountSidebar, SIDEBAR_DEFAULTS } from "../../fixtures/effect/sidebar";
import { renderSidebarOracle } from "../../fixtures/react/sidebar";
import { pageCase, settled, shootWithFrame } from "../looks-case";
import type { LooksModule, Shot, Side } from "../looks-case";

/** A laptop's viewport, where the rail draws beside the inset. Looks' own is a phone's. */
const DESKTOP = { width: 1024, height: 768 } as const;

/** The looks project's viewport, which the desktop case restores. */
const LOOKS = { width: 640, height: 720 } as const;

/**
 * Widens the page to a laptop's, shoots the contained Sidebar expanded and then collapsed to its
 * icon rail, and narrows the page again. It first holds the rail to the recipe, 256px wide and then
 * 48px, so a sheet that misses the widths cannot pass.
 */
async function shootDesktop(name: string, side: Side): Promise<ReadonlyArray<Shot>> {
  await page.viewport(DESKTOP.width, DESKTOP.height);
  try {
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="sidebar-gap"]')).not.toBeNull();
    });
    await settled();
    const gap = () => document.querySelector('[data-slot="sidebar-gap"]')?.getBoundingClientRect().width;
    expect(gap(), `${name} ${side}: the expanded rail`).toBe(256);
    const expanded = await commands.shoot('[data-slot="sidebar-wrapper"]', `looks/shots/${name}-${side}.png`);
    await userEvent.click(page.getByRole("button", { name: "Toggle sidebar" }));
    await settled();
    expect(gap(), `${name} ${side}: the icon rail`).toBe(48);
    const collapsed = await commands.shoot(
      '[data-slot="sidebar-wrapper"]',
      `looks/shots/${name}-icon-${side}.png`
    );
    return [
      ["", expanded],
      ["-icon", collapsed],
    ];
  } finally {
    await page.viewport(LOOKS.width, LOOKS.height);
  }
}

/**
 * The contained Sidebar on a laptop, expanded with an active row, an action and a count, then
 * collapsed to its icon rail; and on a phone, its Sheet opened from the trigger, panel and frame.
 */
export const looks: LooksModule = {
  order: 1000,
  cases: [
    pageCase({
      name: "sidebar",
      oracle: (theme) => renderSidebarOracle(SIDEBAR_DEFAULTS, theme),
      effect: () => mountSidebar(SIDEBAR_DEFAULTS),
      shoot: shootDesktop,
    }),
    pageCase({
      name: "sidebar-mobile",
      oracle: (theme) => renderSidebarOracle(SIDEBAR_DEFAULTS, theme),
      effect: () => mountSidebar(SIDEBAR_DEFAULTS),
      shoot: async (name, side) => {
        // The first frame draws the desktop rail, and the viewport's query then swaps in the Sheet.
        await vi.waitFor(() => {
          expect(document.querySelector('[data-slot="sidebar-gap"]')).toBeNull();
        });
        await userEvent.click(page.getByRole("button", { name: "Toggle sidebar" }));
        await expect.element(page.getByRole("dialog")).toBeInTheDocument();
        await settled();
        const panel = page.getByRole("dialog").element();
        // Sheet's `md` width caps the panel from the `sm` breakpoint up.
        expect(panel.getBoundingClientRect().width, `${name} ${side}: the phone Sheet's width`).toBe(448);
        return shootWithFrame('[role="dialog"]', name, side);
      },
    }),
  ],
};
