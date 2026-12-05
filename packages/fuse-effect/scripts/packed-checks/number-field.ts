import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A NumberField named by its label and described by its description, in the page's nb-NO provider: its names and its number
 * are nb-NO's, its stepper steps to the bound and commits, the stepper at the bound takes the
 * recipe's disabled fill, the label row's check shows once it commits, and the arrow keys step back.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkNumberField(page: Page, { label, root }: CheckContext): Promise<void> {
  const input = root.getByRole("textbox", { name: "Packs", exact: true });
  const increase = root.getByRole("button", { name: "Øk Packs", exact: true });
  const committed = root.getByRole("status", { name: "Committed packs" });
  assert.equal(await input.inputValue(), "2", `${label}: starting value`);
  assert.equal(
    await root.getByRole("button", { name: "Reduser Packs", exact: true }).count(),
    1,
    `${label}: decrease stepper`
  );
  assert.equal(await input.getAttribute("aria-roledescription"), "Tallfelt", `${label}: role description`);
  assert.equal(
    await input.evaluate((element) => element.getAttribute("aria-describedby")?.split(" ").length),
    1,
    `${label}: described by the field's description`
  );

  await increase.click();
  await committed.filter({ hasText: /^3$/u }).waitFor();
  assert.equal(await input.inputValue(), "3", `${label}: stepped to the bound`);
  assert.equal(await increase.getAttribute("aria-disabled"), "true", `${label}: stepper at the bound`);
  // The frame's crossfade shows the check, the row's second mark, at full opacity once it commits.
  const marks = root
    .locator('[data-slot="field"]', { has: page.getByRole("textbox", { name: "Packs", exact: true }) })
    .locator("svg.absolute");
  await marks.nth(1).evaluate(async (mark) => {
    await Promise.allSettled(mark.getAnimations().map((animation) => animation.finished));
  });
  assert.equal(
    await marks.nth(1).evaluate((mark) => getComputedStyle(mark).opacity),
    "1",
    `${label}: the label row's check`
  );
  // The recipe's disabled fill on the kit's `data-disabled`, in the sheet the page was built with.
  // The recipe's `transition-colors` eases the fill in, so the check reads it once that ends.
  await increase.evaluate(async (stepper) => {
    await Promise.allSettled(stepper.getAnimations().map((animation) => animation.finished));
  });
  const fills = await increase.evaluate((stepper) => {
    const swatch = document.createElement("div");
    swatch.style.backgroundColor = "var(--muted)";
    stepper.append(swatch);
    const muted = getComputedStyle(swatch).backgroundColor;
    swatch.remove();
    return { stepper: getComputedStyle(stepper).backgroundColor, muted };
  });
  assert.equal(fills.stepper, fills.muted, `${label}: disabled stepper fill`);

  await input.focus();
  await page.keyboard.press("ArrowDown");
  await committed.filter({ hasText: /^2$/u }).waitFor();
  assert.equal(await input.inputValue(), "2", `${label}: stepped down`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkNumberField };
