import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The ConfirmButton entry: the first press arms it, with the armed fill, and the second confirms.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkConfirmButton(page: Page, { label, root }: CheckContext): Promise<void> {
  const remove = root.getByRole("button", { name: "Slett", exact: true });
  const rest = await remove.evaluate((button) => getComputedStyle(button).backgroundColor);
  await remove.click();
  const armed = root.getByRole("button", { name: "Bekreft sletting", exact: true });
  await armed.waitFor();
  assert.equal(await armed.getAttribute("data-armed"), "true", `${label}: confirm button armed`);
  // Read once the fill's transition ends: mid-transition the computed fill is still the resting one.
  assert.notEqual(
    await armed.evaluate(async (button) => {
      await Promise.allSettled(button.getAnimations().map((animation) => animation.finished));
      return getComputedStyle(button).backgroundColor;
    }),
    rest,
    `${label}: armed fill`
  );
  await armed.click();
  await remove.waitFor();
  assert.equal(await root.locator('output[aria-label="Confirms"]').textContent(), "1", `${label}: confirmed`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkConfirmButton };
