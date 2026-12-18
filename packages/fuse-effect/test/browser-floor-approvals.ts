/**
 * The approved uses of CSS features above this package's browser floor in `dist/styles.css` and
 * `dist/chart.css`, which `browser-floor.test.ts` holds the sheets to. The sheets come from the same
 * recipes and the same chart sheet as Fuse's, so the list takes Fuse's approvals of both, its
 * forced-highlight ones included, leaves out the ones `LEFT_OUT` names, and adds this sheet's own. Fuse's
 * `browser-floor-approvals.ts` says what each field means and how to approve a new use. An entry
 * that matches no use fails the gate, so a shared approval that stops applying here goes into
 * `LEFT_OUT`, with the reason.
 */
import type { FloorApproval, FloorEquivalence } from "../../fuse/test/browser-floor";
import {
  BROWSER_FLOOR_APPROVALS as FUSE_APPROVALS,
  BROWSER_FLOOR_EQUIVALENCES as FUSE_EQUIVALENCES,
} from "../../fuse/test/browser-floor-approvals";
import { FORCED_HIGHLIGHT_APPROVALS } from "../../fuse/test/forced-highlight-approvals";

/** The sheets this package ships as built, both compiled from the sources Fuse's are. */
export const SHIPPED_SHEETS = ["styles.css", "chart.css"] as const;

const SHEETS: ReadonlySet<string> = new Set(SHIPPED_SHEETS);

/** The forgiving-list equivalences, all of them Fuse's. */
export const BROWSER_FLOOR_EQUIVALENCES: readonly FloorEquivalence[] = FUSE_EQUIVALENCES;

/** Fuse's approved uses of `styles.css` that this sheet has no use for, by `where`, and why. */
export const LEFT_OUT: ReadonlyMap<string, string> = new Map([
  [
    "@supports (not ((-webkit-appearance:-apple-pay-button))) or (contain-intrinsic-size:1px)",
    "contain-intrinsic-size ships in every engine at this floor, Safari 17 included.",
  ],
  [
    "@supports (contain-intrinsic-size:1px)",
    "contain-intrinsic-size ships in every engine at this floor, Safari 17 included.",
  ],
]);

const BACKDROP_FILTER =
  "var(--tw-backdrop-blur, ) var(--tw-backdrop-brightness, ) var(--tw-backdrop-contrast, ) var(--tw-backdrop-grayscale, ) var(--tw-backdrop-hue-rotate, ) var(--tw-backdrop-invert, ) var(--tw-backdrop-opacity, ) var(--tw-backdrop-saturate, ) var(--tw-backdrop-sepia, )";

/** This sheet's approved uses. */
export const BROWSER_FLOOR_APPROVALS: readonly FloorApproval[] = [
  ...[...FUSE_APPROVALS, ...FORCED_HIGHLIGHT_APPROVALS].filter(
    (approval) => SHEETS.has(approval.sheet) && !LEFT_OUT.has(approval.where)
  ),
  {
    sheet: "styles.css",
    within: ["@supports ((-webkit-backdrop-filter:var(--tw)) or (backdrop-filter:var(--tw)))"],
    where: ".supports-backdrop-filter\\:backdrop-blur-none",
    property: "backdrop-filter",
    value: BACKDROP_FILTER,
    features: ["css.properties.backdrop-filter"],
    fallback: { kind: "declaration", property: "-webkit-backdrop-filter", value: BACKDROP_FILTER },
    reason:
      "Sheet's scrim with `backdropBlur: false` clears the recipe's blur. The prefixed declaration before it does so in Safari 17.",
  },
];
