import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";

import { cssVarColor } from "../../fuse/test/css-var-color.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Badge } from "../src/badge";
import { Item } from "../src/item";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's badge.browser.test.tsx: a `<span>` in the `badge` slot, drawn
// inline-flex with a 1px border, with no role, tab stop or focus ring, the variants painted from
// their role tokens, and a badge that the HTML parser keeps inside Item.Description's paragraph.

const Badges = Html.component({
  name: "Badges",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Badge(h).children("Active"),
      Badge(h, { variant: "destructive" }).children("Overdue"),
      Badge(h, { variant: "outline-info" }).children("Scheduled")
    ),
});

/** Mounts the badges in a scope themed fkas/private, so role tokens resolve. */
function mountBadges() {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect((container, key) => BrowserHost.mount(Badges, {}, container, { key }), scope);
}

function badgeNamed(label: string): HTMLElement {
  const element = page.getByText(label, { exact: true }).element();
  if (!(element instanceof HTMLElement)) throw new Error(`Expected a badge labelled ${label}`);
  return element;
}

describe("Badge", () => {
  it("draws a non-interactive span in the badge slot", async () => {
    mountBadges();
    await expect.element(page.getByText("Active")).toBeInTheDocument();
    const badge = badgeNamed("Active");
    expect(badge.tagName).toBe("SPAN");
    expect(badge.getAttribute("data-slot")).toBe("badge");
    expect(badge.getAttribute("role")).toBeNull();
    expect(badge.getAttribute("tabindex")).toBeNull();
    expect(getComputedStyle(badge).display).toBe("inline-flex");
    expect(getComputedStyle(badge).borderTopWidth).toBe("1px");
  });

  it("paints the filled and outline variants from their role tokens", async () => {
    mountBadges();
    await expect.element(page.getByText("Scheduled")).toBeInTheDocument();
    const active = badgeNamed("Active");
    expect(getComputedStyle(active).backgroundColor).toBe(cssVarColor(active, "--primary"));
    expect(getComputedStyle(active).color).toBe(cssVarColor(active, "--primary-foreground"));
    const overdue = badgeNamed("Overdue");
    expect(getComputedStyle(overdue).backgroundColor).toBe(cssVarColor(overdue, "--error"));
    const scheduled = badgeNamed("Scheduled");
    expect(getComputedStyle(scheduled).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(getComputedStyle(scheduled).borderTopColor).toBe(cssVarColor(scheduled, "--info"));
  });

  // Oracle: the HTML parser. A `<span>` stays inside a `<p>`; a block start tag would close it.
  it("parses inside Item.Description's paragraph from server HTML", async () => {
    const Due = Html.component({ name: "Due", model: Schema.Struct({}), message: Schema.Never }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) => Item.Description(h.p).children("Due ", Badge(h).children("soon")),
    });
    const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Due, {}));
    const host = document.createElement("div");
    host.innerHTML = html;
    const paragraph = host.querySelector('[data-slot="item-description"]');
    expect(paragraph?.tagName).toBe("P");
    expect(paragraph?.querySelector('[data-slot="badge"]')?.textContent).toBe("soon");
  });

  it("draws nothing for an empty label, and draws a Badge that holds only an icon or a dot", async () => {
    const Labels = Html.component({
      name: "BadgeLabels",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        h.div.attr("style", "display: flex; gap: 8px").children(
          Badge(h).attr("data-testid", "empty"),
          Badge(h).attr("data-testid", "empty-string").children(""),
          Badge(h)
            .attr("data-testid", "icon")
            .children(
              h.svg
                .attrs({ "aria-hidden": "true", viewBox: "0 0 16 16", width: "12", height: "12" })
                .children(h.rect.attrs({ width: "16", height: "16" }))
            ),
          Badge(h)
            .attr("data-testid", "dot")
            .children(
              h.span.attr(
                "style",
                "display: block; width: 6px; height: 6px; border-radius: 3px; background: currentcolor"
              )
            )
        ),
    });
    const scope = document.createElement("div");
    stampTheme(scope, fkasPrivate);
    document.body.append(scope);
    onTestFinished(() => scope.remove());
    mountEffect((container, key) => BrowserHost.mount(Labels, {}, container, { key }), scope);
    await expect.element(page.getByTestId("dot")).toBeInTheDocument();
    const box = (id: string) => page.getByTestId(id).element().getBoundingClientRect();

    // An empty label leaves no pill behind; an icon or a dot is a label of its own.
    expect([box("empty").width, box("empty").height]).toEqual([0, 0]);
    expect([box("empty-string").width, box("empty-string").height]).toEqual([0, 0]);
    expect(box("icon").width).toBeGreaterThan(0);
    expect(box("dot").width).toBeGreaterThan(0);
  });
});
