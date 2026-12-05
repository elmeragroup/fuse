import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectTargetBoxes } from "../../fuse/test/target-size.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { InputGroup } from "../src/input-group";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's input-group.browser.test.tsx: the Root as the one group
// around a marked control, the parts' slots, the addon's click that focuses the group's own control
// but not through a nested button, label or field, the addon button's `type="button"`, and an
// enabled field beside a disabled addon button, and the numeric filter beside a text addon. The compact sizes come from its input-group.test.ts.

const Fields = Schema.Struct({
  account: Schema.String,
  query: Schema.String,
  message: Schema.String,
  total: Schema.String,
  nested: Schema.String,
  address: Schema.String,
  meter: Schema.String,
  phone: Schema.String,
});
type Field = keyof typeof Fields.Type;

const GroupMessage = UiSchema.TaggedEnum({
  Updated: {
    field: Schema.Literals(["account", "query", "message", "total", "nested", "address", "meter", "phone"]),
    value: Schema.String,
  },
  Pressed: { name: Schema.String },
  Submitted: {},
});

/** One InputGroup per React Fuse case, whose values and presses live in the model. */
const Groups = Html.component({
  name: "InputGroupFixture",
  model: Schema.Struct({ fields: Fields, events: Schema.Array(Schema.String) }),
  message: GroupMessage,
}).make({
  init: () => ({
    fields: { account: "", query: "", message: "", total: "", nested: "", address: "", meter: "", phone: "" },
    events: [],
  }),
  update: {
    Updated: ($, { field, value }) => $.evolve({ fields: (fields) => ({ ...fields, [field]: value }) }),
    Pressed: ($, { name }) => $.evolve({ events: (events) => [...events, name] }),
    Submitted: ($) => $.evolve({ events: (events) => [...events, "submit"] }),
  },
  view: (h, model) => {
    const input = (field: Field, name: string, element = h.input) =>
      InputGroup.Input(h, {
        element: element.attr("aria-label", name),
        props: { value: model.fields[field] },
        onUpdate: ({ value }) => GroupMessage.Updated({ field, value }),
      });
    return h.div.children(
      InputGroup.Root(h.div).children(
        InputGroup.Addon(h.div).children(InputGroup.Text(h.span).children("NO")),
        input("account", "Account")
      ),
      InputGroup.Root(h.div).children(
        InputGroup.Addon(h.div).children(InputGroup.Text(h.span).children("Search")),
        input("query", "Query", h.input.attr("data-slot", "search-query")),
        InputGroup.Addon(h.div, { align: "inline-end" }).children(
          InputGroup.Button(h, { onPress: GroupMessage.Pressed({ name: "clear" }) }).children("Clear"),
          InputGroup.Button(h, {
            size: "icon-sm",
            element: h.button.attr("aria-label", "Paste"),
          }).children("P")
        )
      ),
      InputGroup.Root(h.div).children(
        InputGroup.Textarea(h, {
          element: h.textarea.attrs({ "aria-label": "Message", "data-slot": "message-body" }),
          props: { value: model.fields.message },
          onUpdate: ({ value }) => GroupMessage.Updated({ field: "message", value }),
        }),
        InputGroup.Addon(h.div, { align: "block-end" }).children(InputGroup.Text(h.span).children("0/200"))
      ),
      InputGroup.Root(h.div).children(
        InputGroup.Addon(h.div).children(
          InputGroup.Text(h.span).children("Amount"),
          h.label.attr("for", "addon-quantity").children("Quantity"),
          h.input
            .attrs({ id: "addon-quantity" })
            .value(model.fields.nested)
            .on("input", ({ value }) => GroupMessage.Updated({ field: "nested", value }))
        ),
        input("total", "Total"),
        InputGroup.Addon(h.div, { align: "inline-end" }).children(InputGroup.Text(h.span).children("kr"))
      ),
      h.form
        .attr("aria-label", "Address form")
        .on("submit", GroupMessage.Submitted())
        .children(
          InputGroup.Root(h.div).children(
            input("address", "Address"),
            InputGroup.Addon(h.div, { align: "inline-end" }).children(
              InputGroup.Button(h, { onPress: GroupMessage.Pressed({ name: "look-up" }) }).children("Look up")
            )
          )
        ),
      InputGroup.Root(h.div, { size: "sm" }).children(
        input("meter", "Editable meter"),
        InputGroup.Addon(h.div, { align: "inline-end" }).children(
          InputGroup.Button(h, { props: { disabled: true } }).children("Copy meter")
        )
      ),
      InputGroup.Root(h.div).children(
        InputGroup.Addon(h.div).children(InputGroup.Text(h.span).children("+47")),
        InputGroup.Input(h, {
          element: h.input.attrs({ "aria-label": "Phone", maxlength: "8" }),
          props: { value: model.fields.phone },
          onUpdate: ({ value }) => GroupMessage.Updated({ field: "phone", value }),
          filter: "numeric",
        })
      ),
      h.output.attr("aria-label", "Phone digits").children(model.fields.phone),
      h.output.attr("aria-label", "Events").children(model.events.join(","))
    );
  },
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Groups, {}, container, { key }));

const textbox = (name: string) => page.getByRole("textbox", { name, exact: true }).element();
const button = (name: string) => page.getByRole("button", { name, exact: true }).element();
const events = () => page.getByRole("status", { name: "Events" }).element().textContent;
const rootOf = (element: Element) => {
  const root = element.closest('[data-slot="input-group"]');
  if (!(root instanceof HTMLElement)) throw new Error("Expected the group around the element");
  return root;
};

describe("InputGroup", () => {
  it("draws the group chrome around a marked control, with the root as its only group, and passes axe", async () => {
    const { host } = mount();
    const control = textbox("Account");
    const root = rootOf(control);
    const text = page.getByText("NO", { exact: true }).element();
    // One group per input group: the addon is a rail inside the root, not a group of its own.
    expect(page.getByRole("group").elements()).toContain(root);
    expect(page.getByRole("group").elements()).not.toContain(text.parentElement);
    expect(root.getAttribute("data-size")).toBe("default");
    expect(text.parentElement?.getAttribute("data-slot")).toBe("input-group-addon");
    expect(text.parentElement?.getAttribute("data-align")).toBe("inline-start");
    expect(text.getAttribute("data-slot")).toBe("input-group-text");
    expect(control.getAttribute("data-slot")).toBe("input-group-control");
    expect(control.hasAttribute("data-focus-ring-control")).toBe(true);
    await assertNoAxeViolations(host);
  });

  it("focuses the control from the addon's chrome, finding it without its slot, but not through a nested button", async () => {
    mount();
    const control = textbox("Query");
    expect(control.getAttribute("data-slot")).toBe("search-query");
    await userEvent.click(page.getByText("Search", { exact: true }));
    expect(document.activeElement).toBe(control);

    control.blur();
    await userEvent.click(button("Clear"));
    expect(document.activeElement).not.toBe(control);
    expect(events()).toBe("clear");
  });

  it("focuses the group's own control from addon chrome, leaving a label or field nested in an addon its own focus", async () => {
    mount();
    expect(textbox("Message").getAttribute("data-slot")).toBe("message-body");
    await userEvent.click(page.getByText("0/200", { exact: true }));
    expect(document.activeElement).toBe(textbox("Message"));

    await userEvent.click(page.getByText("kr", { exact: true }));
    expect(document.activeElement).toBe(textbox("Total"));

    await userEvent.click(page.getByText("Quantity", { exact: true }));
    expect(document.activeElement).toBe(textbox("Quantity"));
    await userEvent.keyboard("42");
    await expect.element(page.getByRole("textbox", { name: "Quantity" })).toHaveValue("42");
    await expect.element(page.getByRole("textbox", { name: "Total" })).toHaveValue("");

    await userEvent.click(page.getByText("Amount", { exact: true }));
    expect(document.activeElement).toBe(textbox("Total"));
  });

  it("defaults the addon button to type=button so Enter in the input never presses it", async () => {
    mount();
    expect(button("Look up").getAttribute("type")).toBe("button");
    textbox("Address").focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(events).toBe("submit");
  });

  it("keeps an enabled field editable and undimmed beside a disabled addon button", async () => {
    mount();
    expect(getComputedStyle(rootOf(textbox("Editable meter"))).opacity).toBe("1");
    await userEvent.fill(page.getByRole("textbox", { name: "Editable meter" }), "12345");
    await expect.element(page.getByRole("textbox", { name: "Editable meter" })).toHaveValue("12345");
    expect(button("Copy meter").matches(":disabled")).toBe(true);
  });

  it("filters the input to digits beside a text addon, counting maxLength in digits", async () => {
    mount();
    const phone = textbox("Phone");
    if (!(phone instanceof HTMLInputElement)) throw new Error("expected an <input> named Phone");
    expect(phone).toHaveProperty("inputMode", "numeric");

    await userEvent.type(page.getByRole("textbox", { name: "Phone", exact: true }), "9a1");
    await expect.element(page.getByRole("textbox", { name: "Phone", exact: true })).toHaveValue("91");

    // A dictated run with separators: six digits fit after the two typed ones.
    phone.setSelectionRange(2, 2);
    phone.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: "234 567 8",
        bubbles: true,
        cancelable: true,
      })
    );
    await expect.element(page.getByRole("textbox", { name: "Phone", exact: true })).toHaveValue("91234567");
    await expect.element(page.getByRole("status", { name: "Phone digits" })).toHaveTextContent("91234567");
  });

  it("sizes the addon buttons from the addon axis over Button's own size, at both densities", () => {
    mount();
    // Unit under test: the addon button's box. Oracle: the addon axis of React Fuse's recipe, where
    // `icon-sm` is the group's inner square and `xs` is below the field box's height.
    expect(button("Paste").getAttribute("data-size")).toBe("icon-sm");
    expect(button("Clear").getAttribute("data-size")).toBe("xs");
    for (const density of DENSITIES) {
      document.documentElement.setAttribute("data-density", density);
      const paste = button("Paste").getBoundingClientRect();
      const clear = button("Clear").getBoundingClientRect();
      const field = rootOf(button("Paste")).getBoundingClientRect();
      expect(paste.width, density).toBe(paste.height);
      expect(paste.height, density).toBeLessThan(field.height);
      expect(clear.height, density).toBeLessThan(field.height);
      expectTargetBoxes([button("Paste"), button("Clear")], density);
    }
    document.documentElement.removeAttribute("data-density");
  });
});
