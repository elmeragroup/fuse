import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * An Input named by its Field label, and `Validation` holding the Form back while the required
 * Switch is off, then letting it submit with the named controls.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkForms(page: Page, { label, root }: CheckContext): Promise<void> {
  const alerts = root.getByRole("switch", { name: "Email me updates" });
  const save = root.getByRole("button", { name: "Save" });

  // An Input renders, named by its Field label, and takes typing.
  const name = root.getByRole("textbox", { name: "Name" });
  await name.fill("Ada");
  assert.equal(await name.inputValue(), "Ada", `${label}: input value`);

  // Validation holds the form back while the required switch is off, shows the error and moves
  // focus to the switch, then lets it submit once the switch is on.
  const status = root.getByRole("status", { name: "Status" });
  const submits = root.getByRole("status", { name: "Submits" });
  await save.click();
  await root.getByText("Turn this on to continue.").waitFor();
  assert.equal(await alerts.getAttribute("aria-invalid"), "true", `${label}: invalid switch`);
  await submits.filter({ hasText: /^1$/u }).waitFor();
  assert.equal(await status.textContent(), "Not saved", `${label}: held back`);
  assert.equal(
    await alerts.evaluate((track) => track === document.activeElement),
    true,
    `${label}: focus on the switch`
  );
  await alerts.click();
  await save.click();
  // The second submit reached `update`, and `Validation` let it through.
  await submits.filter({ hasText: /^2$/u }).waitFor();
  assert.equal(await status.textContent(), "Saved", `${label}: saved`);
  // `Submitted` carries the named controls, the switch's value among them.
  const payload: unknown = JSON.parse(
    (await root.getByRole("status", { name: "Payload" }).textContent()) ?? ""
  );
  assert.deepEqual(payload, { name: "Ada", alerts: "on" }, `${label}: submitted fields`);
  assert.equal(await root.getByText("Turn this on to continue.").count(), 0, `${label}: error cleared`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 20, run: checkForms };
