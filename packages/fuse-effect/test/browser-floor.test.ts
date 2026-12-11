import bcd from "@mdn/browser-compat-data" with { type: "json" };
import type { SupportStatement } from "@mdn/browser-compat-data";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { BROWSER_FLOOR as FUSE_FLOOR } from "../../fuse/scripts/browser-floor.ts";
import { BROWSER_FLOOR_APPROVALS as FUSE_APPROVALS } from "../../fuse/test/browser-floor-approvals.ts";
import { browserFloorProblems, describeFloorProblem } from "../../fuse/test/browser-floor.ts";
import { BROWSER_FLOOR } from "../scripts/browser-floor.ts";
import {
  BROWSER_FLOOR_APPROVALS,
  BROWSER_FLOOR_EQUIVALENCES,
  LEFT_OUT,
  SHIPPED_SHEETS,
} from "./browser-floor-approvals.ts";

// Unit under test: the floor this package declares. Oracles: Fuse's CSS floor, and the first
// release of each engine with the Popover API's method and attribute, read from
// @mdn/browser-compat-data rather than restated.

type Engine = keyof typeof BROWSER_FLOOR;

const ENGINES: ReadonlyArray<Engine> = ["chrome", "safari", "firefox"];

/** A support statement's first full release, or a failure for one BCD marks partial or flagged. */
function firstRelease(statement: SupportStatement | undefined, feature: string, engine: Engine): string {
  const entry = Array.isArray(statement) ? statement[0] : statement;
  const added = entry?.version_added;
  if (added === undefined || added === false || !/^\d+(?:\.\d+)?$/u.test(added)) {
    throw new Error(`${feature} in ${engine} has no plain release version: ${JSON.stringify(entry)}`);
  }
  return added;
}

const later = (left: string, right: string): string =>
  Number.parseFloat(left) >= Number.parseFloat(right) ? left : right;

describe("browser floor", () => {
  it.each(ENGINES)("is the later of Fuse's floor and the Popover API in %s", (engine) => {
    const popover = [
      ["HTMLElement.showPopover", bcd.api.HTMLElement?.showPopover?.__compat?.support[engine]],
      ["the popover attribute", bcd.html.global_attributes?.popover?.__compat?.support[engine]],
    ] as const;
    const expected = popover
      .map(([feature, statement]) => firstRelease(statement, feature, engine))
      .reduce(later, FUSE_FLOOR[engine]);
    expect(BROWSER_FLOOR[engine]).toBe(expected);
  });
});

describe("the built stylesheets at the browser floor", () => {
  it("rely on no feature above the floor without an approved fallback", () => {
    // Why a test: oxlint reads no CSS, and the sheets are built artifacts. Unit under test: every
    // declaration, selector and at-rule in `dist/styles.css` and `dist/chart.css`. Oracle: MDN's
    // browser-compat-data first versions against this package's floor, and the approvals that name
    // each fallback. The package's `test` task depends on its `build`.
    const sheets = SHIPPED_SHEETS.map((name) => {
      const path = new URL(`../dist/${name}`, import.meta.url);
      expect(existsSync(path), path.pathname).toBe(true);
      return { name, css: readFileSync(path, "utf8") };
    });
    expect(
      browserFloorProblems(sheets, BROWSER_FLOOR_APPROVALS, BROWSER_FLOOR_EQUIVALENCES, BROWSER_FLOOR).map(
        describeFloorProblem
      )
    ).toEqual([]);
  });

  it("leaves out only approvals Fuse's list holds", () => {
    // A left-out entry that names no Fuse approval would excuse nothing and stay unnoticed.
    const fuseWheres = new Set(FUSE_APPROVALS.map((approval) => approval.where));
    expect([...LEFT_OUT.keys()].filter((where) => !fuseWheres.has(where))).toEqual([]);
  });
});
