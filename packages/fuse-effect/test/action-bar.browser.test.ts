import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { ActionBar } from "../src/action-bar";
import { Trash } from "../src/icons";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's action-bar.browser.test.tsx: while the count is above zero the
// bar is a toolbar named "Bulk actions" with one tab stop that the arrow keys move along, a polite
// status announces "3 selected", and Clear is named "Clear selection"; when Clear empties the
// selection the status empties, the leaving bar keeps its last count, the bar leaves, and focus
// returns to the element it came from; the
// strings follow the locale; and a bar named by `aria-labelledby` writes no `aria-label`. Oracle: the
// `actionBar.*` rows of en-US and nb-NO, written out here, with the no-break space between the
// number and the word.

const BarMessage = UiSchema.TaggedEnum({ Selected: {}, Cleared: {}, Deleted: {} });

const Bar = Html.component({
  name: "ActionBarTest",
  props: Schema.Struct({ locale: Schema.Literals(["en-US", "nb-NO"]), labelledBy: Schema.Boolean }),
  model: Schema.Struct({ count: Schema.Finite, deleted: Schema.Finite }),
  message: BarMessage,
}).make({
  init: () => ({ count: 0, deleted: 0 }),
  update: {
    Selected: ($) => $.evolve({ count: (count) => count + 1 }),
    Cleared: ($) => $.evolve({ count: 0 }),
    Deleted: ($) => $.evolve({ deleted: (deleted) => deleted + 1 }),
  },
  view: (h, model) =>
    h.div.children(
      h.h2.attr("id", "bar-heading").children("Selection"),
      h.button.attr("type", "button").on("click", BarMessage.Selected()).children("Select"),
      h.output.attr("aria-label", "Deleted").children(String(model.deleted)),
      h.div.class("relative h-60 w-[36rem]").children(
        ActionBar(h, {
          count: model.count,
          items: [{ value: "clear" }, { value: "delete" }],
          locale: h.props.locale,
          "aria-labelledby": h.props.labelledBy ? "bar-heading" : undefined,
          view: (bar) =>
            bar
              .root(h.div)
              .children(
                bar.count(h.span),
                bar.clear({ value: "clear", onPress: BarMessage.Cleared() }),
                bar.separator(h.div),
                bar
                  .button({ value: "delete", onPress: BarMessage.Deleted() })
                  .children(
                    Trash(h, { element: h.svg.attr("data-icon", "inline-start") }),
                    bar.buttonLabel(h.span).children("Delete")
                  )
              ),
        })
      )
    ),
});

const mount = (locale: "en-US" | "nb-NO" = "en-US", labelledBy = false) =>
  mountEffect((container, key) => BrowserHost.mount(Bar, { locale, labelledBy }, container, { key }));

function button(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a button named ${name}`);
  return found;
}

const selectThree = async () => {
  for (const _ of [1, 2, 3]) await userEvent.click(button("Select"));
};

describe("ActionBar", () => {
  it("shows a named toolbar with the count while the selection holds items, and announces the count", async () => {
    const { host } = mount();
    const status = document.querySelector('[data-slot="action-bar-status"]');
    expect(status?.getAttribute("role")).toBe("status");
    expect(page.getByRole("toolbar").elements()).toEqual([]);
    await selectThree();
    const toolbar = page.getByRole("toolbar", { name: "Bulk actions" });
    await expect.element(toolbar).toBeVisible();
    await expect.poll(() => status?.textContent).toBe("3\u00a0selected");
    expect(document.querySelector('[data-slot="action-bar-count"]')?.textContent).toBe("3\u00a0selected");
    expect(button("Clear selection").getAttribute("data-slot")).toBe("action-bar-clear");
    await assertNoAxeViolations(host);
  });

  it("takes one tab stop and moves along its items with the arrow keys", async () => {
    mount();
    await selectThree();
    await expect.element(page.getByRole("toolbar")).toBeVisible();
    button("Select").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Clear selection"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(button("Delete"));
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("status", { name: "Deleted" })).toHaveTextContent("1");
    await userEvent.tab();
    expect(page.getByRole("toolbar").element().contains(document.activeElement)).toBe(false);
  });

  it("leaves when Clear empties the selection, and returns focus to where it came from", async () => {
    mount();
    await selectThree();
    await expect.element(page.getByRole("toolbar")).toBeVisible();
    button("Select").focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Clear selection"));
    await userEvent.keyboard("{Enter}");
    // The leaving bar keeps the last count above zero while it transitions out.
    await expect
      .poll(() => document.querySelector('[data-slot="action-bar"]')?.hasAttribute("data-ending-style"))
      .toBe(true);
    expect(document.querySelector('[data-slot="action-bar-count"]')?.textContent).toBe("3\u00a0selected");
    await expect.poll(() => document.activeElement).toBe(button("Select"));
    await expect.poll(() => document.querySelector('[data-slot="action-bar-status"]')?.textContent).toBe("");
    await expect.poll(() => document.querySelector('[data-slot="action-bar-positioner"]')).toBeNull();
    await userEvent.click(button("Select"));
    await expect.element(page.getByRole("toolbar", { name: "Bulk actions" })).toBeVisible();
  });

  // React Fuse reads focus through core's root-aware helpers, and a document's `activeElement`
  // names only the shadow host for focus inside a shadow root.
  it("returns focus to where it came from inside a shadow root", async () => {
    const outer = document.createElement("div");
    document.body.append(outer);
    onTestFinished(() => {
      outer.remove();
    });
    const shadow = outer.attachShadow({ mode: "open" });
    const styles = new CSSStyleSheet();
    styles.replaceSync(
      [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join("\n")
    );
    shadow.adoptedStyleSheets = [styles];
    mountEffect(
      (container, key) => BrowserHost.mount(Bar, { locale: "en-US", labelledBy: false }, container, { key }),
      shadow
    );
    const inShadow = (name: string): HTMLButtonElement => {
      const found = [...shadow.querySelectorAll("button")].find(
        (candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent) === name
      );
      if (found === undefined) throw new Error(`Expected a button named ${name}`);
      return found;
    };
    await expect.poll(() => shadow.querySelector("button")).not.toBeNull();
    const select = inShadow("Select");
    for (const _ of [1, 2, 3]) select.click();
    await expect.poll(() => shadow.querySelector('[data-slot="action-bar"]')).not.toBeNull();
    select.focus();
    await userEvent.tab();
    expect(shadow.activeElement).toBe(inShadow("Clear selection"));
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => shadow.querySelector('[data-slot="action-bar-positioner"]')).toBeNull();
    expect(shadow.activeElement).toBe(select);
  });

  it("reads its strings in the given locale", async () => {
    mount("nb-NO");
    await selectThree();
    await expect.element(page.getByRole("toolbar", { name: "Massehandlinger" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Fjern valg" })).toBeVisible();
    expect(document.querySelector('[data-slot="action-bar-count"]')?.textContent).toBe("3\u00a0valgt");
  });

  it("writes no aria-label on a bar named by aria-labelledby", async () => {
    mount("en-US", true);
    await selectThree();
    const toolbar = page.getByRole("toolbar", { name: "Selection" });
    await expect.element(toolbar).toBeVisible();
    expect(toolbar.element().hasAttribute("aria-label")).toBe(false);
  });
});
