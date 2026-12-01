/**
 * The class a rule is written for. Unit under test: `classWrittenFor`, which names the utility the
 * capture's coverage ledger and `unmatched` lists count. Oracle: the class each rule's own
 * Tailwind utility carries, read by hand off selectors copied from Tailwind's output. Each shape
 * appears as Tailwind 4.3.3 writes it and as 4.3.5 writes it, and both must name the same utility.
 * The Fuse sheet holds no group plus peer, group around an arbitrary child variant, arbitrary group
 * variant or arbitrary variant that wraps its own class in a `:where()`, so those come from the
 * Tailwind CLI's output for `group-hover:peer-checked:underline`, `[&>.sr-only]:group-hover:w-auto`,
 * `group-[.selected]:underline` and `[:where(&).selected>span]:underline`.
 */
import { describe, expect, it } from "vitest";

import { classWrittenFor } from "./winners.ts";

describe("classWrittenFor", () => {
  it.each<readonly [string, string, string, string]>([
    [
      "a group variant",
      String.raw`.group-has-data-horizontal\/field\:text-balance:is(:where(.group\/field):has(:where([data-orientation="horizontal"])) *)`,
      String.raw`:is(:where(.group\/field):has(:where([data-orientation="horizontal"])) .group-has-data-horizontal\/field\:text-balance)`,
      "group-has-data-horizontal/field:text-balance",
    ],
    [
      "two stacked peer variants",
      String.raw`.forced-colors\:peer-data-active\/menu-button\:peer-not-disabled-state\/menu-button\:forced-color-adjust-none:is(:is(:where(.peer\/menu-button):where([data-state="active"]),:where(.peer\/menu-button):where([data-active]:not([data-active="false"])))~*):is(:where(.peer\/menu-button):not(:where([data-disabled]:not([data-disabled="false"]),:disabled,[aria-disabled="true"]))~*)`,
      String.raw`:is(:where(.peer\/menu-button):not(:where([data-disabled]:not([data-disabled="false"]),:disabled,[aria-disabled="true"]))~:is(:is(:where(.peer\/menu-button):where([data-state="active"]),:where(.peer\/menu-button):where([data-active]:not([data-active="false"])))~.forced-colors\:peer-data-active\/menu-button\:peer-not-disabled-state\/menu-button\:forced-color-adjust-none))`,
      "forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:forced-color-adjust-none",
    ],
    [
      "a group variant stacked on a peer variant",
      String.raw`.group-hover\:peer-checked\:underline:is(:where(.group):hover *):is(:where(.peer):checked ~ *)`,
      String.raw`:is(:where(.peer):checked ~ :is(:where(.group):hover .group-hover\:peer-checked\:underline))`,
      "group-hover:peer-checked:underline",
    ],
    [
      "an in-data variant around a group variant",
      String.raw`:where([data-slot="sidebar-inner"]) .in-data-\[slot\=sidebar-inner\]\:group-data-\[variant\=floating\]\:top-\[calc\(var\(--surface-pad-sm\)\+var\(--group-label-h\)\/2-var\(--group-action-size\)\/2\)\]:is(:where(.group)[data-variant="floating"] *)`,
      String.raw`:is(:where(.group)[data-variant="floating"] :is(:where([data-slot="sidebar-inner"]) .in-data-\[slot\=sidebar-inner\]\:group-data-\[variant\=floating\]\:top-\[calc\(var\(--surface-pad-sm\)\+var\(--group-label-h\)\/2-var\(--group-action-size\)\/2\)\]))`,
      "in-data-[slot=sidebar-inner]:group-data-[variant=floating]:top-[calc(var(--surface-pad-sm)+var(--group-label-h)/2-var(--group-action-size)/2)]",
    ],
    [
      "a group variant inside a :where() wrapper",
      String.raw`:where(.group-data-\[variant\=line\]\/tabs-list\:\[\:where\(\&\)\]\:rounded-md:is(:where(.group\/tabs-list)[data-variant="line"] *))`,
      String.raw`:where(:is(:where(.group\/tabs-list)[data-variant="line"] .group-data-\[variant\=line\]\/tabs-list\:\[\:where\(\&\)\]\:rounded-md))`,
      "group-data-[variant=line]/tabs-list:[:where(&)]:rounded-md",
    ],
    [
      "a group variant on a pseudo-element",
      String.raw`.group-data-\[collapsible\=offcanvas\]\:after\:left-full:is(:where(.group)[data-collapsible="offcanvas"] *):after`,
      String.raw`:is(:where(.group)[data-collapsible="offcanvas"] .group-data-\[collapsible\=offcanvas\]\:after\:left-full)::after`,
      "group-data-[collapsible=offcanvas]:after:left-full",
    ],
    [
      "a group variant that styles a descendant",
      String.raw`.group-data-\[orientation\=vertical\]\/attachment\:\[\&_svg\:not\(\[class\*\=\'size-\'\]\)\]\:size-6:is(:where(.group\/attachment)[data-orientation="vertical"] *) svg:not([class*="size-"])`,
      String.raw`:is(:where(.group\/attachment)[data-orientation="vertical"] .group-data-\[orientation\=vertical\]\/attachment\:\[\&_svg\:not\(\[class\*\=\'size-\'\]\)\]\:size-6) svg:not([class*="size-"])`,
      "group-data-[orientation=vertical]/attachment:[&_svg:not([class*='size-'])]:size-6",
    ],
    [
      "a group variant around a child variant",
      String.raw`.\[\&\>\.sr-only\]\:group-hover\:w-auto > .sr-only:is(:where(.group):hover *)`,
      String.raw`:is(:where(.group):hover :is(.\[\&\>\.sr-only\]\:group-hover\:w-auto > .sr-only))`,
      "[&>.sr-only]:group-hover:w-auto",
    ],
    [
      "an arbitrary group variant",
      String.raw`.group-\[\.selected\]\:underline:is(:where(.group):is(.selected) *)`,
      String.raw`:is(:where(.group):is(.selected) .group-\[\.selected\]\:underline)`,
      "group-[.selected]:underline",
    ],
  ])("names the utility of %s", (_variant, tailwind433, tailwind435, utility) => {
    expect([classWrittenFor(tailwind433), classWrittenFor(tailwind435)]).toEqual([utility, utility]);
  });

  it.each<readonly [string, string, string]>([
    [
      "a child variant, not the child's class",
      String.raw`.\[\&\>\.sr-only\]\:w-auto > .sr-only`,
      "[&>.sr-only]:w-auto",
    ],
    [
      "a utility the whole selector of which a :where() wraps",
      String.raw`:where(.space-y-3 > :not(:last-child))`,
      "space-y-3",
    ],
    [
      "an arbitrary variant that wraps its own class in a :where()",
      String.raw`:where(.\[\:where\(\&\)\.selected\>span\]\:underline).selected > span`,
      "[:where(&).selected>span]:underline",
    ],
    ["a class after an escape that ends in a space", String.raw`.\32 xl\:p-4`, "2xl:p-4"],
  ])("names %s", (_case, selector, utility) => {
    expect(classWrittenFor(selector)).toBe(utility);
  });

  it("names nothing for a selector without a class", () => {
    expect(classWrittenFor('[data-slot="frame"] > *')).toBeUndefined();
  });
});
