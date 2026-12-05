import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Dialog under a transformed, clipping ancestor in the top layer, its close button named by
 * the locale and then by an override, and the AlertDialog entry.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkDialogs(page: Page, { label, root }: CheckContext): Promise<void> {
  // The dialog under a transformed, clipping ancestor shows in the top layer, whole, and its close
  // button takes the provider's nb-NO name.
  await root.getByRole("button", { name: "Open terms" }).click();
  const terms = root.getByRole("dialog", { name: "Contract terms" });
  await terms.waitFor();
  assert.equal(
    await terms.evaluate(
      (popup) => popup.closest('[data-slot="dialog-portal"]')?.matches(":popover-open") === true
    ),
    true,
    `${label}: portal in the top layer`
  );
  // The title and the body each sit wholly inside the viewport, and the point at each one's centre
  // hits it: a popup the 200px ancestor clips or covers leaves that point on something else.
  for (const part of [
    terms.getByRole("heading", { name: "Contract terms" }),
    terms.getByText("Read before you sign."),
  ]) {
    const shown = await part.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const centre = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return {
        inViewport:
          box.width > 0 &&
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= window.innerWidth &&
          box.bottom <= window.innerHeight,
        hit: centre !== null && element.contains(centre),
        text: element.textContent,
      };
    });
    assert.equal(shown.inViewport, true, `${label}: ${String(shown.text)} inside the viewport`);
    assert.equal(shown.hit, true, `${label}: ${String(shown.text)} not clipped or covered`);
  }
  await terms.getByRole("button", { name: "Lukk", exact: true }).click();
  await terms.waitFor({ state: "detached" });

  // The override wins over the inherited locale.
  await root.getByRole("button", { name: "Open notice" }).click();
  const notice = root.getByRole("dialog", { name: "Notice" });
  await notice.waitFor();
  assert.equal(
    await notice.getByRole("button", { name: "Lukk", exact: true }).count(),
    0,
    `${label}: no locale name`
  );
  await notice.getByRole("button", { name: "Avslutt", exact: true }).click();
  await notice.waitFor({ state: "detached" });

  // The AlertDialog entry: an alertdialog in the top layer that opens on Cancel, named in the
  // provider's nb-NO, ignores a press outside, sends the action's message and stays open, and
  // closes on Escape with focus back on its trigger.
  const discard = root.getByRole("button", { name: "Discard draft" });
  await discard.click();
  const confirm = root.getByRole("alertdialog", { name: "Discard draft?" });
  await confirm.waitFor();
  assert.equal(
    await confirm.evaluate(
      (popup) => popup.closest('[data-slot="dialog-portal"]')?.matches(":popover-open") === true
    ),
    true,
    `${label}: alert dialog in the top layer`
  );
  const keep = confirm.getByRole("button", { name: "Avbryt", exact: true });
  assert.equal(
    await keep.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus on Cancel`
  );
  await page.mouse.click(2, 2);
  await confirm.getByRole("button", { name: "Discard", exact: true }).click();
  await root.locator('output[aria-label="Discards"]').filter({ hasText: /^1$/u }).waitFor();
  assert.equal(await confirm.isVisible(), true, `${label}: open after a press outside and the action`);
  await page.keyboard.press("Escape");
  await confirm.waitFor({ state: "detached" });
  assert.equal(
    await discard.evaluate((button) => button === document.activeElement),
    true,
    `${label}: focus back on the trigger`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 30, run: checkDialogs };
