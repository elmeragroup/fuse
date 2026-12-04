import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The gap between the open step's popup and the usage card, on the side the popup names. It runs in
 * the page, so it reads only the page.
 *
 * @returns The gap in pixels, or `NaN` without a popup, a card or a side.
 */
function stepGap(): number {
  const popup = document.querySelector('[data-slot="tour-popup"]');
  const card = [...document.querySelectorAll("p")].find((p) => p.textContent === "Usage card");
  if (popup === null || card === undefined) return Number.NaN;
  const box = popup.getBoundingClientRect();
  const target = card.getBoundingClientRect();
  const side = popup.getAttribute("data-side");
  return side === "bottom" ? box.top - target.bottom : side === "top" ? target.top - box.bottom : Number.NaN;
}

/**
 * Whether the open step's popup sits 12px from the usage card. It runs in the page, so it reads the
 * gap itself, as `stepGap` does.
 *
 * @returns Whether the gap is 12px, to a pixel.
 */
function stepGapHolds(): boolean {
  const popup = document.querySelector('[data-slot="tour-popup"]');
  const card = [...document.querySelectorAll("p")].find((p) => p.textContent === "Usage card");
  if (popup === null || card === undefined) return false;
  const box = popup.getBoundingClientRect();
  const target = card.getBoundingClientRect();
  const side = popup.getAttribute("data-side");
  const gap =
    side === "bottom" ? box.top - target.bottom : side === "top" ? target.top - box.bottom : Number.NaN;
  return Math.abs(gap - 12) < 1;
}

/**
 * The Tour entry: a centered first step in the top layer, a second step placed 12px below its
 * element, and Done, which completes the tour and saves it in localStorage. The page's nb-NO
 * LocaleProvider names the buttons.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkTour(page: Page, { label }: CheckContext): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem("fuse-tours");
  });
  await page.getByRole("button", { name: "Take the tour" }).click();
  const welcome = page.getByRole("dialog", { name: "Welcome aboard" });
  await welcome.waitFor();
  assert.equal(await welcome.getAttribute("data-placement"), "center", `${label}: centered first step`);
  assert.equal(
    await welcome.evaluate((popup) => popup.closest("[popover]")?.matches(":popover-open") === true),
    true,
    `${label}: tour popup in the top layer`
  );
  await welcome.getByRole("button", { name: "Neste" }).click();
  const usage = page.getByRole("dialog", { name: "Your usage" });
  await usage.waitFor();
  await page.waitForFunction(() => document.querySelector("[data-starting-style], [data-gliding]") === null);
  await usage.evaluate((popup) =>
    Promise.allSettled(popup.getAnimations().map((animation) => animation.finished))
  );
  // Unit under test: the step's popup place. Oracle: the usage card's box, read from the page, with
  // React Fuse's 12px offset applied by hand on the side the popup names: below the card or,
  // flipped near the page's end, above it. The card scrolls into view first, so the place is read
  // once it holds, or after three seconds.
  await page.waitForFunction(stepGapHolds, undefined, { timeout: 3000 }).catch(() => undefined);
  const gap = await page.evaluate(stepGap);
  assert.ok(Math.abs(gap - 12) < 1, `${label}: step popup 12px from its element, got ${String(gap)}`);
  await usage.getByRole("button", { name: "Ferdig" }).click();
  await usage.waitFor({ state: "detached" });
  const stored = await page.evaluate(() => localStorage.getItem("fuse-tours") ?? "");
  assert.match(stored, /"packed-tour":\{[^}]*"status":"completed"/, `${label}: completed tour saved`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTour };
