import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The FileTrigger entry, imported by its subpath: a Fuse button that opens the browser's picker and
 * reports the picked file, and a `directory` button that opens a folder picker.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkFileTrigger({ label, root, openFileChooser }: CheckContext): Promise<void> {
  const trigger = root.getByRole("button", { name: "Attach invoice" });
  assert.equal(await trigger.getAttribute("data-slot"), "file-trigger", `${label}: trigger slot`);
  assert.equal(await trigger.locator("svg[aria-hidden='true']").count(), 1, `${label}: decorative icon`);
  const chooser = await openFileChooser(trigger);
  assert.equal(chooser.isMultiple(), false, `${label}: single-file picker`);
  await chooser.setFiles({ name: "invoice.pdf", mimeType: "application/pdf", buffer: Buffer.from("pdf") });
  await root
    .getByRole("status", { name: "Trigger outcome" })
    .filter({ hasText: "Picked invoice.pdf" })
    .waitFor();

  // The folder picker is Fuse's own detached input, so this proves it opens a real chooser from the
  // user's click, as `HtmlFiles.pick` does for the trigger above.
  const folder = await openFileChooser(root.getByRole("button", { name: "Attach folder" }));
  assert.equal(
    (await folder.element().getAttribute("webkitdirectory")) !== null,
    true,
    `${label}: folder picker`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkFileTrigger };
