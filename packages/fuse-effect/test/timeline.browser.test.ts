import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";
import { describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { LocaleProvider } from "../src/locale-provider";
import { Timeline } from "../src/timeline";
import type { TimelineIndicatorSize, TimelineParts } from "../src/timeline";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's timeline.browser.test.tsx: the list states its `list`
// role and each item is a `listitem`; `current` sets `aria-current="step"` unless the item sets its
// own; `complete`, `upcoming` and `error` start the item with hidden text in the reader's locale,
// which `statusLabel` replaces and an empty one removes; the rail is hidden from assistive
// technology; the title is a level-3 heading unless its tag says otherwise; and the time writes the
// date as given. Oracle: the `timeline.*` rows of en-US and nb-NO, written out here.

const Locale = Schema.Literals(["en-US", "nb-NO"]);

const OrderTimeline = Html.component({
  name: "TimelineTest",
  props: Schema.Struct({ provider: Locale }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: h.props.provider },
      view: () =>
        Timeline(h, {
          layout: "vertical",
          indicatorSize: "md",
          view: (list) =>
            list
              .root(h.ol.attr("aria-label", "Order"))
              .children(
                list
                  .item(h.li, { status: "complete" })
                  .children(
                    list.indicator(h.div),
                    list.content(h.div).children(list.title(h.h3).children("Ordered"))
                  ),
                list
                  .item(h.li, { status: "current" })
                  .children(
                    list.indicator(h.div),
                    list.content(h.div).children(list.title(h.h4).children("Shipped"))
                  ),
                list
                  .item(h.li.attr("aria-current", "false"), { status: "current" })
                  .children(list.content(h.div).children("Overridden")),
                list
                  .item(h.li, { status: "error", statusLabel: "Delivery failed:" })
                  .children(
                    list.indicator(h.div, { empty: true }),
                    list
                      .content(h.div)
                      .children(list.time(h.time, { date: "2026-10-05" }).children("5 October"))
                  ),
                list
                  .item(h.li, { status: "upcoming", statusLabel: "" })
                  .children(
                    list.indicator(h.div, { children: list.mark(h.span).children("A") }),
                    list.content(h.div).children("Delivered")
                  )
              ),
        }),
    }),
});

const mount = (provider: typeof Locale.Type) =>
  mountEffect((container, key) => BrowserHost.mount(OrderTimeline, { provider }, container, { key }));

describe("Timeline", () => {
  it("draws an ordered list of items with the status text in the provider's locale", async () => {
    const { host } = mount("en-US");
    const list = page.getByRole("list", { name: "Order" });
    await expect.element(list).toHaveAttribute("role", "list");
    const items = page.getByRole("listitem").elements();
    expect(items.map((item) => item.getAttribute("data-status"))).toEqual([
      "complete",
      "current",
      "current",
      "error",
      "upcoming",
    ]);
    expect(items[0]?.firstElementChild?.textContent).toBe("Completed ");
    // Visually hidden: taken out of the flow and clipped away.
    const hidden = items[0]?.firstElementChild;
    if (!(hidden instanceof HTMLElement)) throw new Error("Expected the status text");
    expect([getComputedStyle(hidden).position, getComputedStyle(hidden).overflow]).toEqual([
      "absolute",
      "hidden",
    ]);
    await assertNoAxeViolations(host);
  });

  it("reads the status text in the nearest LocaleProvider's locale", async () => {
    mount("nb-NO");
    await expect.element(page.getByRole("list", { name: "Order" })).toBeVisible();
    expect(page.getByRole("listitem").elements()[0]?.firstElementChild?.textContent).toBe("Fullført ");
  });

  it("marks the current item as the current step unless it sets its own aria-current", async () => {
    mount("en-US");
    await expect.element(page.getByRole("list", { name: "Order" })).toBeVisible();
    const items = page.getByRole("listitem").elements();
    expect(items[1]?.getAttribute("aria-current")).toBe("step");
    expect(items[2]?.getAttribute("aria-current")).toBe("false");
    // `current` adds no text, so the item starts with its own parts.
    expect(items[1]?.firstElementChild?.getAttribute("data-slot")).toBe("timeline-indicator");
  });

  it("replaces the status text with statusLabel, and an empty one removes it", async () => {
    mount("en-US");
    await expect.element(page.getByRole("list", { name: "Order" })).toBeVisible();
    const items = page.getByRole("listitem").elements();
    expect(items[3]?.firstElementChild?.textContent).toBe("Delivery failed: ");
    expect(items[4]?.firstElementChild?.getAttribute("data-slot")).toBe("timeline-indicator");
  });

  it("hides the rail, draws the default, custom and empty lanes, and names the title's level by its tag", async () => {
    mount("en-US");
    await expect.element(page.getByRole("list", { name: "Order" })).toBeVisible();
    const lanes = [...document.querySelectorAll('[data-slot="timeline-lane"]')];
    expect(lanes.map((lane) => lane.firstElementChild?.getAttribute("data-mark") ?? "none")).toEqual([
      "default",
      "default",
      "none",
      "custom",
    ]);
    for (const indicator of document.querySelectorAll('[data-slot="timeline-indicator"]'))
      expect(indicator.getAttribute("aria-hidden")).toBe("true");
    await expect.element(page.getByRole("heading", { level: 3, name: "Ordered" })).toBeVisible();
    await expect.element(page.getByRole("heading", { level: 4, name: "Shipped" })).toBeVisible();
  });

  it("writes the time's date as its datetime", async () => {
    mount("en-US");
    await expect.element(page.getByText("5 October")).toHaveAttribute("datetime", "2026-10-05");
  });
});

// Expectations come from React Fuse's "Timeline geometry" suite in timeline.browser.test.tsx and
// its `leadOf`: a one-line badge, or a Time or Description that leads, centers on the mark; a
// hidden, all-hidden or empty Badges row takes no room; a wrapping label grows its own box and row
// and leaves the mark on its first line; and the mark and inner dot sit on whole pixels at
// fractional root font sizes. Oracle: the recipe's stated geometry, which React Fuse's tests assert.

/** Chromium's layout unit, the finest step a box's position takes. */
const LAYOUT_UNIT = 1 / 64;

/** Within half a pixel, React Fuse's rail tolerance. */
const TOLERANCE = 0.5;

const ADDRESS = "meter-reading-confirmations@grid-company.example";

type Parts = TimelineParts<never>;
type Contents = (list: Parts) => ReadonlyArray<View.Content<never, never>>;

const Scenario = Schema.Literals(["badges", "alternate", "marks"]);

/** Each scenario's Items' contents, drawn after a default indicator. */
const scenarios = (h: Html.H<never>) =>
  ({
    badges: [
      (list) => [
        list
          .badges(h.div.class("gap-2"))
          .children(
            list.badge(h.span).children("Start product"),
            list.badge(h.span, { size: "sm" }).children("Spot")
          ),
        list.title(h.h3).children("Fixed price"),
      ],
      (list) => [
        list.badges(h.div.attr("hidden", "")).children(list.badge(h.span).children("Spot")),
        list.time(h.time, { date: "2026-04-14" }).children("14 April 2026"),
        list.title(h.h3).children("Fixed price"),
      ],
      (list) => [
        list.badges(h.div).children(list.badge(h.span, { hidden: true }).children("Spot")),
        list.time(h.time, { date: "2026-04-15" }).children("15 April 2026"),
        list.title(h.h3).children("Fixed price"),
      ],
      (list) => [list.badges(h.div), list.description(h.div).children(ADDRESS)],
      (list) => [
        list.badges(h.div),
        list.time(h.time, { date: "2026-04-16" }).children("16 April 2026"),
        list.badges(h.div).children(list.badge(h.span).children("Spot")),
        list.title(h.h3).children("Fixed price"),
      ],
      (list) => [
        list
          .badges(h.div.attr("style", "max-width: 80px"))
          .children(list.badge(h.span).children("Waiting for supplier confirmation")),
        list.title(h.h3).children("Fixed price"),
      ],
      (list) => [
        list
          .badges(h.div)
          .children(
            list.badge(h.span).children("Spot"),
            list.badge(h.span.attr("style", "max-width: 80px")).children("Waiting for supplier confirmation")
          ),
        list.title(h.h3).children("Fixed price"),
      ],
      (list) => [
        list.title(h.h3.attr("hidden", "")).children("Product selected"),
        list.time(h.time, { date: "2026-12-11" }).children("Effective 11 December"),
      ],
      (list) => [
        list
          .badges(h.div)
          .children(
            list.badge(h.span, { size: "lg" }).children("Start product"),
            list.badge(h.span).children("Spot")
          ),
        list.title(h.h3).children("Fixed price"),
      ],
      (list) => [
        list.badges(h.div).children(list.badge(h.span.attr("hidden", "")).children("Spot")),
        list.title(h.h3).children("Fixed price"),
      ],
    ],
    alternate: ["Bulk", "Main fund"].map((label) => (list: Parts) => [
      list.badges(h.div).children(list.badge(h.span).children(label)),
      list.title(h.h3).children("Fixed price"),
    ]),
  }) satisfies Record<"badges" | "alternate", ReadonlyArray<Contents>>;

/** A list of events whose items are all `current`, at each lane size React Fuse's geometry test stages. */
const marks = (h: Html.H<never>, indicatorSize: TimelineIndicatorSize) =>
  Timeline(h, {
    locale: "en-US",
    key: indicatorSize,
    indicatorSize,
    view: (list) =>
      list.root(h.ol).children(
        ["Order placed", "Meter reading received", "Invoice issued"].map((title) =>
          list
            .item(h.li, { status: "current" })
            .key(title)
            .children(list.indicator(h.div), list.content(h.div).children(list.title(h.h3).children(title)))
        )
      ),
  });

const Badged = Html.component({
  name: "TimelineBadgesTest",
  props: Schema.Struct({ scenario: Scenario }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const { scenario } = h.props;
    if (scenario === "marks")
      return h.div.attr("style", "width: 640px").children(marks(h, "dot"), marks(h, "md"));
    return h.div.attr("style", scenario === "alternate" ? "width: 640px" : "width: 320px").children(
      Timeline(h, {
        locale: "en-US",
        layout: scenario === "alternate" ? "alternate" : "vertical",
        view: (list) =>
          list.root(h.ol).children(
            scenarios(h)[scenario].map((contents, index) =>
              list
                .item(h.li)
                .key(String(index))
                .children(list.indicator(h.div), list.content(h.div).children(...contents(list)))
            )
          ),
      })
    );
  },
});

/** Mounts a scenario in a scope themed fkas/private, so the spacing and type roles resolve. */
async function mountScenario(scenario: typeof Scenario.Type): Promise<HTMLElement[]> {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  mountEffect((container, key) => BrowserHost.mount(Badged, { scenario }, container, { key }), scope);
  await expect.poll(() => scope.querySelectorAll("[data-slot=timeline-item]").length).toBeGreaterThan(0);
  return [...scope.querySelectorAll<HTMLElement>("[data-slot=timeline-item]")];
}

const required = <T>(value: T | null | undefined, what: string): T => {
  if (value === null || value === undefined) throw new Error(`expected ${what}`);
  return value;
};
const box = (element: Element): DOMRect => element.getBoundingClientRect();
const centerY = (rect: DOMRect): number => rect.top + rect.height / 2;
const px = (value: string): number => Number.parseFloat(value);
const partOf = (item: Element, part: string): HTMLElement =>
  required(item.querySelector<HTMLElement>(`[data-timeline-part=${part}]`), `a ${part}`);
const markOf = (item: Element): HTMLElement => partOf(item, "mark");
const contentOf = (item: Element): HTMLElement => partOf(item, "content");
const titleOf = (item: Element): HTMLElement =>
  required(contentOf(item).querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6"), "a title");

/** The part each Item's mark centers on: its first shown badge, its Time or its Description, as React Fuse's `leadOf`. */
const leadOf = (item: Element): HTMLElement => {
  const badge = "[data-slot=timeline-badges]:not([hidden]) [data-slot=timeline-badge]:not([hidden])";
  return required(
    contentOf(item).querySelector<HTMLElement>(`${badge}, time, [data-slot=timeline-description]`),
    "a leading part"
  );
};

/** The box of the first rendered line of an element's text. */
const firstLine = (element: Element): DOMRect => {
  const text = required(document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode(), "text");
  const range = document.createRange();
  range.selectNodeContents(text);
  return required(range.getClientRects()[0], "a rendered line");
};

/** How far a mark's center sits from the middle of a part's first line box. */
const offLine = (item: Element, part: HTMLElement): number =>
  Math.abs(centerY(box(markOf(item))) - (box(part).top + px(getComputedStyle(part).lineHeight) / 2));

describe("Timeline badges", () => {
  it("wraps each badge in a line box, writes its part markers last, hides both for the option and the badge alone for a chained hidden", async () => {
    const items = await mountScenario("badges");
    const [row] = contentOf(required(items[0], "an item")).children;
    expect([row?.getAttribute("data-slot"), row?.getAttribute("data-timeline-part")]).toEqual([
      "timeline-badges",
      "badges",
    ]);
    const lines = [...(row?.children ?? [])];
    expect(lines.map((line) => line.getAttribute("data-slot"))).toEqual([
      "timeline-badge-line",
      "timeline-badge-line",
    ]);
    const badge = required(lines[0]?.firstElementChild, "a badge");
    expect([
      badge.getAttribute("data-slot"),
      badge.getAttribute("data-timeline-part"),
      badge.getAttribute("data-skeleton-part"),
      badge.textContent,
    ]).toEqual(["timeline-badge", "badge", "badge", "Start product"]);
    // React Fuse's `sm` and `default` badges, 20px and 22px tall.
    expect(lines.map((line) => box(required(line.firstElementChild, "a badge")).height)).toEqual([22, 20]);
    const hidden = contentOf(required(items[2], "an item")).querySelector("[data-slot=timeline-badge]");
    expect([hidden?.hasAttribute("hidden"), hidden?.parentElement?.hasAttribute("hidden")]).toEqual([
      true,
      true,
    ]);
    const chained = contentOf(required(items[9], "an item")).querySelector("[data-slot=timeline-badge]");
    expect([chained?.hasAttribute("hidden"), chained?.parentElement?.hasAttribute("hidden")]).toEqual([
      true,
      false,
    ]);
  });

  it("centers each one-line badge, sm and default, on the mark and starts its row at the body's start under a consumer's gap", async () => {
    const [first] = await mountScenario("badges");
    const item = required(first, "an item");
    const mark = centerY(box(markOf(item)));
    // React Fuse's test centers the leading `default` badge; the `sm` one, 2px shorter than the
    // line, centers only through its line box.
    const pills = [...contentOf(item).querySelectorAll("[data-slot=timeline-badge]")].map(box);
    expect(
      pills.map((pill) => Math.abs(centerY(pill) - mark) <= LAYOUT_UNIT),
      "badges on the mark"
    ).toEqual([true, true]);
    expect(pills[0]?.left, "no indent").toBe(box(contentOf(item)).left);
    // The consumer's `gap-2` replaces the row's `gap-1`.
    const row = required(contentOf(item).querySelector("[data-slot=timeline-badges]"), "a row");
    expect(getComputedStyle(row).columnGap).toBe("8px");
  });

  it("centers a leading row with an lg badge on the mark, and the row's default badge on the lg one", async () => {
    const items = await mountScenario("badges");
    const item = required(items[8], "an item");
    const mark = centerY(box(markOf(item)));
    const pills = [...contentOf(item).querySelectorAll("[data-slot=timeline-badge]")].map(box);
    expect(pills.map((pill) => Math.abs(centerY(pill) - mark) <= LAYOUT_UNIT)).toEqual([true, true]);
  });

  it("lets the Time or Description after a hidden, all-hidden or empty Badges row lead, and a Time before a populated row", async () => {
    const items = await mountScenario("badges");
    for (const index of [1, 2, 3, 4, 7]) {
      const item = required(items[index], `item ${String(index)}`);
      const lead = leadOf(item);
      expect(offLine(item, lead), `${String(lead.textContent)}: on the line`).toBeLessThanOrEqual(
        LAYOUT_UNIT
      );
    }
    // The Time before a populated row takes the Title's line.
    const time = required(contentOf(required(items[4], "an item")).querySelector("time"), "a time");
    expect(px(getComputedStyle(time).lineHeight)).toBe(
      px(getComputedStyle(titleOf(required(items[4], "an item"))).lineHeight)
    );
    for (const index of [1, 3]) {
      const row = required(
        contentOf(required(items[index], "an item")).querySelector("[data-slot=timeline-badges]"),
        "a row"
      );
      expect(getComputedStyle(row).display, `item ${String(index)}: the row takes no room`).toBe("none");
    }
  });

  it("wraps a long label inside its badge and its row, above the Title, the mark beside its first line and a short sibling's pill", async () => {
    const items = await mountScenario("badges");
    const [item, shared] = [required(items[5], "an item"), required(items[6], "an item")];
    const label = leadOf(item);
    const row = required(contentOf(item).querySelector("[data-slot=timeline-badges]"), "a row");
    const [pill, title] = [box(label), titleOf(item)];
    expect(
      [
        pill.height > px(getComputedStyle(title).lineHeight),
        pill.right <= box(row).right,
        pill.bottom <= box(title).top,
      ],
      "wraps, inside its row, above the Title"
    ).toEqual([true, true, true]);
    expect(
      Math.abs(centerY(firstLine(label)) - centerY(box(markOf(item)))),
      "the mark beside the first line"
    ).toBeLessThanOrEqual(TOLERANCE);
    const [spot, supplier] = [...contentOf(shared).querySelectorAll("[data-slot=timeline-badge]")].map(box);
    expect(supplier?.top ?? Number.NaN, "both on the first line").toBeLessThan(spot?.bottom ?? Number.NaN);
    expect(supplier?.height ?? 0, "the second wraps").toBeGreaterThan(spot?.height ?? 0);
    expect(
      Math.abs(centerY(required(spot, "a short pill")) - centerY(box(markOf(shared)))),
      "the short pill on the mark"
    ).toBeLessThanOrEqual(LAYOUT_UNIT);
  });

  it("lines the Badges row up with its body's text in a wide alternate list", async () => {
    const [odd, even] = await mountScenario("alternate");
    const [bulk, fund] = ["Bulk", "Main fund"].map((text) =>
      box(page.getByText(text, { exact: true }).element())
    );
    expect(
      [
        bulk?.left === box(contentOf(required(odd, "an item"))).left,
        fund?.right === box(contentOf(required(even, "an item"))).right,
      ],
      "the badges at the start and the end of their bodies"
    ).toEqual([true, true]);
  });
});

describe("Timeline geometry", () => {
  it("puts each vertical mark and inner dot on whole pixels and on its title's line box at fractional roots", async () => {
    const items = await mountScenario("marks");
    expect(items).toHaveLength(6);
    const html = document.documentElement;
    try {
      for (const root of [12, 14, 18, 18.4]) {
        html.style.fontSize = `${String(root)}px`;
        for (const item of items) {
          const title = titleOf(item);
          const halo = required(markOf(item).querySelector('[data-glyph="halo"]'), "a halo");
          const [mark, core] = [box(markOf(item)), box(halo)];
          const offsets = [
            mark.top - box(item).top,
            mark.width / 2,
            core.top - mark.top,
            core.left - mark.left,
          ];
          const label = `${String(root)}px root, ${String(title.textContent)}`;
          expect(
            offsets.filter((at) => !Number.isInteger(at)),
            label
          ).toEqual([]);
          expect(offLine(item, title), `${label}: on the line`).toBeLessThanOrEqual(LAYOUT_UNIT);
        }
      }
    } finally {
      html.style.removeProperty("font-size");
    }
  });
});

/** A 320px flex row of a 120px aside and a plain vertical list whose one title is an unbroken word. */
const AsideRow = Html.component({
  name: "TimelineAsideRowTest",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("data-testid", "row")
      .attr("style", "display: flex; width: 320px")
      .children(
        h.aside.attr("style", "flex: none; width: 120px").children("Filters"),
        Timeline(h, {
          locale: "en-US",
          layout: "vertical",
          view: (list) =>
            list
              .root(h.ol)
              .children(
                list
                  .item(h.li)
                  .children(
                    list.indicator(h.div),
                    list
                      .content(h.div)
                      .children(list.title(h.h3).children("meterreadingconfirmations@gridcompany.example"))
                  )
              ),
        })
      ),
});

describe("Timeline long titles", () => {
  it("breaks an unbroken vertical title inside its row when the list is a flex item beside a fixed aside", async () => {
    mountEffect((container, key) => BrowserHost.mount(AsideRow, {}, container, { key }));
    await expect.element(page.getByRole("heading", { level: 3 })).toBeInTheDocument();
    // Oracle: the row the consumer sized. The list, and the title's every line, end inside it.
    const row = page.getByTestId("row").element();
    expect(box(page.getByRole("list").element()).right).toBeLessThanOrEqual(box(row).right);
    const lines = document.createRange();
    lines.selectNodeContents(page.getByRole("heading", { level: 3 }).element());
    const rects = [...lines.getClientRects()];
    expect(new Set(rects.map((rect) => rect.top)).size).toBeGreaterThan(1);
    expect(Math.max(...rects.map((rect) => rect.right))).toBeLessThanOrEqual(box(row).right);
  });
});
