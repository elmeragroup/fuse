import assert from "node:assert/strict";
import type { Locator } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * What a reveal that never reported shows: the count, whether it is busy, its panes and the
 * animations still running in it, so a failure names the step `Revealed` waits on.
 */
async function revealState(reveal: Locator, revealed: Locator): Promise<string> {
  const count = await revealed.textContent();
  const state = await reveal.evaluate((element) => ({
    busy: element.getAttribute("aria-busy"),
    panes: [...element.children].map((child) => child.getAttribute("data-slot")),
    height: element.style.height,
    animations: element
      .getAnimations({ subtree: true })
      .map((animation) => `${animation.playState} ${String(animation.currentTime)}`),
  }));
  return `Revealed ${String(count)}, ${JSON.stringify(state)}`;
}

/**
 * The Skeleton entry: the bar's pulse, a reveal busy and labelled in the page's nb-NO provider
 * with a bone per line of its ghost, and the content revealed once it loads, which ends every pulse.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkSkeleton({ page, label, root }: CheckContext): Promise<void> {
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
  const revealed = root.getByRole("status", { name: "Revealed" });
  // The check ends the reveal's motion itself, not the engine's clock. It finishes every fade and
  // height ease in the reveal until the reveal reports, and polls on a timer rather than on frames,
  // so a headless engine that throttles its frames or its animation timeline cannot stall it.
  const [revealElement, revealedElement] = await Promise.all([
    skeletonReveal.elementHandle(),
    revealed.elementHandle(),
  ]);
  try {
    await page.waitForFunction(
      ([reveal, count]) => {
        for (const animation of reveal.getAnimations({ subtree: true })) {
          // A pulse or another endless animation has no end to jump to.
          if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
        }
        return count.textContent === "1";
      },
      [revealElement, revealedElement] as const,
      { polling: 50 }
    );
  } catch (error) {
    // A page too stuck to read keeps the timeout as the failure.
    const state = await revealState(skeletonReveal, revealed).catch(() => "Its state could not be read.");
    throw new Error(`${label}: no reveal reported. ${state}`, { cause: error });
  }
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
