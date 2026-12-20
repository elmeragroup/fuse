import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Breadcrumb } from "../src/breadcrumb";
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import type { SupportedLocale } from "../src/locale-provider";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's breadcrumb.browser.test.tsx: the current page as a disabled
// current link off the tab order, the ordered list of items and separators, the landmark and
// ellipsis copy in every locale with overrides winning, a separator's own children, and the focus
// ring on a link.

const LANDMARK_COPY = {
  "nb-NO": "Brødsmuler",
  "sv-SE": "Brödsmulor",
  "en-US": "Breadcrumb",
  "fi-FI": "Murupolku",
} as const;
const MORE_COPY = { "nb-NO": "Mer", "sv-SE": "Mer", "en-US": "More", "fi-FI": "Lisää" } as const;
const LOCALES: ReadonlyArray<SupportedLocale> = ["nb-NO", "sv-SE", "en-US", "fi-FI"];

const TrailProps = Schema.Struct({
  provider: Schema.NullOr(SupportedLocaleSchema),
  label: Schema.NullOr(Schema.String),
  ariaLabel: Schema.NullOr(Schema.String),
  ellipsisLabel: Schema.NullOr(Schema.String),
  slash: Schema.Boolean,
});
type TrailOptions = typeof TrailProps.Type;

const DEFAULTS: TrailOptions = {
  provider: null,
  label: null,
  ariaLabel: null,
  ellipsisLabel: null,
  slash: false,
};

const Trail = Html.component({
  name: "Trail",
  props: TrailProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const p = h.props;
    const trail = Breadcrumb(h, {
      label: p.label ?? undefined,
      view: (crumb) =>
        crumb
          .root(p.ariaLabel === null ? h.nav : h.nav.attr("aria-label", p.ariaLabel))
          .children(
            crumb
              .list(h.ol)
              .children(
                crumb.item(h.li).children(crumb.link(h.a.attr("href", "#home")).children("Home")),
                crumb.separator(p.slash ? h.li.children("/") : h.li),
                crumb.item(h.li).children(crumb.ellipsis(h.span, { label: p.ellipsisLabel ?? undefined })),
                crumb.separator(h.li),
                crumb.item(h.li).children(crumb.link(h.a.attr("href", "#orders")).children("Orders")),
                crumb.separator(h.li),
                crumb.item(h.li).children(crumb.page(h.span).children("Invoice 1042"))
              )
          ),
    });
    return h.div.children(
      h.a.attr("href", "#before").children("Before"),
      p.provider === null ? trail : LocaleProvider(h, { props: { locale: p.provider }, view: () => trail })
    );
  },
});

const mount = (options: Partial<TrailOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Trail, { ...DEFAULTS, ...options }, container, { key }));

const named = (role: "link" | "navigation", name: string): HTMLElement => {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`expected ${role} ${name}`);
  return element;
};

describe("Breadcrumb", () => {
  it("exposes the current page as a disabled current link off the tab order, and passes axe", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("link", { name: "Invoice 1042" })).toBeInTheDocument();
    const span = named("link", "Invoice 1042");
    expect(span.tagName).toBe("SPAN");
    expect(span.getAttribute("aria-disabled")).toBe("true");
    expect(span.getAttribute("aria-current")).toBe("page");
    expect(span.getAttribute("data-slot")).toBe("breadcrumb-page");
    expect(span.getAttribute("href")).toBeNull();
    expect(span.tabIndex).toBeLessThan(0);
    await assertNoAxeViolations(host);
  });

  it("draws an ordered list with one li per item and separator, each separator a hidden caret", async () => {
    mount();
    await expect.element(page.getByRole("navigation", { name: "Breadcrumb" })).toBeInTheDocument();
    const nav = named("navigation", "Breadcrumb");
    expect(nav.getAttribute("data-slot")).toBe("breadcrumb");
    expect(named("link", "Home").getAttribute("href")).toBe("#home");
    const list = nav.querySelector("ol");
    if (!(list instanceof HTMLOListElement)) throw new Error("expected ol");
    expect(list.getAttribute("data-slot")).toBe("breadcrumb-list");
    expect([...list.children].map((child) => child.getAttribute("data-slot"))).toEqual([
      "breadcrumb-item",
      "breadcrumb-separator",
      "breadcrumb-item",
      "breadcrumb-separator",
      "breadcrumb-item",
      "breadcrumb-separator",
      "breadcrumb-item",
    ]);
    const separator = list.children.item(1);
    expect(separator?.getAttribute("role")).toBe("presentation");
    expect(separator?.getAttribute("aria-hidden")).toBe("true");
    expect(separator?.querySelector("svg")).not.toBeNull();
  });

  it.each(LOCALES)("names the landmark and the ellipsis from the %s dictionary", async (locale) => {
    mount({ provider: locale });
    await expect
      .element(page.getByRole("navigation", { name: LANDMARK_COPY[locale], exact: true }))
      .toBeInTheDocument();
    expect(page.getByText(MORE_COPY[locale], { exact: true }).element()).toBeTruthy();
  });

  it("lets label and an ellipsis label win over the dictionary, and an aria-label over both", async () => {
    const overrides = mount({ provider: "nb-NO", label: "Trail", ellipsisLabel: "Hidden crumbs" });
    await expect.element(page.getByRole("navigation", { name: "Trail", exact: true })).toBeInTheDocument();
    expect(page.getByRole("navigation", { name: "Brødsmuler", exact: true }).query()).toBeNull();
    expect(page.getByText("Hidden crumbs", { exact: true }).element()).toBeTruthy();
    expect(page.getByText("Mer", { exact: true }).query()).toBeNull();
    await overrides.stop();

    mount({ label: "Trail", ariaLabel: "Invoice trail" });
    await expect
      .element(page.getByRole("navigation", { name: "Invoice trail", exact: true }))
      .toBeInTheDocument();
    expect(page.getByRole("navigation", { name: "Trail", exact: true }).query()).toBeNull();
  });

  it("lets children replace the default separator glyph", async () => {
    mount({ slash: true });
    await expect.element(page.getByText("/", { exact: true })).toBeInTheDocument();
    const slash = page.getByText("/", { exact: true }).element();
    expect(slash.getAttribute("role")).toBe("presentation");
    expect(slash.querySelector("svg")).toBeNull();
  });

  it("moves focus from the link before to the first link with Tab, skipping the page", async () => {
    mount();
    await expect.element(page.getByRole("link", { name: "Before" })).toBeInTheDocument();
    named("link", "Before").focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(named("link", "Home"));
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(named("link", "Orders"));
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).not.toBe(named("link", "Invoice 1042"));
  });
});

const LongTrailProps = Schema.Struct({
  item: Schema.String,
  separator: Schema.String,
  dir: Schema.Literals(["ltr", "rtl"]),
  long: Schema.Boolean,
});

/** React Fuse's long trail: five linked items and the page, a separator after each link. */
const LongTrail = Html.component({
  name: "LongTrail",
  props: LongTrailProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const p = h.props;
    return h.div
      .attr("dir", p.dir)
      .attr("data-testid", "frame")
      .children(
        Breadcrumb(h, {
          view: (crumb) =>
            crumb
              .root(h.nav)
              .children(
                crumb
                  .list(h.ol)
                  .children(
                    ...["Home", "Customers", "Nordic region", "Invoices", "Archive"].flatMap((label) => [
                      crumb
                        .item(h.li.class(p.item))
                        .children(
                          crumb
                            .link(h.a.attr("href", `#${label}`))
                            .children(
                              p.long && label === "Customers"
                                ? "Customers of the Nordic region with a long name"
                                : label
                            )
                        ),
                      crumb.separator(h.li.class(p.separator)),
                    ]),
                    crumb.item(h.li.class(p.item)).children(crumb.page(h.span).children("Invoice 1042"))
                  )
              ),
        })
      );
  },
});

/**
 * The classes a Tailwind host emits for a consumer, which the standalone sheet leaves out. They are
 * unlayered and come after the Fuse sheet, as the standalone sheet's own utilities are, so only
 * specificity decides between them and a Fuse rule.
 */
function addConsumerClasses(): void {
  const style = document.createElement("style");
  style.textContent =
    ".me-2 { margin-inline-end: 0.5rem } .mx-2 { margin-inline: 0.5rem } .m-2 { margin: 0.5rem } .max-w-40 { max-width: 10rem } .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }";
  document.head.append(style);
  onTestFinished(() => {
    style.remove();
  });
}

describe("Breadcrumb that wraps", () => {
  // Oracle: a separator reads as the end of the entry before it, so it shares that entry's line at
  // every width the trail wraps at, and no line starts with a separator, as in React Fuse's suite.
  // A consumer's margin class on an item or a separator leaves the pair whole, and a consumer's
  // width class on an item caps it.
  it.each([
    { text: "16px", dir: "ltr", margin: "no class", item: "", separator: "", long: false },
    { text: "16px", dir: "rtl", margin: "no class", item: "", separator: "", long: false },
    { text: "32px", dir: "ltr", margin: "no class", item: "", separator: "", long: false },
    { text: "32px", dir: "rtl", margin: "no class", item: "", separator: "", long: false },
    { text: "16px", dir: "ltr", margin: "item me-2", item: "me-2", separator: "", long: false },
    { text: "16px", dir: "rtl", margin: "item m-2", item: "m-2", separator: "", long: false },
    { text: "16px", dir: "ltr", margin: "separator mx-2", item: "", separator: "mx-2", long: false },
    { text: "16px", dir: "rtl", margin: "separator m-2", item: "", separator: "m-2", long: false },
    {
      text: "16px",
      dir: "ltr",
      margin: "item max-w-40 truncate",
      item: "max-w-40 truncate",
      separator: "",
      long: true,
    },
  ] as const)(
    "keeps each separator on the line of the item before it, and off it, at a $text root, $dir, $margin",
    async ({ text, dir, item, separator, long }) => {
      addConsumerClasses();
      document.documentElement.style.fontSize = text;
      onTestFinished(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      mountEffect((container, key) =>
        BrowserHost.mount(LongTrail, { item, separator, dir, long }, container, { key })
      );
      await expect.element(page.getByTestId("frame")).toBeInTheDocument();
      const frame = page.getByTestId("frame").element();
      if (!(frame instanceof HTMLElement)) throw new Error("expected frame");
      const list = frame.querySelector("ol");
      if (!(list instanceof HTMLOListElement)) throw new Error("expected ol");
      const entries = [...list.children];
      const lines = new Set<number>();
      for (let width = 120; width <= 720; width += 2) {
        frame.style.width = `${width}px`;
        entries.forEach((entry, index) => {
          if (entry.getAttribute("data-slot") !== "breadcrumb-separator") {
            // Oracle: the consumer's own `max-w-40`, which the item's computed maximum reads.
            if (long) {
              const { maxWidth } = getComputedStyle(entry);
              expect(maxWidth, `item ${index}`).toBe("160px");
              expect(entry.getBoundingClientRect().width, `item ${index} at ${width}px`).toBeLessThanOrEqual(
                Number.parseFloat(maxWidth) + 0.5
              );
            }
            return;
          }
          // The consumer's width class replaces the item's room, so the separator keeps its line only
          // where the list holds the item's maximum and the 2rem room beside it.
          const capped = entries[index - 1];
          if (
            long &&
            capped !== undefined &&
            list.clientWidth <
              Number.parseFloat(getComputedStyle(capped).maxWidth) +
                2 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
          ) {
            return;
          }
          const before = entries[index - 1]?.getBoundingClientRect();
          expect(before, `separator ${index}`).toBeDefined();
          const mark = entry.getBoundingClientRect();
          const center = mark.top + mark.height / 2;
          lines.add(Math.round(center));
          // The lines of a wrapped flex row do not overlap, so a separator on the next line centers
          // below the item's bottom.
          expect(center, `separator ${index} at ${width}px`).toBeGreaterThan(before?.top ?? Number.NaN);
          expect(center, `separator ${index} at ${width}px`).toBeLessThan(before?.bottom ?? Number.NaN);
          // The separator is drawn beside the item, never over it.
          const beside =
            before !== undefined && (mark.left >= before.right - 0.5 || mark.right <= before.left + 0.5);
          expect(beside, `separator ${index} over its item at ${width}px`).toBe(true);
        });
      }
      // The sweep reaches widths where the trail wraps.
      expect(lines.size).toBeGreaterThan(2);
    }
  );
});
