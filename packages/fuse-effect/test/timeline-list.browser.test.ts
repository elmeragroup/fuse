import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { LocaleProvider } from "../src/locale-provider";
import { TimelineList } from "../src/timeline-list";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's timeline.browser.test.tsx: the list states its `list`
// role and each item is a `listitem`; `current` sets `aria-current="step"` unless the item sets its
// own; `complete`, `upcoming` and `error` start the item with hidden text in the reader's locale,
// which `statusLabel` replaces and an empty one removes; the rail is hidden from assistive
// technology; the title is a level-3 heading unless its tag says otherwise; and the time writes the
// date as given. Oracle: the `timeline.*` rows of en-US and nb-NO, written out here.

const Locale = Schema.Literals(["en-US", "nb-NO"]);

const Timeline = Html.component({
  name: "TimelineListTest",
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
        TimelineList(h, {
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
                    list.indicator(h.div).children(list.mark(h.span).children("A")),
                    list.content(h.div).children("Delivered")
                  )
              ),
        }),
    }),
});

const mount = (provider: typeof Locale.Type) =>
  mountEffect((container, key) => BrowserHost.mount(Timeline, { provider }, container, { key }));

describe("TimelineList", () => {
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
