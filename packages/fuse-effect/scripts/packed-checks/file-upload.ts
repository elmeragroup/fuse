import assert from "node:assert/strict";
import type { Page } from "playwright";

import { openFileChooser } from "../file-upload-chooser.ts";
import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The FileUpload entry, imported by its subpath: its trigger, described by its description, opens
 * the browser's picker with `capture`, a pick splits by `accept`, and a click on the dropzone's
 * empty surface opens the real picker too, so the user's action reaches it.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkFileUpload(page: Page, { label }: CheckContext): Promise<void> {
  const trigger = page.getByRole("button", { name: "Choose photos" });
  assert.equal(await trigger.getAttribute("data-slot"), "file-upload-trigger", `${label}: trigger slot`);
  const description = await trigger.evaluate(
    (button) => document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent
  );
  assert.equal(description, "Images only", `${label}: described trigger`);
  const chooser = await openFileChooser(page, trigger);
  assert.equal(chooser.isMultiple(), true, `${label}: multiple picker`);
  assert.equal(await chooser.element().getAttribute("capture"), "environment", `${label}: capture`);
  await chooser.setFiles([
    { name: "meter.png", mimeType: "image/png", buffer: Buffer.from("png") },
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("txt") },
  ]);
  // `Rejected` follows `Picked` in the same batch, so the outcome ends at the rejection.
  await page
    .getByRole("status", { name: "Upload outcome" })
    .filter({ hasText: "Rejected invalid-type" })
    .waitFor();

  const dropzone = page.locator('[data-slot="file-upload-dropzone"]');
  const fromSurface = await openFileChooser(page, dropzone, { x: 4, y: 4 });
  await fromSurface.setFiles({ name: "gauge.png", mimeType: "image/png", buffer: Buffer.from("png") });
  await page
    .getByRole("status", { name: "Upload outcome" })
    .filter({ hasText: "Picked gauge.png" })
    .waitFor();
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkFileUpload };
