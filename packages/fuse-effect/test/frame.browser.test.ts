import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { FrameDescription, FrameFooter, FrameHeader, FramePanel, FrameRoot, FrameTitle } from "../src/frame";
import { TableBody, TableCell, TableRoot, TableRow, VerticalTableBody } from "../src/table";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's frame.browser.test.tsx: the parts render in order with their
// slots, the header and footer are real elements without landmark roles, and a panel drops its
// padding only when a Table element is its only content, blank text aside.

const Frames = Html.component({
  name: "FrameTest",
  props: Schema.Struct({ layout: Schema.Literals(["gutter", "stacked", "flush"]) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const readings = (label: string) =>
      TableRoot(h, { element: h.table.attr("aria-label", label) }).children(
        TableBody(h).children(TableRow(h).children(TableCell(h).children("March")))
      );
    return h.main.children(
      h.section.attr("aria-label", "Invoice frame").children(
        FrameRoot(h, { layout: h.props.layout }).children(
          FrameHeader(h).children(
            FrameTitle(h).children("Invoices"),
            FrameDescription(h).children("Last 30 days")
          ),
          FramePanel(h, { element: h.div.attrs({ role: "group", "aria-label": "Text panel" }) }).children(
            "Meter readings",
            readings("Captioned by text")
          ),
          FramePanel(h, {
            element: h.div.attrs({ role: "group", "aria-label": "Blank text panel" }),
          }).children(" ", readings("Beside blank text")),
          FramePanel(h, { element: h.div.attrs({ role: "group", "aria-label": "Facts panel" }) }).children(
            VerticalTableBody(h, {
              table: h.table.attr("aria-label", "Facts"),
              data: [{ label: "Year", value: "2026" }],
            })
          ),
          FrameFooter(h).children("Export")
        )
      )
    );
  },
});

const mount = (layout: "gutter" | "stacked" | "flush" = "gutter") =>
  mountEffect((container, key) => BrowserHost.mount(Frames, { layout }, container, { key }));

function roleNamed(role: "group" | "region" | "table", name: string): HTMLElement {
  const found = page.getByRole(role, { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a ${role} named ${name}`);
  return found;
}

describe("Frame", () => {
  it("renders its parts in order with their slots, and the layout it is given", async () => {
    const { host } = mount("stacked");
    const root = roleNamed("region", "Invoice frame").firstElementChild;
    expect(root?.getAttribute("data-slot")).toBe("frame");
    expect(root?.getAttribute("data-layout")).toBe("stacked");
    expect([...(root?.children ?? [])].map((child) => child.getAttribute("data-slot"))).toEqual([
      "frame-panel-header",
      "frame-panel",
      "frame-panel",
      "frame-panel",
      "frame-panel-footer",
    ]);
    expect(page.getByText("Invoices").element().getAttribute("data-slot")).toBe("frame-panel-title");
    expect(page.getByText("Last 30 days").element().getAttribute("data-slot")).toBe(
      "frame-panel-description"
    );
    await assertNoAxeViolations(host);
  });

  it("writes `gutter` when no layout is given", async () => {
    mountEffect((container, key) =>
      BrowserHost.mount(
        Html.component({ name: "FrameDefaultTest", model: Schema.Struct({}), message: Schema.Never }).make({
          init: () => ({}),
          update: ($) => $.model,
          view: (h) => FrameRoot(h).children(FramePanel(h).children("Only")),
        }),
        {},
        container,
        { key }
      )
    );
    await expect.element(page.getByText("Only")).toBeVisible();
    expect(page.getByText("Only").element().parentElement?.getAttribute("data-layout")).toBe("gutter");
  });

  it("renders real header and footer elements without landmark roles", async () => {
    mount();
    await expect.element(page.getByText("Invoices")).toBeVisible();
    const header = page.getByText("Invoices").element().parentElement;
    expect(header?.tagName).toBe("HEADER");
    expect(page.getByText("Export").element().tagName).toBe("FOOTER");
    expect(page.getByRole("banner").elements()).toEqual([]);
    expect(page.getByRole("contentinfo").elements()).toEqual([]);
  });

  it("drops a panel's padding only for a Table element that is its only content, blank text aside", async () => {
    mount();
    await expect.element(page.getByRole("table", { name: "Facts" })).toBeVisible();
    const text = roleNamed("group", "Text panel");
    expect(text.getAttribute("data-sole-table")).toBe("false");
    expect(getComputedStyle(text).paddingTop).not.toBe("0px");
    for (const name of ["Blank text panel", "Facts panel"]) {
      const panel = roleNamed("group", name);
      expect(panel.getAttribute("data-sole-table"), name).toBe("true");
      expect(getComputedStyle(panel).paddingTop, name).toBe("0px");
    }
  });
});
