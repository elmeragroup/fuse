import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Skeleton entry: the bar's pulse, a reveal busy and labelled in the page's nb-NO provider
 * with a bone per line of its ghost, and the content revealed once it loads, which ends every pulse.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkSkeleton(page: Page, { label, root }: CheckContext): Promise<void> {
  await root.getByRole("button", { name: "Vis", exact: true }).click();
  const bar = root.locator("#packed-skeleton");
  assert.equal(
    await bar.evaluate((element) => getComputedStyle(element).animationName),
    "pulse",
    `${label}: skeleton pulse`
  );
  const skeletonReveal = root.locator('[data-slot="skeleton-reveal"]');
  assert.equal(await skeletonReveal.getAttribute("aria-busy"), "true", `${label}: reveal busy`);
  assert.equal(
    await skeletonReveal.locator('[data-slot="skeleton-reveal-label"]').textContent(),
    "Laster",
    `${label}: reveal label`
  );
  await skeletonReveal
    .locator('[data-slot="skeleton-reveal-bones"] > :nth-child(2)')
    .waitFor({ state: "attached" });
  await root.getByRole("button", { name: "Last inn", exact: true }).click();
  await root.getByRole("status", { name: "Revealed" }).filter({ hasText: /^1$/u }).waitFor();
  assert.equal(await skeletonReveal.getAttribute("aria-busy"), "false", `${label}: reveal done`);
  assert.equal(
    await skeletonReveal.locator('[data-slot="skeleton-reveal-skeleton"]').count(),
    0,
    `${label}: skeleton gone`
  );
  assert.equal(await bar.count(), 0, `${label}: skeleton bar gone`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkSkeleton };
