import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import { Field } from "../src/field";
import { Textarea } from "../src/textarea";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's textarea.browser.test.tsx: a bare Textarea in a Field root
// gets no name, one drawn on the Field's control is named and described, and the box is at least
// 64px tall. The value and form expectations are the kit Input's, as for Fuse's Input. An `input`
// handler on the element runs beside `onUpdate`, as React Fuse's `onChange` runs beside the caller's.

const NotesMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String }, Typed: {} });

const Notes = Html.component({
  name: "Notes",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({ notes: Schema.String, typed: Schema.Finite }),
  message: NotesMessage,
}).make({
  init: () => ({ notes: "Ring first", typed: 0 }),
  update: {
    Updated: ($, { value }) => $.evolve({ notes: value }),
    Typed: ($) => $.evolve({ typed: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.form.attr("aria-label", "Delivery").children(
      Field(h, {
        key: "bare",
        props: { described: true },
        view: (field) =>
          field
            .root(h.div)
            .children(
              field.label(h.label).children("Bare"),
              Textarea(h, { key: "bare", element: h.textarea.attr("name", "bare"), props: { value: "" } })
            ),
      }),
      Field(h, {
        key: "notes",
        props: { described: true },
        view: (field) =>
          field.root(h.div).children(
            field.label(h.label).children("Notes"),
            Textarea(h, {
              key: "notes",
              // The consumer's own `input` handler, beside `onUpdate`.
              element: field.control(h.textarea.attr("name", "notes").on("input", NotesMessage.Typed())),
              size: "sm",
              props: { value: model.notes, disabled: h.props.disabled },
              onUpdate: ({ value }) => NotesMessage.Updated({ value }),
            }),
            field.description(h.p).children("Optional")
          ),
      }),
      h.output.attr("aria-label", "Saved notes").children(model.notes),
      h.output.attr("aria-label", "Typed").children(String(model.typed))
    ),
});

const mount = (disabled: boolean) =>
  mountEffect((container, key) => BrowserHost.mount(Notes, { disabled }, container, { key }));

function entries(host: Element): Array<[string, string]> {
  const form = host.querySelector("form");
  if (form === null) throw new Error("Expected the form");
  return [...new FormData(form).entries()].map(([name, value]) => [
    name,
    value instanceof File ? value.name : value,
  ]);
}

const notes = () => page.getByRole("textbox", { name: "Notes", exact: true });

describe("Textarea", () => {
  it("is named and described only on the Field's control, reports each edit, and passes axe", async () => {
    const { host } = mount(false);
    await expect.element(notes()).toHaveValue("Ring first");
    await expect.element(notes()).toHaveAttribute("data-slot", "textarea");
    await expect.element(notes()).toHaveAttribute("data-size", "sm");
    expect(notes().element().getAttribute("aria-describedby")).toBeTruthy();
    expect(page.getByRole("textbox", { name: "Bare", exact: true }).query()).toBeNull();
    await userEvent.fill(notes(), "Leave at the door\nThanks");
    await expect
      .element(page.getByRole("status", { name: "Saved notes" }))
      .toHaveTextContent("Leave at the door Thanks");
    expect(entries(host)).toEqual([
      ["bare", ""],
      ["notes", "Leave at the door\nThanks"],
    ]);
    // The bare textarea has no name by design, which axe reports, so only the named one is checked.
    await assertNoAxeViolations(notes().element());
  });

  it("runs an input handler on its element beside onUpdate, once each per edit", async () => {
    mount(false);
    await userEvent.type(notes(), "!");
    await expect.element(page.getByRole("status", { name: "Saved notes" })).toHaveTextContent("Ring first!");
    await expect.element(page.getByRole("status", { name: "Typed" })).toHaveTextContent("1");
    await expect.element(notes()).toHaveValue("Ring first!");
  });

  it("is at least 64px tall and grows with its text", async () => {
    mount(false);
    await expect.element(notes()).toBeInTheDocument();
    const area = notes().element();
    expect(Number.parseFloat(getComputedStyle(area).minHeight)).toBe(64);
    const resting = area.getBoundingClientRect().height;
    await userEvent.fill(notes(), "1\n2\n3\n4\n5\n6\n7\n8");
    await expect.poll(() => area.getBoundingClientRect().height).toBeGreaterThan(resting);
  });

  it("is left out of its form's submission and sends nothing while disabled", async () => {
    const { host } = mount(true);
    await expect.element(notes()).toBeDisabled();
    await expect.element(notes()).toHaveAttribute("data-disabled", "");
    expect(entries(host)).toEqual([["bare", ""]]);
  });
});
