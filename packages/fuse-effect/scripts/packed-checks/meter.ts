import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Meter entry, imported by its subpath, in the page's nb-NO provider: the value is formatted in
 * nb-NO, the warning glyph carries nb-NO's name, and the packed sheet fills the bar in the warning
 * color at the value's width.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkMeter(page: Page, { label, root }: CheckContext): Promise<void> {
  const meter = root.getByRole("meter", { name: "Lagring", exact: true });
  assert.equal(await meter.getAttribute("aria-valuetext"), "85 %", `${label}: nb-NO value text`);
  assert.equal(
    await root.getByRole("img", { name: "Advarsel", exact: true }).count(),
    1,
    `${label}: warning glyph`
  );
  const fill = await meter.evaluate((element) => {
    const bar = element.querySelector<HTMLElement>('[data-slot="meter-bar"]');
    const indicator = element.querySelector<HTMLElement>('[data-slot="meter-bar-fill"]');
    if (bar === null || indicator === null) throw new Error("expected the bar and its fill");
    const swatch = document.createElement("div");
    swatch.style.backgroundColor = "var(--warning)";
    element.append(swatch);
    const warning = getComputedStyle(swatch).backgroundColor;
    swatch.remove();
    return {
      share: indicator.getBoundingClientRect().width / bar.getBoundingClientRect().width,
      color: getComputedStyle(indicator).backgroundColor,
      warning,
    };
  });
  // A sheet without the recipe leaves the fill unpositioned and unfilled.
  assert.ok(Math.abs(fill.share - 0.85) < 0.01, `${label}: fill width ${String(fill.share)}`);
  assert.equal(fill.color, fill.warning, `${label}: warning fill`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkMeter };
