import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Attachment, AttachmentGroup } from "../src/attachment";
import { Trash } from "../src/icons";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's attachment.browser.test.tsx: a group is a named list whose
// attachments are list items; the trigger is a `button` of type `button` over the whole root that
// comes before the actions in tab order; an action is a named icon button whose press never reaches
// the trigger; an `aria-disabled` trigger cancels its own activation; and `state` and `orientation`
// land on the root.

const AttachmentMessage = UiSchema.TaggedEnum({
  Previewed: { name: Schema.String },
  Removed: { name: Schema.String },
});

const FILES = ["floor-plan.pdf", "inspection-report.pdf", "meter-photo.jpg"] as const;

const Files = Html.component({
  name: "AttachmentTest",
  props: Schema.Struct({ orientation: Schema.Literals(["horizontal", "vertical"]) }),
  model: Schema.Struct({ log: Schema.Array(Schema.String) }),
  message: AttachmentMessage,
}).make({
  init: () => ({ log: [] }),
  update: {
    Previewed: ($, { name }) => $.evolve({ log: (log) => [...log, `preview ${name}`] }),
    Removed: ($, { name }) => $.evolve({ log: (log) => [...log, `remove ${name}`] }),
  },
  view: (h, model) =>
    h.div.class("w-80").children(
      h.button.attr("type", "button").children("Before"),
      AttachmentGroup(h, {
        "aria-label": "Files",
        children: FILES.map((name, index) =>
          Attachment(h, {
            state: index === 1 ? "error" : "done",
            orientation: h.props.orientation,
            view: (file) =>
              file
                .root(h.div)
                .key(name)
                .children(
                  file.content(h.div).children(file.title(h.span).children(name)),
                  file.trigger(
                    h.button
                      .attrs({
                        "aria-label": `Preview ${name}`,
                        "aria-disabled": index === 2 ? "true" : undefined,
                      })
                      .on("click", AttachmentMessage.Previewed({ name }))
                  ),
                  file
                    .actions(h.div)
                    .children(
                      file
                        .action({ label: `Remove ${name}`, onPress: AttachmentMessage.Removed({ name }) })
                        .children(Trash(h))
                    )
                ),
          })
        ),
      }),
      h.output.attr("aria-label", "Log").children(model.log.join(", "))
    ),
});

/** One attachment whose trigger is a link, unavailable when `disabled`. */
const LinkFile = Html.component({
  name: "AttachmentLinkTest",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Attachment(h, {
      view: (file) =>
        file.root(h.div).children(
          file.content(h.div).children(file.title(h.span).children("floor-plan.pdf")),
          file.trigger(
            h.a.attrs({
              href: "#floor-plan",
              "aria-label": "Open floor-plan.pdf",
              "aria-disabled": h.props.disabled ? "true" : undefined,
            })
          )
        ),
    }),
});

const mount = (orientation: "horizontal" | "vertical" = "horizontal") =>
  mountEffect((container, key) => BrowserHost.mount(Files, { orientation }, container, { key }));

function button(name: string): HTMLElement {
  const found = page.getByRole("button", { name, exact: true }).element();
  if (!(found instanceof HTMLElement)) throw new Error(`Expected a button named ${name}`);
  return found;
}

describe("Attachment", () => {
  it("draws a named list whose attachments are list items with their state and orientation", async () => {
    const { host } = mount("vertical");
    const list = page.getByRole("list", { name: "Files" });
    await expect.element(list).toBeVisible();
    const items = page.getByRole("listitem").elements();
    expect(items.map((item) => item.getAttribute("data-state"))).toEqual(["done", "error", "done"]);
    expect(items.map((item) => item.getAttribute("data-orientation"))).toEqual([
      "vertical",
      "vertical",
      "vertical",
    ]);
    await assertNoAxeViolations(host);
  });

  it("reports the trigger's press and the action's press apart, the trigger first in tab order", async () => {
    mount();
    const trigger = button("Preview floor-plan.pdf");
    expect(trigger.getAttribute("type")).toBe("button");
    button("Before").focus();
    await userEvent.tab();
    // The scrolling viewport takes a stop of its own while the row overflows.
    if (document.activeElement?.getAttribute("data-slot") === "attachment-group-viewport")
      await userEvent.tab();
    expect(document.activeElement).toBe(trigger);
    await userEvent.tab();
    expect(document.activeElement).toBe(button("Remove floor-plan.pdf"));
    await userEvent.click(button("Remove floor-plan.pdf"));
    await userEvent.click(trigger);
    await expect
      .element(page.getByRole("status", { name: "Log" }))
      .toHaveTextContent("remove floor-plan.pdf, preview floor-plan.pdf");
  });

  it("cancels an aria-disabled trigger's activation", async () => {
    mount("vertical");
    // The trigger is `aria-disabled`, which the click's actionability check would wait out.
    await userEvent.click(button("Preview meter-photo.jpg"), { force: true });
    await userEvent.click(button("Remove meter-photo.jpg"));
    await expect
      .element(page.getByRole("status", { name: "Log" }))
      .toHaveTextContent("remove meter-photo.jpg");
    expect(page.getByRole("status", { name: "Log" }).element().textContent).not.toContain("preview");
  });

  // React Fuse's item.browser.test.tsx middle-click case: a middle-click opens a link in a new tab
  // unless its `auxclick` default is prevented.
  it.each([
    [true, true],
    [false, false],
  ] as const)(
    "cancels a middle-click on a link trigger with aria-disabled %s: %s",
    async (disabled, canceled) => {
      mountEffect((container, key) => BrowserHost.mount(LinkFile, { disabled }, container, { key }));
      const link = page.getByRole("link", { name: "Open floor-plan.pdf" });
      await expect.element(link).toBeInTheDocument();
      const middle = new MouseEvent("auxclick", { button: 1, bubbles: true, cancelable: true });
      link.element().dispatchEvent(middle);
      expect(middle.defaultPrevented).toBe(canceled);
    }
  );

  // The kit's inline `scrollbar-width: none` needs Chrome 121 or Safari 18.2. Below them only a
  // `::-webkit-scrollbar` rule hides the native scrollbar beside the group's own.
  it("hides the group viewport's native scrollbar below the browsers that apply scrollbar-width", async () => {
    mount();
    await expect.element(page.getByRole("list", { name: "Files" })).toBeVisible();
    const viewport = document.querySelector('[data-slot="attachment-group-viewport"]');
    if (viewport === null) throw new Error("expected the group's viewport");
    expect(getComputedStyle(viewport, "::-webkit-scrollbar").display).toBe("none");
  });

  it("draws an action as a ghost button in a row and a secondary one on a tile", async () => {
    mount("horizontal");
    const ghost = getComputedStyle(button("Remove floor-plan.pdf")).backgroundColor;
    expect(ghost).toBe("rgba(0, 0, 0, 0)");
    const { stop } = mount("vertical");
    const tiles = page.getByRole("button", { name: "Remove floor-plan.pdf", exact: true }).elements();
    expect(getComputedStyle(tiles[1] ?? document.body).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    await stop();
  });
});
