import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { DENSITIES } from "@elmeragroup/fuse-core/theme/density";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { expectTargetBoxes } from "../../fuse/test/target-size.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { Input } from "../src/input";
import { InputGroup } from "../src/input-group";
import { Textarea } from "../src/textarea";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's input-group.browser.test.tsx: the Root as the one group
// around a marked control, the parts' slots, the addon's click that focuses the group's own control
// but not through a nested button, label or field, the addon button's `type="button"`, and an
// enabled field beside a disabled addon button, and the numeric filter beside a text addon. The compact sizes come from its input-group.test.ts.
// The Root's element and the filtered input's element each carry a mount of the consumer's, as
// React Fuse's `ref` on them would, which runs beside the group's click and the filter's rule.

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
  Mounted: { name: Schema.String },
  ToggledPhoneFilter: {},
});

/** The consumer's own mounts, on the Query group's root and on the filtered Phone input. */
const MarkRootMounted = Mount.make("Test.MarkRootMounted", {}, () =>
  Effect.succeed(GroupMessage.Mounted({ name: "root" }))
);
const MarkPhoneMounted = Mount.make("Test.MarkPhoneMounted", {}, () =>
  Effect.succeed(GroupMessage.Mounted({ name: "phone" }))
);

/** One InputGroup per React Fuse case, whose values and presses live in the model. */
const Groups = Html.component({
  name: "InputGroupFixture",
  model: Schema.Struct({
    fields: Fields,
    events: Schema.Array(Schema.String),
    mounted: Schema.Array(Schema.String),
    /** Whether the Phone input keeps digits only. F2 in the input turns it on or off. */
    phoneNumeric: Schema.Boolean,
  }),
  message: GroupMessage,
}).make({
  init: () => ({
    fields: { account: "", query: "", message: "", total: "", nested: "", address: "", meter: "", phone: "" },
    events: [],
    mounted: [],
    phoneNumeric: true,
  }),
  update: {
    Updated: ($, { field, value }) => $.evolve({ fields: (fields) => ({ ...fields, [field]: value }) }),
    Pressed: ($, { name }) => $.evolve({ events: (events) => [...events, name] }),
    Submitted: ($) => $.evolve({ events: (events) => [...events, "submit"] }),
    Mounted: ($, { name }) => $.evolve({ mounted: (mounted) => [...mounted, name].toSorted() }),
    ToggledPhoneFilter: ($) => $.evolve({ phoneNumeric: (numeric) => !numeric }),
  },
  view: (h, model) => {
    const input = (field: Field, name: string, element = h.input) =>
      InputGroup.Input(h, {
        element: element.attr("aria-label", name),
        props: { value: model.fields[field] },
        onUpdate: ({ value }) => GroupMessage.Updated({ field, value }),
      });
    return h.div.children(
      InputGroup.Root(h, {
        key: "account",
        children: [
          InputGroup.Addon(h.div).children(InputGroup.Text(h.span).children("NO")),
          input("account", "Account"),
        ],
      }),
      InputGroup.Root(h, {
        key: "query",
        element: h.div.onMount(MarkRootMounted()),
        children: [
          InputGroup.Addon(h.div).children(InputGroup.Text(h.span).children("Search")),
          input("query", "Query", h.input.attr("data-slot", "search-query")),
          InputGroup.Addon(h.div, { align: "inline-end" }).children(
            InputGroup.Button(h, { onPress: GroupMessage.Pressed({ name: "clear" }) }).children("Clear"),
            InputGroup.Button(h, {
              size: "icon-sm",
              element: h.button.attr("aria-label", "Paste"),
            }).children("P")
          ),
        ],
      }),
      InputGroup.Root(h, {
        key: "message",
        children: [
          InputGroup.Textarea(h, {
            element: h.textarea.attrs({ "aria-label": "Message", "data-slot": "message-body" }),
            props: { value: model.fields.message },
            onUpdate: ({ value }) => GroupMessage.Updated({ field: "message", value }),
          }),
          InputGroup.Addon(h.div, { align: "block-end" }).children(InputGroup.Text(h.span).children("0/200")),
        ],
      }),
      InputGroup.Root(h, {
        key: "total",
        children: [
          InputGroup.Addon(h.div).children(
            InputGroup.Text(h.span).children("Amount"),
            h.label.attr("for", "addon-quantity").children("Quantity"),
            h.input
              .attrs({ id: "addon-quantity" })
              .value(model.fields.nested)
              .on("input", ({ value }) => GroupMessage.Updated({ field: "nested", value }))
          ),
          input("total", "Total"),
          InputGroup.Addon(h.div, { align: "inline-end" }).children(InputGroup.Text(h.span).children("kr")),
        ],
      }),
      h.form
        .attr("aria-label", "Address form")
        .on("submit", GroupMessage.Submitted())
        .children(
          InputGroup.Root(h, {
            key: "address",
            children: [
              input("address", "Address"),
              InputGroup.Addon(h.div, { align: "inline-end" }).children(
                InputGroup.Button(h, { onPress: GroupMessage.Pressed({ name: "look-up" }) }).children(
                  "Look up"
                )
              ),
            ],
          })
        ),
      InputGroup.Root(h, {
        key: "meter",
        size: "sm",
        children: [
          input("meter", "Editable meter"),
          InputGroup.Addon(h.div, { align: "inline-end" }).children(
            InputGroup.Button(h, { props: { disabled: true } }).children("Copy meter")
          ),
        ],
      }),
      InputGroup.Root(h, {
        key: "phone",
        children: [
          InputGroup.Addon(h.div).children(InputGroup.Text(h.span).children("+47")),
          InputGroup.Input(h, {
            element: h.input
              .attrs({ "aria-label": "Phone", maxlength: "8" })
              .on("keydown", ({ key }) => (key === "F2" ? GroupMessage.ToggledPhoneFilter() : undefined))
              .onMount(MarkPhoneMounted()),
            props: { value: model.fields.phone },
            onUpdate: ({ value }) => GroupMessage.Updated({ field: "phone", value }),
            filter: model.phoneNumeric ? "numeric" : "off",
          }),
        ],
      }),
      h.output.attr("aria-label", "Phone digits").children(model.fields.phone),
      h.output.attr("aria-label", "Events").children(model.events.join(",")),
      h.output.attr("aria-label", "Mounts").children(model.mounted.join(","))
    );
  },
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(Groups, {}, container, { key }));

const SiblingValues = Schema.Struct({
  notes: Schema.String,
  body: Schema.String,
  count: Schema.String,
  units: Schema.String,
  first: Schema.String,
  second: Schema.String,
});
type SiblingField = keyof typeof SiblingValues.Type;

const SiblingMessage = UiSchema.TaggedEnum({
  Updated: {
    field: Schema.Literals(["notes", "body", "count", "units", "first", "second"]),
    value: Schema.String,
  },
  Swapped: {},
});

/**
 * Side by side with no `key` option: a Textarea and an `InputGroup.Textarea`, a numeric Input and a
 * numeric `InputGroup.Input`, and two `InputGroup.Root`s keyed only through their own `h.div.key`,
 * which Swap reorders.
 */
const Siblings = Html.component({
  name: "InputGroupSiblings",
  model: Schema.Struct({ values: SiblingValues, swapped: Schema.Boolean }),
  message: SiblingMessage,
}).make({
  init: () => ({
    values: { notes: "", body: "", count: "", units: "", first: "", second: "" },
    swapped: false,
  }),
  update: {
    Updated: ($, { field, value }) => $.evolve({ values: (values) => ({ ...values, [field]: value }) }),
    Swapped: ($) => $.evolve({ swapped: (swapped) => !swapped }),
  },
  view: (h, model) => {
    const edit =
      (field: SiblingField) =>
      ({ value }: { readonly value: string }) =>
        SiblingMessage.Updated({ field, value });
    const root = (key: string, field: SiblingField, name: string) =>
      InputGroup.Root(h, {
        element: h.div.key(key),
        children: [
          InputGroup.Input(h, {
            element: h.input.attr("aria-label", name),
            props: { value: model.values[field] },
            onUpdate: edit(field),
          }),
        ],
      });
    const roots = [root("first", "first", "First"), root("second", "second", "Second")];
    return h.div.children(
      Textarea(h, {
        element: h.textarea.attr("aria-label", "Notes"),
        props: { value: model.values.notes },
        onUpdate: edit("notes"),
      }),
      InputGroup.Textarea(h, {
        element: h.textarea.attr("aria-label", "Body"),
        props: { value: model.values.body },
        onUpdate: edit("body"),
      }),
      Input(h, {
        element: h.input.attr("aria-label", "Count"),
        props: { value: model.values.count },
        onUpdate: edit("count"),
        filter: "numeric",
      }),
      InputGroup.Input(h, {
        element: h.input.attr("aria-label", "Units"),
        props: { value: model.values.units },
        onUpdate: edit("units"),
        filter: "numeric",
      }),
      ...(model.swapped ? roots.toReversed() : roots),
      h.button.attr("type", "button").on("click", SiblingMessage.Swapped()).children("Swap"),
      h.output.attr("aria-label", "Values").children(JSON.stringify(model.values))
    );
  },
});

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
    // The consumer's mount on the Root's element ran, beside the group's own click.
    await expect.element(page.getByRole("status", { name: "Mounts" })).toHaveTextContent("phone,root");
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

  it("keeps the same input, its focus and its selection while the numeric filter turns off and on", async () => {
    mount();
    await userEvent.type(page.getByRole("textbox", { name: "Phone", exact: true }), "9123");
    const phone = textbox("Phone");
    if (!(phone instanceof HTMLInputElement)) throw new Error("expected an <input> named Phone");
    phone.setSelectionRange(1, 3);
    await userEvent.keyboard("{F2}");
    await expect
      .element(page.getByRole("textbox", { name: "Phone", exact: true }))
      .not.toHaveAttribute("inputmode");
    await userEvent.keyboard("a");
    await expect.element(page.getByRole("status", { name: "Phone digits" })).toHaveTextContent("9a3");
    expect(textbox("Phone")).toBe(phone);
    expect(document.activeElement).toBe(phone);
    await userEvent.keyboard("{F2}");
    await expect
      .element(page.getByRole("textbox", { name: "Phone", exact: true }))
      .toHaveAttribute("inputmode", "numeric");
    expect(textbox("Phone")).toBe(phone);
    expect(document.activeElement).toBe(phone);
    expect([phone.selectionStart, phone.selectionEnd]).toEqual([2, 2]);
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

describe("InputGroup beside its siblings", () => {
  it("keeps each sibling family's owner apart, and a Root keyed through its element in place as it moves", async () => {
    // Each family's owner has its own name, and a Root takes its element's key, so two owners with
    // no `key` option side by side neither collide nor trade state.
    mountEffect((container, key) => BrowserHost.mount(Siblings, {}, container, { key }));
    await userEvent.type(page.getByRole("textbox", { name: "Notes", exact: true }), "n");
    await userEvent.type(page.getByRole("textbox", { name: "Body", exact: true }), "b");
    await userEvent.type(page.getByRole("textbox", { name: "Count", exact: true }), "a1");
    await userEvent.type(page.getByRole("textbox", { name: "Units", exact: true }), "u2");
    await userEvent.type(page.getByRole("textbox", { name: "First", exact: true }), "f");
    await userEvent.type(page.getByRole("textbox", { name: "Second", exact: true }), "s");
    await expect
      .element(page.getByRole("status", { name: "Values" }))
      .toHaveTextContent(
        JSON.stringify({ notes: "n", body: "b", count: "1", units: "2", first: "f", second: "s" })
      );
    const first = textbox("First");
    const second = textbox("Second");
    await userEvent.click(button("Swap"));
    await expect
      .poll(() =>
        [...document.querySelectorAll("input[aria-label]")].map((input) => input.getAttribute("aria-label"))
      )
      .toEqual(["Count", "Units", "Second", "First"]);
    expect(textbox("First")).toBe(first);
    expect(textbox("Second")).toBe(second);
  });
});
