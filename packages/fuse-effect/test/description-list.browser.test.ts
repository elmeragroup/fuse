import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { DescriptionList } from "../src/description-list";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's description-list.browser.test.tsx: the heading, the `<dl>`
// and one `<div>` per group in DOM order, attributes through, another heading level keeping the
// list's type, details under their term below `sm`, an inline row shared by its term and details,
// and each list's `dividers` reaching only its own Items. The column arithmetic React Fuse's suite
// checks lives in core's classes, which the parity record compares.

const ROWS = [
  ["Name", "Kari Nordmann"],
  ["Meter point", "7070575000"],
] as const;

const ListProps = Schema.Struct({
  layout: Schema.Literals(["responsive", "inline"]),
  outerDividers: Schema.Boolean,
  nestedDividers: Schema.Boolean,
  level: Schema.Literals(["h2", "h3"]),
});
type ListOptions = typeof ListProps.Type;

const DEFAULTS: ListOptions = {
  layout: "responsive",
  outerDividers: true,
  nestedDividers: true,
  level: "h2",
};

const Customer = Html.component({
  name: "Customer",
  props: ListProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const p = h.props;
    return DescriptionList(h, {
      view: (list) =>
        list.root(h.div.attrs({ id: "customer", "data-track": "profile" })).children(
          list.heading(p.level === "h2" ? h.h2 : h.h3).children("Customer"),
          list.content(h.dl, { layout: p.layout, dividers: p.outerDividers }).children(
            ROWS.map(([term, details]) =>
              list
                .item(h.div.key(term).attr("data-testid", `row-${term}`))
                .children(list.term(h.dt).children(term), list.details(h.dd).children(details))
            ),
            list
              .item(h.div)
              .children(
                list.term(h.dt).children("Nested"),
                list
                  .details(h.dd)
                  .children(
                    list
                      .content(h.dl, { dividers: p.nestedDividers })
                      .children(
                        ["Nested first", "Nested second"].map((term) =>
                          list
                            .item(h.div.key(term))
                            .children(list.term(h.dt).children(term), list.details(h.dd).children("Value"))
                        )
                      )
                  )
              )
          )
        ),
    });
  },
});

const mount = (options: Partial<ListOptions> = {}) =>
  mountEffect((container, key) =>
    BrowserHost.mount(Customer, { ...DEFAULTS, ...options }, container, { key })
  );

const boxOf = (text: string): DOMRect =>
  page.getByText(text, { exact: true }).element().getBoundingClientRect();

/** Whether the Item holding `term` draws its top border. */
const hasRuleAbove = (term: string): boolean => {
  const item = page.getByText(term, { exact: true }).element().parentElement;
  if (!(item instanceof HTMLElement)) throw new Error(`expected the Item of ${term}`);
  return getComputedStyle(item).borderTopStyle !== "none" && getComputedStyle(item).borderTopWidth !== "0px";
};

describe("DescriptionList", () => {
  it("draws a heading, a dl and one div per group holding its term and details, and passes axe", async () => {
    const { host } = mount();
    await expect.element(page.getByRole("heading", { name: "Customer", level: 2 })).toBeInTheDocument();
    const heading = page.getByRole("heading", { name: "Customer" }).element();
    expect(heading.getAttribute("data-slot")).toBe("description-list-heading");
    const root = document.getElementById("customer");
    expect(root?.getAttribute("data-slot")).toBe("description-list");
    expect(root?.getAttribute("data-track")).toBe("profile");
    const content = heading.nextElementSibling;
    if (!(content instanceof HTMLElement)) throw new Error("expected the description list content");
    expect(content.tagName).toBe("DL");
    expect(content.getAttribute("data-layout")).toBe("responsive");
    expect(content.hasAttribute("data-dividers")).toBe(false);
    expect(
      [...content.children]
        .slice(0, 2)
        .map((item) => [...item.children].map((cell) => [cell.tagName, cell.textContent]))
    ).toEqual(
      ROWS.map(([term, details]) => [
        ["DT", term],
        ["DD", details],
      ])
    );
    await assertNoAxeViolations(host);
  });

  it("keeps the level-2 type on another heading level", async () => {
    mount({ level: "h3" });
    await expect.element(page.getByRole("heading", { name: "Customer", level: 3 })).toBeInTheDocument();
    const heading = page.getByRole("heading", { name: "Customer" }).element();
    expect(heading.getAttribute("data-slot")).toBe("description-list-heading");
    expect(getComputedStyle(heading).fontSize).toBe("18px");
  });

  it("stacks each details under its term below sm", async () => {
    await page.viewport(390, 800);
    mount();
    await expect.element(page.getByText("Kari Nordmann")).toBeInTheDocument();
    for (const [term, details] of ROWS) {
      expect(boxOf(details).top, details).toBeGreaterThanOrEqual(boxOf(term).bottom - 1);
      expect(boxOf(details).left, details).toBeCloseTo(boxOf(term).left, 0);
    }
  });

  it("shares each inline row between its term and its details, ends aligned", async () => {
    await page.viewport(390, 800);
    mount({ layout: "inline" });
    await expect.element(page.getByTestId("row-Name")).toHaveTextContent("NameKari Nordmann");
    const row = page.getByTestId("row-Name").element().getBoundingClientRect();
    expect(boxOf("Kari Nordmann").top).toBeCloseTo(boxOf("Name").top, 0);
    expect(boxOf("Kari Nordmann").right).toBeCloseTo(row.right, 0);
  });

  it.each([
    { name: "a default list keeps its rules around a nested list without them", outer: true, nested: false },
    { name: "a list without rules leaves a nested default list its rules", outer: false, nested: true },
  ])("$name", async ({ outer, nested }) => {
    mount({ outerDividers: outer, nestedDividers: nested });
    await expect.element(page.getByText("Nested second")).toBeInTheDocument();
    expect(hasRuleAbove("Meter point"), "outer second Item").toBe(outer);
    expect(hasRuleAbove("Nested second"), "nested second Item").toBe(nested);
  });
});
