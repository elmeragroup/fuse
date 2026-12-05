import assert from "node:assert/strict";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * A Calendar in the page's nb-NO provider: its month buttons and days take nb-NO's names, the
 * selected day takes the recipe's filled circle through the wrapper's mapping, Neste pages, and a
 * press picks a day.
 *
 * @param context - The family's element and the page as the previous check left it.
 */
async function checkCalendar({ root, label }: CheckContext): Promise<void> {
  const calendar = root.getByRole("group", { name: "Booking", exact: true });
  const selected = calendar.getByRole("button", { name: "onsdag 14. oktober 2026 valgt", exact: true });
  await selected.waitFor();
  const fills = await selected.evaluate((button) => {
    const swatch = document.createElement("div");
    swatch.style.backgroundColor = "var(--primary)";
    button.append(swatch);
    const primary = getComputedStyle(swatch).backgroundColor;
    swatch.remove();
    // The probe's alpha, painted on a canvas: an unset `--primary` leaves both fills transparent,
    // and equal fills would then prove nothing.
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("no 2D canvas context");
    context.fillStyle = primary;
    context.fillRect(0, 0, 1, 1);
    const alpha = context.getImageData(0, 0, 1, 1).data[3];
    return { day: getComputedStyle(button).backgroundColor, primary, alpha };
  });
  assert.equal(fills.alpha, 255, `${label}: the --primary probe is opaque`);
  assert.equal(fills.day, fills.primary, `${label}: the selected day's fill`);

  await calendar.getByRole("button", { name: "Neste", exact: true }).click();
  await calendar.getByRole("heading", { name: "november 2026", exact: true }).waitFor();
  await calendar.getByRole("button", { name: "tirsdag 3. november 2026", exact: true }).click();
  await root
    .getByRole("status", { name: "Booked day" })
    .filter({ hasText: /^2026-11-03$/u })
    .waitFor();
  assert.equal(
    await calendar.getByRole("button", { name: "tirsdag 3. november 2026 valgt", exact: true }).count(),
    1,
    `${label}: the picked day`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkCalendar };
