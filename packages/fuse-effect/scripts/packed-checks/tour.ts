import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";
import { entered } from "../packed-check.ts";

/** Where the open step's popup is: whether it rests, and its gap to the usage card. */
type StepPlace = {
  /** Whether the popup has finished its entrance and its glide. */
  readonly resting: boolean;
  /** The gap in pixels on the side the popup names, or `NaN` without a popup, a card or a side. */
  readonly gap: number;
};

/**
 * Where the open step's popup is. It runs in the page, so it reads only the page. The glide between
 * steps pins the popup with an inline `translate` before it sets `data-gliding`, and WebKit can
 * report the glide's transition finished while the popup's box still lags behind, so the popup rests
 * only once its entrance, its pin and `data-gliding` are all gone.
 *
 * @param query - The tour's family element, which holds the popup and the card, and whether to
 *   return `null` unless the popup rests 12px from the card, to a pixel, so `waitForFunction` waits
 *   for it.
 * @returns The popup's place, or `null` when `held` and the popup does not rest 12px from the card.
 */
function stepPlace({ family, held }: { readonly family: Element; readonly held: boolean }): StepPlace | null {
  const popup = family.querySelector<HTMLElement>('[data-slot="tour-popup"]');
  const card = [...family.querySelectorAll("p")].find((p) => p.textContent === "Usage card");
  if (popup === null || card === undefined) return held ? null : { resting: false, gap: Number.NaN };
  const resting =
    !popup.hasAttribute("data-starting-style") &&
    !popup.hasAttribute("data-gliding") &&
    popup.style.translate === "" &&
    popup.getAnimations().every((animation) => animation.playState !== "running");
  const box = popup.getBoundingClientRect();
  const target = card.getBoundingClientRect();
  const side = popup.getAttribute("data-side");
  const gap =
    side === "bottom" ? box.top - target.bottom : side === "top" ? target.top - box.bottom : Number.NaN;
  return held && !(resting && Math.abs(gap - 12) < 1) ? null : { resting, gap };
}

/**
 * The Tour entry: a centered first step in the top layer, a second step placed 12px below its
 * element, and Done, which completes the tour and saves it in localStorage. The page's nb-NO
 * LocaleProvider names the buttons.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkTour({ page, root, label }: CheckContext): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem("fuse-tours");
  });
  await root.getByRole("button", { name: "Take the tour" }).click();
  const welcome = root.getByRole("dialog", { name: "Welcome aboard" });
  await welcome.waitFor();
  // The dialog is visible before its entrance starts. Its slide and scale move the Next button.
  await entered(page, root);
  await welcome.evaluate((popup) =>
    Promise.allSettled(popup.getAnimations().map((animation) => animation.finished))
  );
  assert.equal(await welcome.getAttribute("data-placement"), "center", `${label}: centered first step`);
  assert.equal(
    await welcome.evaluate((popup) => popup.closest("[popover]")?.matches(":popover-open") === true),
    true,
    `${label}: tour popup in the top layer`
  );
  await welcome.getByRole("button", { name: "Neste" }).click();
  const usage = root.getByRole("dialog", { name: "Your usage" });
  await usage.waitFor();
  const family = await root.elementHandle();
  // Unit under test: the step's popup place. Oracle: the usage card's box, read from the page, with
  // React Fuse's 12px offset applied by hand on the side the popup names: below the card or,
  // flipped near the page's end, above it. The card scrolls into view and the popup glides there,
  // so the place is read in the frame where the popup first rests there. A popup that never does
  // fails with its last place. A failed wait falls through to that read, which throws on a page
  // that is gone.
  const held = await page.waitForFunction(stepPlace, { family, held: true }).then(
    (handle) => handle.jsonValue(),
    () => null
  );
  const place = held ?? (await page.evaluate(stepPlace, { family, held: false }));
  assert.ok(
    held !== null,
    `${label}: step popup 12px from its element, got ${String(place?.gap)}${place?.resting === true ? "" : " while it moves"}`
  );
  await usage.getByRole("button", { name: "Ferdig" }).click();
  await usage.waitFor({ state: "detached" });
  const stored = await page.evaluate(() => localStorage.getItem("fuse-tours") ?? "");
  assert.match(stored, /"packed-tour":\{[^}]*"status":"completed"/, `${label}: completed tour saved`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkTour };
