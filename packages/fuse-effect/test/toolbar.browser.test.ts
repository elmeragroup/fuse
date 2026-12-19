import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import type { ButtonElement } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Button } from "../src/button";
import { Input } from "../src/input";
import { Popover } from "../src/popover";
import { ToggleGroup } from "../src/toggle-group";
import { Toolbar } from "../src/toolbar";
import { Tooltip } from "../src/tooltip";
import { serveAndHydrate } from "./hydrate";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's toolbar.browser.test.tsx: a Fuse Button that a disabled item,
// group or toolbar disables stays in the arrow-key order with `aria-disabled` and never presses,
// a link never disables, a horizontal toolbar's separator is vertical, and a ToggleGroup, a
// Popover trigger and a Tooltip trigger share one arrow-key order, and a toolbar with disabled
// buttons hydrates over its server HTML without a rebuild, leaving them focusable but
// `aria-disabled`.

const MessageMessage = UiSchema.TaggedEnum({ Pressed: { name: Schema.String } });

/**
 * Two toolbars: "Message", with a disabled item, a disabled group and a Fuse Input named "Find", and
 * a disabled "Document".
 */
const Mail = Html.component({
  name: "ToolbarMail",
  model: Schema.Struct({ pressed: Schema.Array(Schema.String) }),
  message: MessageMessage,
}).make({
  init: () => ({ pressed: [] }),
  update: { Pressed: ($, { name }) => $.evolve({ pressed: (all) => [...all, name] }) },
  view: (h, model) => {
    const ghost = (element: ButtonElement<typeof MessageMessage.Type>, name: string) =>
      Button(h, {
        element,
        variant: "ghost",
        size: "sm",
        onPress: MessageMessage.Pressed({ name }),
      }).children(name);
    return h.div.children(
      Toolbar(h, {
        key: "message",
        props: {
          items: [
            { value: "reply" },
            { value: "archive", disabled: true },
            { value: "spam", group: "move" },
            { value: "find" },
          ],
          groups: [{ value: "move", disabled: true }],
        },
        view: (toolbar) =>
          toolbar.root(h.div.attr("aria-label", "Message")).children(
            ghost(toolbar.button({ element: h.button, value: "reply" }), "Reply"),
            ghost(toolbar.button({ element: h.button, value: "archive" }), "Archive"),
            toolbar.separator(h.div),
            toolbar
              .group({ element: h.div.attr("aria-label", "Move"), value: "move" })
              .children(ghost(toolbar.button({ element: h.button, value: "spam" }), "Spam")),
            Input(h, {
              element: toolbar.input({ element: h.input.attr("aria-label", "Find"), value: "find" }),
              props: { value: "" },
              onUpdate: () => undefined,
            })
          ),
      }),
      Toolbar(h, {
        key: "document",
        props: { items: [{ value: "save" }, { value: "history" }], disabled: true },
        view: (toolbar) =>
          toolbar
            .root(h.div.attr("aria-label", "Document"))
            .children(
              ghost(toolbar.button({ element: h.button, value: "save" }), "Save"),
              toolbar.link({ element: h.a.attr("href", "#history"), value: "history" }).children("History")
            ),
      }),
      h.output.attr("aria-label", "Pressed").children(model.pressed.join(","))
    );
  },
});

const EditorMessage = UiSchema.TaggedEnum({
  Aligned: { value: Schema.Array(Schema.String) },
  Inserting: { open: Schema.Boolean },
  Hinting: { open: Schema.Boolean },
});

/** A toolbar holding an alignment ToggleGroup, a separator, a Popover trigger and a Tooltip trigger. */
const Editor = Html.component({
  name: "ToolbarEditor",
  model: Schema.Struct({ align: Schema.Array(Schema.String), insert: Schema.Boolean, hint: Schema.Boolean }),
  message: EditorMessage,
}).make({
  init: () => ({ align: ["left"], insert: false, hint: false }),
  update: {
    Aligned: ($, { value }) => $.evolve({ align: value }),
    Inserting: ($, { open }) => $.evolve({ insert: open }),
    Hinting: ($, { open }) => $.evolve({ hint: open }),
  },
  view: (h, model) =>
    Toolbar(h, {
      props: { items: [{ value: "left" }, { value: "right" }, { value: "insert" }, { value: "clear" }] },
      view: (toolbar) =>
        toolbar.root(h.div.attr("aria-label", "Editor")).children(
          ToggleGroup(h, {
            props: { value: model.align, items: [{ value: "left" }, { value: "right" }] },
            onEmit: { Toggled: ({ value }) => EditorMessage.Aligned({ value }) },
            view: (group) =>
              group
                .root(h.div.attr("aria-label", "Alignment"))
                .children(
                  ["left", "right"].map((value) =>
                    group
                      .item({ element: toolbar.button({ element: h.button, value }), value })
                      .children(value === "left" ? "Left" : "Right")
                  )
                ),
          }),
          toolbar.separator(h.div),
          Popover(h, {
            props: { open: model.insert },
            onEmit: {
              RequestedOpen: () => EditorMessage.Inserting({ open: true }),
              RequestedClose: () => EditorMessage.Inserting({ open: false }),
              Settled: () => undefined,
            },
            view: (parts) =>
              h.div.children(
                Button(h, {
                  element: toolbar.button({ element: parts.trigger({ element: h.button }), value: "insert" }),
                  variant: "ghost",
                  size: "sm",
                }).children("Insert"),
                parts.content(
                  {},
                  parts.title(h.h2).children("Insert a block"),
                  Button(h, { variant: "outline", size: "sm" }).children("Image"),
                  Button(h, { variant: "outline", size: "sm" }).children("Table")
                )
              ),
          }),
          Tooltip(h, {
            props: { open: model.hint },
            onEmit: {
              RequestedOpen: () => EditorMessage.Hinting({ open: true }),
              RequestedClose: () => EditorMessage.Hinting({ open: false }),
            },
            view: (parts) =>
              h.span.children(
                parts
                  .trigger(
                    Button(h, {
                      element: toolbar.button({ element: h.button, value: "clear" }),
                      variant: "ghost",
                      size: "sm",
                    })
                  )
                  .children("Clear"),
                parts.content({}, "Clear formatting")
              ),
          })
        ),
    }),
});

/** A toolbar with a disabled plain button and a disabled Fuse Button, as React Fuse's hydration case. */
const Disabled = Html.component({
  name: "ToolbarDisabled",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    Toolbar(h, {
      props: {
        items: [
          { value: "archive", disabled: true },
          { value: "delete", disabled: true },
        ],
      },
      view: (toolbar) =>
        toolbar.root(h.div.attr("aria-label", "Message")).children(
          toolbar.button({ element: h.button, value: "archive" }).children("Archive"),
          Button(h, {
            element: toolbar.button({ element: h.button, value: "delete" }),
            variant: "ghost",
            size: "sm",
          }).children("Delete")
        ),
    }),
});

function named(role: "button" | "link", name: string): HTMLElement {
  const found = page.getByRole(role, { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a ${role} named ${name}`);
  return found;
}

async function press(key: string, role: "button" | "link", name: string): Promise<void> {
  await userEvent.keyboard(key);
  expect(document.activeElement).toBe(named(role, name));
}

describe("Toolbar", () => {
  it("hydrates a disabled button without a rebuild and leaves it focusable but aria-disabled", async () => {
    const { html, rebuilt } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(Disabled, {}, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(Disabled, {}, container, state)
    );
    expect(html).toContain("Delete");
    expect(rebuilt()).toEqual([]);
    for (const name of ["Archive", "Delete"]) {
      const button = named("button", name);
      expect(button, name).toHaveProperty("disabled", false);
      expect(button.getAttribute("aria-disabled"), name).toBe("true");
      button.focus();
      expect(document.activeElement, name).toBe(button);
    }
  });

  it("keeps a Button that a disabled item, group or toolbar disables in the arrow-key order without pressing it, but never a link", async () => {
    const { host } = mountEffect((container, key) => BrowserHost.mount(Mail, {}, container, { key }));
    const reply = page.getByRole("button", { name: "Reply", exact: true });
    await expect.element(reply).toHaveAttribute("data-slot", "toolbar-button");
    // The Fuse Button drawn on the item writes its own skeleton part last, as React Fuse's does.
    await expect.element(reply).toHaveAttribute("data-skeleton-part", "button");
    const message = page.getByRole("toolbar", { name: "Message" });
    await expect.element(message).toHaveAttribute("data-slot", "toolbar");
    await expect.element(message).toHaveAttribute("aria-orientation", "horizontal");
    expect(host.querySelector('[data-slot="toolbar-group"]')?.getAttribute("role")).toBe("group");
    expect(named("link", "History").getAttribute("data-slot")).toBe("toolbar-link");
    // The Fuse Input stacked on the input part keeps the part's slot, as React Fuse's `render` does.
    await expect
      .element(page.getByRole("textbox", { name: "Find" }))
      .toHaveAttribute("data-slot", "toolbar-input");
    await assertNoAxeViolations(host);

    named("button", "Reply").focus();
    await press("{ArrowRight}", "button", "Archive");
    expect(named("button", "Archive").getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{Enter}");
    await userEvent.click(named("button", "Archive"), { force: true });

    // A disabled group disables its items the same way.
    await press("{ArrowRight}", "button", "Spam");
    expect(named("button", "Spam").getAttribute("aria-disabled")).toBe("true");

    // So does a disabled toolbar, for its buttons only.
    const save = named("button", "Save");
    expect(save.getAttribute("aria-disabled")).toBe("true");
    expect(named("link", "History").hasAttribute("aria-disabled")).toBe(false);
    save.focus();
    await press("{ArrowRight}", "link", "History");
    await userEvent.click(save, { force: true });
    await userEvent.click(named("button", "Reply"));
    await expect.element(page.getByRole("status", { name: "Pressed" })).toHaveTextContent("Reply");
  });

  it("orients a horizontal toolbar's separator vertically", async () => {
    mountEffect((container, key) => BrowserHost.mount(Mail, {}, container, { key }));
    const separator = page.getByRole("separator");
    await expect.element(separator).toHaveAttribute("aria-orientation", "vertical");
    await expect.element(separator).toHaveAttribute("data-slot", "toolbar-separator");
  });

  it("composes a ToggleGroup, a Popover trigger and a Tooltip trigger into one arrow-key order", async () => {
    mountEffect((container, key) => BrowserHost.mount(Editor, {}, container, { key }));
    await expect.element(page.getByRole("button", { name: "Left", pressed: true })).toBeInTheDocument();

    named("button", "Left").focus();
    await press("{ArrowRight}", "button", "Right");
    await userEvent.keyboard(" ");
    await expect.element(page.getByRole("button", { name: "Right", pressed: true })).toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Left", pressed: false })).toBeInTheDocument();

    await press("{ArrowRight}", "button", "Insert");
    await userEvent.keyboard("{Enter}");
    const popup = page.getByRole("dialog", { name: "Insert a block" });
    await expect.element(popup).toBeInTheDocument();
    // The arrow keys inside the popup are the popup's: the toolbar keeps its place.
    named("button", "Image").focus();
    await press("{ArrowRight}", "button", "Image");
    await userEvent.keyboard("{Escape}");
    await expect.element(popup).not.toBeInTheDocument();
    expect(document.activeElement).toBe(named("button", "Insert"));

    await press("{ArrowRight}", "button", "Clear");
    await expect.element(page.getByRole("tooltip", { name: "Clear formatting" })).toBeVisible();
    await press("{ArrowRight}", "button", "Left");
  });
});
