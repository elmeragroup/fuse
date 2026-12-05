import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Breadcrumb entry: the landmark and the ellipsis named in the page's nb-NO provider, the
 * current page a disabled current link, and the recipe's muted trail.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkBreadcrumb(page: Page, { label, root }: CheckContext): Promise<void> {
  const nav = root.getByRole("navigation", { name: "Brødsmuler", exact: true });
  assert.equal(await nav.getAttribute("data-slot"), "breadcrumb", `${label}: breadcrumb landmark`);
  assert.equal(await nav.getByText("Mer", { exact: true }).count(), 1, `${label}: breadcrumb ellipsis`);
  const current = nav.getByRole("link", { name: "Faktura 1042", exact: true });
  assert.equal(await current.getAttribute("aria-current"), "page", `${label}: breadcrumb page`);
  const colors = await nav.evaluate((element) => {
    const list = element.querySelector("ol");
    const swatch = document.createElement("div");
    swatch.style.color = "var(--muted-foreground)";
    element.append(swatch);
    const muted = getComputedStyle(swatch).color;
    swatch.remove();
    return { list: list === null ? "" : getComputedStyle(list).color, muted };
  });
  assert.equal(colors.list, colors.muted, `${label}: breadcrumb recipe`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkBreadcrumb };
