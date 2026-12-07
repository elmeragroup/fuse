import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A PhoneNumberField in the page's nb-NO provider: the trigger is named in nb-NO, its flag loads
 * from the packed asset, a typed number submits in E.164 under the field's name, and a pick from
 * the popup moves the trigger to Sweden and the number to its dial code.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkPhoneNumberField(page: Page, { label, root }: CheckContext): Promise<void> {
  const form = root.getByRole("form", { name: "Phone form" });
  const input = root.getByRole("textbox", { name: "Mobile", exact: true });
  const norway = root.getByRole("button", { name: "+47 Norge", exact: true });
  const flag = norway.locator("img");
  await flag.evaluate(async (image) => {
    if (!(image instanceof HTMLImageElement)) throw new Error("expected the flag image");
    image.loading = "eager";
    await image.decode();
  });
  assert.ok(
    await flag.evaluate((image) => image instanceof HTMLImageElement && image.naturalWidth > 0),
    `${label}: the packed flag loads`
  );

  await input.fill("41234567");
  const submitted = () =>
    form.evaluate((element) =>
      element instanceof HTMLFormElement ? new FormData(element).get("phone") : null
    );
  await page.waitForFunction(
    (hidden) => hidden instanceof HTMLInputElement && hidden.value === "+4741234567",
    await root.locator('input[type="hidden"][name="phone"]').elementHandle()
  );
  assert.equal(await submitted(), "+4741234567", `${label}: the E.164 number`);

  await norway.click();
  await root.getByRole("combobox", { name: "Søk etter land", exact: true }).fill("Sverige");
  await root.getByRole("option", { name: "Sverige", exact: false }).first().click();
  await root.getByRole("button", { name: "+46 Sverige", exact: true }).waitFor();
  assert.equal(await submitted(), "", `${label}: a pick clears the number`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkPhoneNumberField };
