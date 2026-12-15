import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { resetHashAroundEach } from "../../fuse/test/aria-disabled-activation.ts";
import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { fkasPrivate, stampTheme } from "../../fuse/test/theme-fixtures.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Item } from "../src/item";
import { checkpointButton, checkpointText, expectCountAtCheckpoint } from "./checkpoint";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's item.browser.test.tsx: a group's list and listitem roles, an
// explicit role that wins, a link or button row that keeps its role inside a listitem wrapper which
// copies its aria-hidden, a grouped separator hidden from the list and an ungrouped one exposed, a
// hidden footer out of the tab order and an explicit inert on a visible one, a link row that Enter
// follows, and an aria-disabled link row that cancels its activation and drops its hover fill while
// a link inside a plain aria-disabled row still navigates.

/** Mounts a stateless view in a scope themed fkas/private, so role tokens resolve. */
function mountView(view: (h: Html.H<never>) => View.Content<never>) {
  const Fixture = Html.component({
    name: "ItemFixture",
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view,
  });
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect((container, key) => BrowserHost.mount(Fixture, {}, container, { key }), scope);
}

function element(locator: { element: () => Element }): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error("Expected an HTML element");
  return found;
}

const text = (value: string) => element(page.getByText(value, { exact: true }));
const named = (role: Parameters<typeof page.getByRole>[0], name: string) =>
  element(page.getByRole(role, { name, exact: true }));

describe("Item", () => {
  it("makes the group a list whose plain rows are listitems, and lets a row's own role win", async () => {
    const { host } = mountView((h) =>
      h.div.children(
        Item.Root(h, { key: "loose", children: Item.Title(h.div).children("Loose") }),
        Item.Group(h, {
          key: "group",
          children: [
            Item.Root(h, { key: "member", children: Item.Title(h.div).children("Member") }),
            Item.Root(h, {
              key: "override",
              element: h.div.attr("role", "presentation"),
              children: Item.Title(h.div).children("Override"),
            }),
          ],
        })
      )
    );
    await expect.element(page.getByText("Override")).toBeInTheDocument();
    expect(text("Loose").parentElement?.getAttribute("role")).toBeNull();
    expect(element(page.getByRole("list")).getAttribute("data-slot")).toBe("item-group");
    const member = text("Member").parentElement;
    expect(member?.getAttribute("role")).toBe("listitem");
    expect(member?.getAttribute("data-slot")).toBe("item");
    expect(text("Override").parentElement?.getAttribute("role")).toBe("presentation");
    await assertNoAxeViolations(host);
  });

  it.each([
    {
      role: "link",
      row: (h: Html.H<never>, name: string) =>
        Item.Root(h, {
          key: name,
          element: h.a.attr("href", `#${name}`),
          children: Item.Title(h.div).children(name),
        }),
    },
    {
      role: "button",
      row: (h: Html.H<never>, name: string) =>
        Item.Root(h, {
          key: name,
          element: h.button.attr("type", "button"),
          children: Item.Title(h.div).children(name),
        }),
    },
  ] as const)("keeps a grouped $role row's own role inside a listitem", async ({ role, row }) => {
    const names = ["Storgata 1", "Kirkeveien 22"];
    mountView((h) =>
      Item.Group(h, {
        children: names.map((name) => row(h, name)),
      })
    );
    await expect.element(page.getByRole(role, { name: "Storgata 1" })).toBeInTheDocument();
    for (const name of names) {
      const rendered = named(role, name);
      expect(rendered.getAttribute("data-slot")).toBe("item");
      expect(rendered.parentElement?.getAttribute("role")).toBe("listitem");
      expect(rendered.parentElement?.getAttribute("data-slot")).toBe("item-listitem");
    }
    expect(page.getByRole("list").getByRole("listitem").elements()).toHaveLength(names.length);
  });

  it("adds no accessible listitem for an aria-hidden link row, and lets a listitem-role row stand alone", async () => {
    mountView((h) =>
      Item.Group(h, {
        children: [
          Item.Root(h, {
            key: "profile",
            element: h.a.attr("href", "#profile"),
            children: Item.Title(h.div).children("Profile"),
          }),
          Item.Root(h, {
            key: "decor",
            element: h.a.attrs({ href: "#decor", "aria-hidden": "true" }),
            children: Item.Title(h.div).children("Decor"),
          }),
          Item.Root(h, {
            key: "archived",
            element: h.a.attrs({ href: "#archived", hidden: "" }),
            children: Item.Title(h.div).children("Archived"),
          }),
          Item.Root(h, {
            key: "settings",
            element: h.a.attrs({ href: "#settings", role: "listitem" }),
            children: Item.Title(h.div).children("Settings"),
          }),
        ],
      })
    );
    await expect.element(page.getByText("Settings")).toBeInTheDocument();
    expect(page.getByRole("list").getByRole("listitem").elements()).toHaveLength(2);
    expect(text("Settings").closest("a")?.parentElement?.getAttribute("data-slot")).toBe("item-group");
    const archived = document.querySelector('a[href="#archived"]')?.parentElement;
    expect(archived?.getAttribute("data-slot")).toBe("item-listitem");
    expect(archived?.hasAttribute("hidden")).toBe(true);
  });

  it("keeps a grouped separator out of the list's children, and an ungrouped one a separator", async () => {
    const { host } = mountView((h) =>
      h.div.children(
        Item.Group(h, {
          key: "addresses",
          element: h.div.attr("aria-label", "Addresses"),
          children: [
            Item.Root(h, { key: "a", children: Item.Title(h.div).children("Storgata 1") }),
            Item.Separator(h, { key: "rule" }),
            Item.Root(h, { key: "b", children: Item.Title(h.div).children("Kirkeveien 22") }),
          ],
        }),
        Item.Separator(h, { key: "between", element: h.div.attr("aria-label", "Between sections") }),
        Item.Separator(h, {
          key: "decor",
          element: h.div.attrs({ "aria-label": "Decorative", "aria-hidden": "true" }),
        })
      )
    );
    await expect.element(page.getByRole("separator", { name: "Between sections" })).toBeInTheDocument();
    expect(page.getByRole("list").getByRole("separator").query()).toBeNull();
    const between = named("separator", "Between sections");
    expect(between.getAttribute("data-slot")).toBe("item-separator");
    expect(page.getByRole("separator", { name: "Decorative" }).query()).toBeNull();
    const list = named("list", "Addresses");
    const exposed = [...list.children].filter((child) => child.getAttribute("aria-hidden") !== "true");
    expect(exposed.map((child) => child.getAttribute("role"))).toEqual(["listitem", "listitem"]);
    expect(list.children).toHaveLength(3);
    await assertNoAxeViolations(host);
  });

  it("removes a hidden footer from the tab order, keeps a visible one in it, and honors an explicit inert", async () => {
    const tree = (mode: "hidden" | "visible", inert: boolean) => (h: Html.H<never>) =>
      h.div.children(
        h.button.attr("type", "button").children("Before"),
        Item.Root(h, {
          children: [
            Item.Title(h.div).children("Order"),
            Item.Footer(h, {
              mode,
              element: inert ? h.div.attr("inert", "") : undefined,
              children: h.button.attr("type", "button").children("Nested"),
            }),
          ],
        }),
        h.button.attr("type", "button").children("After")
      );
    for (const [mode, inert, next] of [
      ["hidden", false, "After"],
      ["visible", false, "Nested"],
      ["visible", true, "After"],
    ] as const) {
      const { stop } = mountView(tree(mode, inert));
      await expect.element(page.getByText("Order")).toBeInTheDocument();
      named("button", "Before").focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement, `${mode}, inert ${String(inert)}`).toBe(named("button", next));
      await stop();
    }
  });

  it("makes a link row a link that Enter follows", async () => {
    resetHash();
    mountView((h) =>
      Item.Root(h, { element: h.a.attr("href", "#order"), children: Item.Title(h.div).children("Order") })
    );
    await expect.element(page.getByRole("link", { name: "Order" })).toBeInTheDocument();
    named("link", "Order").focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(location.hash).toBe("#order");
    });
  });
});

function resetHash() {
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  onTestFinished(() => history.replaceState(null, "", `${location.pathname}${location.search}`));
}

const ClickMessage = UiSchema.TaggedEnum({ Clicked: {}, Checked: {} });

const ClickRowProps = Schema.Struct({ disabled: Schema.Literals(["true", "false"]) });

/**
 * A link row whose click counts in the model, shown in an output named "Clicks" beside a checkpoint
 * button.
 */
const ClickRow = Html.component({
  name: "ItemClickRow",
  props: ClickRowProps,
  model: Schema.Struct({ clicks: Schema.Finite, checked: Schema.Boolean }),
  message: ClickMessage,
}).make({
  init: () => ({ clicks: 0, checked: false }),
  update: {
    Clicked: ($) => $.evolve({ clicks: (count) => count + 1 }),
    Checked: ($) => $.evolve({ checked: () => true }),
  },
  view: (h, model) =>
    h.div.children(
      Item.Root(h, {
        element: h.a
          .attrs({ href: "#profile", "aria-disabled": h.props.disabled })
          .on("click", ClickMessage.Clicked()),
        children: Item.Title(h.div).children("Profile"),
      }),
      checkpointButton(h, ClickMessage.Checked()),
      h.output.attr("aria-label", "Clicks").children(checkpointText(model.checked, model.clicks))
    ),
});

function mountClickRow(disabled: "true" | "false") {
  const scope = document.createElement("div");
  stampTheme(scope, fkasPrivate);
  document.body.append(scope);
  onTestFinished(() => scope.remove());
  return mountEffect(
    (container, key) => BrowserHost.mount(ClickRow, { disabled }, container, { key }),
    scope
  );
}

const clicks = () => page.getByRole("status", { name: "Clicks" });

describe("aria-disabled Item rows", () => {
  resetHashAroundEach();

  it("follows an enabled link row and sends its click message", async () => {
    mountClickRow("false");
    await userEvent.click(named("link", "Profile"));
    await expect.element(clicks()).toHaveTextContent(checkpointText(false, 1));
    expect(location.hash).toBe("#profile");
  });

  it("neither follows a disabled link row nor sends its click message, from a click or Enter", async () => {
    mountClickRow("true");
    const link = named("link", "Profile");
    // Playwright refuses to click an `aria-disabled` element; `force` lets the click reach it.
    await userEvent.click(link, { force: true });
    link.focus();
    await userEvent.keyboard("{Enter}");
    await expectCountAtCheckpoint(clicks(), 0);
    expect(location.hash).toBe("");
  });

  it.each([
    ["true", true],
    ["false", false],
  ] as const)("cancels a middle-click with aria-disabled=%s: %s", async (disabled, canceled) => {
    mountClickRow(disabled);
    await expect.element(page.getByRole("link", { name: "Profile" })).toBeInTheDocument();
    const link = named("link", "Profile");
    const middle = new MouseEvent("auxclick", { button: 1, bubbles: true, cancelable: true });
    link.dispatchEvent(middle);
    expect(middle.defaultPrevented).toBe(canceled);
  });

  it("dims a disabled link row with the not-allowed cursor and keeps it unfilled on hover", async () => {
    mountClickRow("true");
    const link = named("link", "Profile");
    await userEvent.hover(link, { force: true });
    await Promise.allSettled(link.getAnimations().map((animation) => animation.finished));
    const style = getComputedStyle(link);
    expect(style.opacity).toBe("0.5");
    expect(style.cursor).toBe("not-allowed");
    expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it("lets a link inside a plain aria-disabled row navigate", async () => {
    mountView((h) =>
      Item.Root(h, {
        element: h.div.attr("aria-disabled", "true"),
        children: [
          Item.Title(h.div).children("Profile"),
          Item.Actions(h.div).children(h.a.attr("href", "#help").children("Help")),
        ],
      })
    );
    await userEvent.click(named("link", "Help"), { force: true });
    expect(location.hash).toBe("#help");
  });
});
