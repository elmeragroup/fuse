import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";

import { coreSourceRoot } from "@elmeragroup/fuse-core/scripts/source-closure";

import { packageRoot } from "../manifest.ts";
import type { CheckContext, PackedCheck } from "../packed-check.ts";

/** Norway's flag SVG, as core's PROVENANCE.md pins it for the vendored flag-icons commit. */
const NORWAY_SHA256 = /^NO\.svg ([0-9a-f]{64})$/mu.exec(
  readFileSync(join(coreSourceRoot(packageRoot), "flags/PROVENANCE.md"), "utf8")
)?.[1];

/**
 * The icons, emoji, illustrations and flags entries: named images, ids of their own per
 * instance, and the packed flag SVG.
 *
 * @param page - The consumer's page, left as the previous check left it.
 * @param context - The engine and sheet the page runs.
 */
async function checkArtworkAndFlags(page: Page, { label }: CheckContext): Promise<void> {
  // The icons, emoji, illustrations and flags entries: a titled icon, a labeled face and a titled
  // illustration are images named by their names, two instances of a drawing that defines ids each
  // have ids of their own, and a flag's URL loads the packed SVG.
  await page.getByRole("img", { name: "Done" }).waitFor();
  await page.getByRole("img", { name: "Party" }).waitFor();
  await page.getByRole("img", { name: "Meter" }).waitFor();
  const masks = await page.evaluate(() =>
    [...document.querySelectorAll('[id^="contract-mask"]')].map((element) => element.id)
  );
  assert.equal(new Set(masks).size, 2, `${label}: each Contract has its own mask id`);
  // The flag's URL loads the packed SVG.
  await page.waitForFunction(() => {
    const flag = document.querySelector("#flag");
    return flag instanceof HTMLImageElement && flag.complete && flag.naturalWidth > 0;
  });
  // It is Norway's: the served file's SHA-256 is the one core's PROVENANCE.md pins for NO.svg.
  const served = await page.evaluate(async () => {
    const flag = document.querySelector("#flag");
    return flag instanceof HTMLImageElement ? (await fetch(flag.src)).text() : "";
  });
  assert.equal(
    createHash("sha256").update(served).digest("hex"),
    NORWAY_SHA256,
    `${label}: the flag is Norway's`
  );
}

/** The family's check. The runner runs the checks by `order`, lowest first. */
export const check: PackedCheck = { order: 90, run: checkArtworkAndFlags };
