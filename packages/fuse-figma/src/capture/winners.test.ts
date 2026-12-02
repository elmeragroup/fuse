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

import type { RawProperty, RawRule, RecordedRule } from "./winners.ts";
import { classWrittenFor, owningClass, resolveWinners } from "./winners.ts";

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

describe("owningClass", () => {
  // Unit under test: the class a rule is credited to and the element that carries it. Oracle: the
  // element whose `class` attribute holds the rule's own utility, read off the hand-written path.
  const rule = (selector: string): RecordedRule => ({
    source: "fuse",
    layer: "utilities",
    selector,
    specificity: [0, 2, 0],
    properties: [],
  });

  it.each<readonly [string, string, readonly (readonly string[])[], string, number]>([
    [
      "a child variant to the parent that carries it, not to the child's class",
      String.raw`.\[\&\>\.sr-only\]\:w-auto > .sr-only`,
      [
        ["pointer-events-none", "sr-only"],
        ["flex-col", "[&>.sr-only]:w-auto"],
      ],
      "[&>.sr-only]:w-auto",
      1,
    ],
    [
      "a selector of no variant to the element's own class, not to an ancestor's context class",
      ".dark .foo",
      [["foo"], ["dark"]],
      "foo",
      0,
    ],
    [
      "a merged list to the element's own class, not to an ancestor's child variant",
      String.raw`:where(.\[\:where\(\&\)\>\.child\]\:underline) > .child, .underline`,
      [["child", "underline"], ["[:where(&)>.child]:underline"]],
      "underline",
      0,
    ],
    [
      "a variant naming a context class with a colon to the element, not to the ancestor's context",
      String.raw`:where(:is(.hover\:block)) .in-\[\.hover\\\:block\]\:underline`,
      [[String.raw`in-[.hover\:block]:underline`], ["hover:block"]],
      String.raw`in-[.hover\:block]:underline`,
      0,
    ],
    [
      "a child variant whose selector also names a context class with a colon to the parent's utility, not to its group",
      String.raw`:is(:where(.group)[data-open] :is(.\[\&\>span\:not\(\.hover\\\:block\)\]\:group-data-open\:underline > span:not(.hover\:block)))`,
      [[], ["group", String.raw`[&>span:not(.hover\:block)]:group-data-open:underline`]],
      String.raw`[&>span:not(.hover\:block)]:group-data-open:underline`,
      1,
    ],
    [
      "a sibling variant to the element's own class, not to an ancestor that carries the utility",
      String.raw`.\[\&\+\.child\]\:underline + .child`,
      [["child"], ["[&+.child]:underline"]],
      "child",
      0,
    ],
    [
      "a sibling variant under a group variant to the element's own class, not to an ancestor that carries the utility",
      String.raw`:is(:where(.group)[data-open] :is(.\[\&\+\.child\]\:group-data-open\:underline + .child))`,
      [["child"], ["group", "[&+.child]:group-data-open:underline"]],
      "child",
      0,
    ],
  ])("credits %s", (_case, selector, classes, className, owner) => {
    expect(owningClass(rule(selector), classes)).toEqual({ className, owner });
  });
});

describe("resolveWinners", () => {
  // Unit under test: the winners `resolveWinners` gives an element, in the order the capture records
  // them. Oracle: the winners written by hand from CSS Cascade 5 §6, the later of two declarations
  // winning within a rule, listed in cascade order with one user-agent rule's winners by property
  // name, as #1266 asks. The first case is the reorder #1266 names from Chromium da1e2b2, the outline
  // longhands reversed. The `cursor` case is a synthetic check of one rule that declares a property
  // twice, not a reproduction of Chromium 7b44fb8, whose duplicate sat in a nested `@supports` block
  // that DevTools reports as a match of its own, which the capture keeps apart. Each listing of a case
  // must record the same winners. One listing of `cursor` holds one property object twice, which
  // stays two declarations, the later winning.
  const declaration = (
    name: string,
    value: string,
    longhands: readonly string[] = [name],
    important = false
  ): RawProperty => ({ name, value, important, longhands });
  const rule = (
    source: RawRule["source"],
    selector: string,
    properties: readonly RawProperty[]
  ): RawRule => ({ source, layer: "", selector, specificity: [0, 0, 1], properties });
  const userAgent = (properties: readonly RawProperty[]): RawRule => rule("user-agent", "button", properties);
  const recorded = (rules: readonly RawRule[]) => {
    const winners = resolveWinners(rules);
    return winners instanceof Error
      ? winners
      : winners.map(({ rule: { selector }, property, longhands }) => [
          selector,
          property.name,
          property.value,
          property.important,
          longhands,
        ]);
  };
  const outlineColor = declaration("outline-color", "-webkit-focus-ring-color");
  const outlineStyle = declaration("outline-style", "auto");
  const outlineWidth = declaration("outline-width", "1px");
  const textAlign = declaration("text-align", "center");
  const whiteSpace = declaration("white-space", "pre-wrap", ["white-space-collapse", "text-wrap-mode"]);
  const textWrapMode = declaration("text-wrap-mode", "nowrap");
  const cursor = declaration("cursor", "default");

  it.each<readonly [string, readonly (readonly RawRule[])[], readonly unknown[]]>([
    [
      "the outline longhands, whichever end Chromium lists first",
      [
        [userAgent([outlineColor, outlineStyle, outlineWidth])],
        [userAgent([outlineWidth, outlineStyle, outlineColor])],
      ],
      [
        ["button", "outline-color", "-webkit-focus-ring-color", false, ["outline-color"]],
        ["button", "outline-style", "auto", false, ["outline-style"]],
        ["button", "outline-width", "1px", false, ["outline-width"]],
      ],
    ],
    [
      "one cursor, whether one rule declares it twice or once",
      [
        [userAgent([declaration("cursor", "default"), textAlign, declaration("cursor", "default")])],
        [userAgent([cursor, textAlign, cursor])],
        [userAgent([textAlign, declaration("cursor", "default")])],
      ],
      [
        ["button", "cursor", "default", false, ["cursor"]],
        ["button", "text-align", "center", false, ["text-align"]],
      ],
    ],
    [
      "a shorthand that a later longhand of its rule partly overrides, the override first by name",
      [[userAgent([whiteSpace, textWrapMode])]],
      [
        ["button", "text-wrap-mode", "nowrap", false, ["text-wrap-mode"]],
        ["button", "white-space", "pre-wrap", false, ["white-space-collapse"]],
      ],
    ],
    [
      "two user-agent rules in their order, the later taking the property both declare, though the earlier's winner sorts last by name",
      [
        [
          rule("user-agent", "button", [declaration("color", "buttontext"), declaration("z-index", "1")]),
          rule("user-agent", "input", [
            declaration("align-content", "center"),
            declaration("color", "fieldtext"),
          ]),
        ],
      ],
      [
        ["button", "z-index", "1", false, ["z-index"]],
        ["input", "align-content", "center", false, ["align-content"]],
        ["input", "color", "fieldtext", false, ["color"]],
      ],
    ],
    [
      "each rule in cascade order, the later of two declarations of one longhand winning though its name sorts first, and authored order kept",
      [
        [
          userAgent([
            declaration("overflow-x", "clip"),
            declaration("min-width", "0px"),
            declaration("display", "none", ["display"], true),
            declaration("min-inline-size", "auto", ["min-width"]),
            declaration("display", "block"),
            textAlign,
          ]),
          rule("fuse", ".b", [declaration("z-index", "1"), declaration("color", "red")]),
          rule("inline", "", [declaration("text-align", "start"), declaration("opacity", "1")]),
        ],
        [
          userAgent([
            declaration("display", "block"),
            textAlign,
            declaration("min-width", "0px"),
            declaration("min-inline-size", "auto", ["min-width"]),
            declaration("display", "none", ["display"], true),
            declaration("overflow-x", "clip"),
          ]),
          rule("fuse", ".b", [declaration("z-index", "1"), declaration("color", "red")]),
          rule("inline", "", [declaration("text-align", "start"), declaration("opacity", "1")]),
        ],
      ],
      [
        ["button", "min-inline-size", "auto", false, ["min-width"]],
        ["button", "overflow-x", "clip", false, ["overflow-x"]],
        [".b", "z-index", "1", false, ["z-index"]],
        [".b", "color", "red", false, ["color"]],
        ["", "text-align", "start", false, ["text-align"]],
        ["", "opacity", "1", false, ["opacity"]],
        ["button", "display", "none", true, ["display"]],
      ],
    ],
  ])("records %s", (_case, listings, expected) => {
    for (const rules of listings) {
      expect(recorded(rules)).toEqual(expected);
    }
  });
});
