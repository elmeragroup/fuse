import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Carousel entry: the region and its slides named in the page's nb-NO provider, and a pointer
 * press on Next moving the current indicator through the model.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkCarousel(page: Page, { root, label }: CheckContext): Promise<void> {
  const region = root.getByRole("region", { name: "Tilbud", exact: true });
  assert.equal(await region.getAttribute("aria-roledescription"), "karusell", `${label}: carousel region`);
  await region.getByRole("group", { name: "1 av 3", exact: true }).waitFor();
  const second = region.getByRole("button", { name: "Lysbilde 2 av 3", exact: true });
  const next = region.getByRole("button", { name: "Neste lysbilde", exact: true });
  // Counts the clicks that reach Next, so a page that stays put says whether the press arrived.
  await next.evaluate((button) => {
    button.dataset.packedClicks = "0";
    button.addEventListener("click", () => {
      button.dataset.packedClicks = String(Number(button.dataset.packedClicks) + 1);
    });
  });
  await next.click();
  const indicators = region.locator('[data-slot="carousel-indicator"]');
  const current = region.locator('[aria-disabled="true"]');
  try {
    await indicators.nth(1).and(current).waitFor();
  } catch (error) {
    const state = await next.evaluate(
      (button, carousel) => {
        const box = button.getBoundingClientRect();
        const under = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return {
          clicksOnNext: button.dataset.packedClicks,
          underNext:
            under === button || button.contains(under) ? "next" : (under?.outerHTML.slice(0, 160) ?? null),
          scrollLeft: carousel.querySelector('[data-slot="carousel-viewport"]')?.scrollLeft,
          current: [...carousel.querySelectorAll('[data-slot="carousel-indicator"]')].map((dot) =>
            dot.getAttribute("aria-disabled")
          ),
        };
      },
      await region.elementHandle()
    );
    throw new Error(`${label}: Next did not move the carousel ${JSON.stringify(state)}`, { cause: error });
  }
  assert.equal(await second.getAttribute("data-current"), "", `${label}: second page current`);
  // The next check starts on the first page again.
  await region.getByRole("button", { name: "Lysbilde 1 av 3", exact: true }).click();
  await indicators.nth(0).and(current).waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCarousel };
