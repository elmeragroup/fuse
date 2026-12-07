import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Toast entry and the toast helpers: a posted toast at the viewport's corner, and an export's
 * loading toast that becomes its error toast.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkToast(page: Page, { label, root }: CheckContext): Promise<void> {
  // The Toast entry: a posted toast shows in the viewport, a region named in the page's nb-NO, in
  // the top layer at the viewport's bottom right corner, out of the transformed, clipping ancestor.
  // Its action sends the page's message with the toast's id, and its corner close button, named in
  // nb-NO, closes it.
  await page.mouse.move(1, 1);
  await root.getByRole("button", { name: "Post notice", exact: true }).click();
  const posted = root.getByRole("dialog", { name: "Reading saved", exact: true });
  await posted.waitFor();
  await page.mouse.move(1, 1);
  await page.waitForFunction(
    (family) => family.querySelector('[data-slot="toast-root"][data-starting-style]') === null,
    await root.elementHandle()
  );
  await root
    .locator('[data-slot="toast-root"]')
    .evaluateAll((toasts) =>
      Promise.allSettled(
        toasts.flatMap((toast) => toast.getAnimations().map((animation) => animation.finished))
      )
    );
  // Unit under test: the toast's place. Oracle: the viewport recipe, a 340px column 2rem in from the
  // right and bottom from the `sm` breakpoint up, else the width less 1rem each side and 1rem up.
  const postedPlaced = await posted.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const viewport = element.closest('[data-slot="toast-viewport"]');
    const width = document.documentElement.clientWidth;
    const wide = width >= 640;
    return {
      topLayer: viewport?.matches(":popover-open") === true,
      name: viewport?.getAttribute("aria-label"),
      status: element.getAttribute("data-status"),
      place: [Math.round(box.left), Math.round(box.right), Math.round(box.bottom)],
      expected: wide
        ? [width - 32 - 340, width - 32, window.innerHeight - 32]
        : [16, width - 16, window.innerHeight - 16],
    };
  });
  assert.deepEqual(
    [postedPlaced.topLayer, postedPlaced.name, postedPlaced.status],
    [true, "Varsler", "success"],
    `${label}: toast viewport in the top layer, named in nb-NO`
  );
  assert.deepEqual(postedPlaced.place, postedPlaced.expected, `${label}: toast at the viewport's corner`);
  await posted.getByRole("button", { name: "Angre", exact: true }).click();
  await root.getByRole("status", { name: "Undone notice" }).filter({ hasText: "reading" }).waitFor();
  await posted.getByRole("button", { name: "Lukk", exact: true }).click();
  await posted.waitFor({ state: "detached" });

  // The toast helpers: a service's export runs under `withToast`, which posts a loading toast through
  // the page's `Toaster` and its relay. The export waits until "Drop link" is pressed, so the loading
  // toast is observed before it settles. The export's typed failure then turns that same toast into
  // an error toast, the only toast left. Oracle: React Fuse's `promise` and its priority, where a
  // loading toast is `low`, a `dialog` the assertive region leaves out, and an error toast is
  // `high`, an `alertdialog` announced in the assertive region.
  await root.getByRole("button", { name: "Export readings", exact: true }).click();
  const loading = root.getByRole("dialog", { name: "Eksporterer", exact: true });
  await loading.waitFor();
  const loadingRoot = await loading.elementHandle();
  assert.deepEqual(
    await loading.evaluate((element) => [
      element.getAttribute("data-status"),
      element.closest('[data-slot="toast-viewport"]')?.querySelector('[aria-live="assertive"]')?.textContent,
    ]),
    ["loading", ""],
    `${label}: the export's loading toast shows while it runs`
  );
  await root.getByRole("button", { name: "Drop link", exact: true }).click();
  const failed = root.getByRole("alertdialog", { name: "Eksport feilet", exact: true });
  await failed.waitFor();
  assert.deepEqual(
    await failed.evaluate(
      (element, before) => [
        element === before,
        element.getAttribute("data-status"),
        element.querySelector('[data-slot="toast-description"]')?.textContent,
        element
          .closest('[data-slot="toast-viewport"]')
          ?.querySelectorAll('[data-slot="toast-root"]:not([data-ending-style])').length,
        element.closest('[data-slot="toast-viewport"]')?.querySelector('[aria-live="assertive"]')
          ?.textContent,
      ],
      loadingRoot
    ),
    [true, "error", "offline", 1, "Eksport feiletoffline"],
    `${label}: the export's loading toast became its error toast`
  );
  await failed.getByRole("button", { name: "Lukk", exact: true }).click();
  await failed.waitFor({ state: "detached" });
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 80, run: checkToast };
