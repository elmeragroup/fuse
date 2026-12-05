import assert from "node:assert/strict";
import type { Page } from "playwright";

import type { CheckContext, PackedCheck } from "../packed-check.ts";

/**
 * The Avatar entry, imported by its subpath: an image that fails to load shows the initials, and
 * the packed sheet draws the 32px circle.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkAvatar(page: Page, { label, root }: CheckContext): Promise<void> {
  const initials = root.getByText("AL", { exact: true });
  await initials.waitFor();
  assert.equal(await initials.getAttribute("data-slot"), "avatar-fallback", `${label}: fallback part`);
  assert.equal(await root.getByRole("img", { name: "Ada Lovelace" }).count(), 0, `${label}: no image`);
  // The root's `size-8` circle; a sheet without it leaves an inline span the width of the initials.
  const box = await initials.evaluate((fallback) => {
    const avatar = fallback.closest('[data-slot="avatar"]');
    if (avatar === null) throw new Error("expected the avatar root");
    const { width, height } = avatar.getBoundingClientRect();
    return { width, height, radius: getComputedStyle(avatar).borderTopLeftRadius };
  });
  assert.deepEqual([box.width, box.height], [32, 32], `${label}: 32px avatar`);
  assert.notEqual(box.radius, "0px", `${label}: round avatar`);
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 1000, run: checkAvatar };
