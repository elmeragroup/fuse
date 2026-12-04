import assert from "node:assert/strict";
import type { Page } from "playwright";

import { openFileChooser } from "../file-upload-chooser.ts";
import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The FileTrigger entry, imported by its subpath: a Fuse button that opens the browser's picker and
 * reports the picked file, and a `directory` button that opens a folder picker.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkFileTrigger(page: Page, { label, root }: CheckContext): Promise<void> {
  const trigger = root.getByRole("button", { name: "Attach invoice" });
  assert.equal(await trigger.getAttribute("data-slot"), "file-trigger", `${label}: trigger slot`);
  assert.equal(await trigger.locator("svg[aria-hidden='true']").count(), 1, `${label}: decorative icon`);
  const chooser = await openFileChooser(page, trigger);
  assert.equal(chooser.isMultiple(), false, `${label}: single-file picker`);
  await chooser.setFiles({ name: "invoice.pdf", mimeType: "application/pdf", buffer: Buffer.from("pdf") });
  await root
    .getByRole("status", { name: "Trigger outcome" })
    .filter({ hasText: "Picked invoice.pdf" })
    .waitFor();

  // The folder picker is Fuse's own detached input, so this proves it opens a real chooser from the
  // user's click, as `HtmlFiles.pick` does for the trigger above.
  const folder = await openFileChooser(page, root.getByRole("button", { name: "Attach folder" }));
  assert.equal(
    (await folder.element().getAttribute("webkitdirectory")) !== null,
    true,
    `${label}: folder picker`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkFileTrigger };
