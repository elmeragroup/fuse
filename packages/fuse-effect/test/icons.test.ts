import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { BESPOKE_ICON_NAMES, LOGO_NAMES, PHOSPHOR_ICON_NAMES } from "@elmeragroup/fuse-core/icons/roster";

import { iconsFacadeSource } from "../scripts/icons";
import * as Icons from "../src/icons";

// Unit under test: the `icons` entry's facade. Oracle: core's roster, the one list both renderers'
// icon entries follow.
describe("icons facade", () => {
  it("matches the facade generated from the roster", () => {
    // oxlint-disable-next-line tests/no-source-reading-tests -- the committed facade must match a fresh one
    expect(readFileSync(new URL("../src/icons.ts", import.meta.url), "utf8")).toBe(iconsFacadeSource());
  });

  it("exports every roster name and BrandLogo, and nothing else", () => {
    expect(Object.keys(Icons).toSorted()).toEqual(
      ["BrandLogo", ...PHOSPHOR_ICON_NAMES, ...BESPOKE_ICON_NAMES, ...LOGO_NAMES].toSorted()
    );
  });
});
