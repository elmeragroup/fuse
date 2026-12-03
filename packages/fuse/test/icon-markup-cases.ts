import { createElement } from "react";
import type { ReactElement } from "react";

import { BESPOKE_ICON_NAMES, LOGO_NAMES, PHOSPHOR_ICON_NAMES } from "@elmeragroup/fuse-core/icons/roster";
import { BRANDS } from "@elmeragroup/fuse-core/theme/theme-input";

import { Emoji } from "../src/emoji";
import * as IconExports from "../src/icons";
import { FkasMeter } from "../src/illustrations";

/**
 * Every published icon, logo, emoji and illustration export in the props a caller passes, named
 * for its case. `fixtures/icon-markup-oracle/` holds their `renderToStaticMarkup` from before
 * the artwork moved into core's data, and `markup-oracle.test.ts` holds today's output to it.
 *
 * @returns Each case's name and element.
 */
export function iconMarkupCases(): ReadonlyArray<readonly [string, ReactElement]> {
  // A plain object, so a roster name indexes it with each export's own type.
  const Icons = { ...IconExports };
  const cases: Array<readonly [string, ReactElement]> = [];
  for (const name of PHOSPHOR_ICON_NAMES) {
    const icon = Icons[name];
    cases.push([`${name} default`, createElement(icon)]);
    for (const weight of ["regular", "bold", "fill"] as const) {
      cases.push([`${name} ${weight}`, createElement(icon, { weight })]);
    }
    cases.push([`${name} titled`, createElement(icon, { title: name })]);
    cases.push([`${name} mirrored`, createElement(icon, { mirrored: true })]);
    cases.push([`${name} sized`, createElement(icon, { size: 20, color: "#123456", className: "size-5" })]);
    cases.push([`${name} children`, createElement(icon, {}, createElement("desc", { key: "d" }, "Extra"))]);
  }
  for (const name of BESPOKE_ICON_NAMES) {
    const icon = Icons[name];
    cases.push([`${name} default`, createElement(icon)]);
    cases.push([`${name} titled`, createElement(icon, { title: name, className: "size-6" })]);
  }
  for (const name of LOGO_NAMES) {
    const logo = Icons[name];
    for (const variant of ["full", "mark"] as const) {
      cases.push([`${name} ${variant}`, createElement(logo, { variant })]);
      cases.push([`${name} ${variant} titled`, createElement(logo, { variant, title: name })]);
    }
  }
  for (const brand of Object.values(BRANDS).map(({ code }) => code)) {
    for (const variant of ["full", "mark"] as const) {
      cases.push([`BrandLogo ${brand} ${variant}`, createElement(Icons.BrandLogo, { brand, variant })]);
    }
  }
  for (const [name, face] of Object.entries(Emoji)) {
    cases.push([`${name} default`, createElement(face)]);
    cases.push([`${name} labeled`, createElement(face, { label: name, className: "size-5" })]);
  }
  cases.push(["FkasMeter default", createElement(FkasMeter)]);
  cases.push(["FkasMeter titled", createElement(FkasMeter, { title: "Meter" })]);
  return cases;
}
