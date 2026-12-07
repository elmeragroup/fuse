import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import "../dist/styles.css";
import "../dist/themes.css";
import { FieldSet } from "../src/field";
import { TextField } from "../src/text-field";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's text-field.browser.test.tsx and
// text-field.clipboard.browser.test.tsx: the input named by its label and described by the
// description and the error, the string each edit reports, the model's value kept across a
// refused edit and a native form reset, digits only under the numeric filter, a read-only input
// that keeps focus and takes no edits, the pending and success marks without a label, a label
// click that focuses the input, a disabled field out of the tab order, a disabled Field.Set, and
// a hidden field. The required message comes from FieldFrame's and React Fuse's required-message
// suites.

const EmailProps = Schema.Struct({
  label: Schema.NullOr(Schema.String),
  ariaLabel: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  invalid: Schema.Boolean,
  disabled: Schema.Boolean,
  fieldDisabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  required: Schema.Boolean,
  requiredMessage: Schema.NullOr(Schema.String),
  pending: Schema.Boolean,
  success: Schema.Boolean,
  variant: Schema.NullOr(Schema.Literals(["card", "inline"])),
  icon: Schema.Boolean,
  value: Schema.String,
  /** Whether the model stores what `onUpdate` reports. */
  accepts: Schema.Boolean,
  numeric: Schema.Boolean,
  /** The input's `maxlength`, or `null` for none. */
  maxLength: Schema.NullOr(Schema.Finite),
  hidden: Schema.Boolean,
});

type EmailOptions = typeof EmailProps.Type;

const DEFAULTS: EmailOptions = {
  label: "Email",
  ariaLabel: null,
  description: null,
  error: null,
  invalid: false,
  disabled: false,
  fieldDisabled: false,
  readOnly: false,
  required: false,
  requiredMessage: null,
  pending: false,
  success: false,
  variant: null,
  icon: false,
  value: "",
  accepts: true,
  numeric: false,
  maxLength: null,
  hidden: false,
};

const EmailMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/**
 * A form named "Signup" with a "Before" button, a Fuse TextField in a Fuse FieldSet, whose value
 * lives in the model unless it refuses edits, and an "After" button, with the value it holds in an
 * output named "Held".
 */
const Email = Html.component({
  name: "EmailFixture",
  props: EmailProps,
  model: Schema.Struct({ value: Schema.String }),
  message: EmailMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Updated: ($, { value }) => $.evolve({ value: (held) => ($.props.accepts ? value : held) }) },
  view: (h, model) => {
    const p = h.props;
    return h.form.attr("aria-label", "Signup").children(
      h.button.attr("type", "button").children("Before"),
      FieldSet(h, {
        props: { disabled: p.fieldDisabled ? true : undefined },
        view: (set) =>
          set.root(h.fieldset).children(
            TextField(h, {
              props: { value: model.value, disabled: p.disabled, readOnly: p.readOnly, required: p.required },
              onUpdate: ({ value }) => EmailMessage.Updated({ value }),
              element: (p.ariaLabel === null
                ? h.input.attr("name", "email")
                : h.input.attr("aria-label", p.ariaLabel)
              ).attr("maxlength", p.maxLength === null ? undefined : String(p.maxLength)),
              label: p.label ?? undefined,
              description: p.description ?? undefined,
              errorMessage: p.error ?? undefined,
              requiredMessage: p.requiredMessage ?? undefined,
              invalid: p.invalid,
              pending: p.pending,
              success: p.success,
              variant: p.variant ?? undefined,
              filter: p.numeric ? "numeric" : undefined,
              hidden: p.hidden,
              icon: p.icon ? h.span.attr("aria-hidden", "true").children("@") : undefined,
            })
          ),
      }),
      h.button.attr("type", "button").children("After"),
      h.output.attr("aria-label", "Held").children(model.value)
    );
  },
});

const mountEmail = (options: Partial<EmailOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Email, { ...DEFAULTS, ...options }, container, { key }));

const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });

const element = (locator: ReturnType<typeof textbox>): HTMLElement => {
  const node = locator.element();
  if (!(node instanceof HTMLElement)) throw new Error("Expected an element");
  return node;
};

describe("TextField", () => {
  it("names the input by its label and describes it by the description and the error", async () => {
    const { host } = mountEmail({
      description: "Work address preferred.",
      invalid: true,
      error: "Enter a work email.",
    });
    const input = textbox("Email");
    await expect.element(input).toHaveAttribute("data-slot", "input");
    await expect.element(input).toHaveAttribute("aria-invalid", "true");
    await expect.element(input).toHaveAccessibleDescription("Work address preferred. Enter a work email.");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Enter a work email.");
    await assertNoAxeViolations(host);
  });

  it("reports each edit as a string the model stores", async () => {
    mountEmail();
    await userEvent.fill(textbox("Email"), "ada@example.com");
    await expect.element(page.getByRole("status", { name: "Held" })).toHaveTextContent("ada@example.com");
    await expect.element(textbox("Email")).toHaveValue("ada@example.com");
  });

  it("keeps the model's value when the model refuses an edit and after a native form reset", async () => {
    const refusing = mountEmail({ label: "Pin", value: "123", accepts: false });
    await userEvent.type(textbox("Pin"), "4");
    await expect.element(textbox("Pin")).toHaveValue("123");

    refusing.host.querySelector("form")?.reset();
    await expect.element(textbox("Pin")).toHaveValue("123");

    const { host } = mountEmail({ value: "ada@example.com" });
    await userEvent.fill(textbox("Email"), "grace@example.com");
    host.querySelector("form")?.reset();
    await expect.element(textbox("Email")).toHaveValue("grace@example.com");
  });

  it("keeps digits only under the numeric filter, typed or pasted", async () => {
    mountEmail({ label: "Phone", numeric: true });
    await expect.element(textbox("Phone")).toHaveAttribute("inputmode", "numeric");
    await userEvent.type(textbox("Phone"), "4a5");
    await expect.element(textbox("Phone")).toHaveValue("45");
    await expect.element(page.getByRole("status", { name: "Held" })).toHaveTextContent("45");
    await userEvent.fill(textbox("Phone"), "912 34 567");
    await expect.element(textbox("Phone")).toHaveValue("91234567");
  });

  it("counts maxLength in digits under the numeric filter, so a run with separators keeps its digits", async () => {
    mountEmail({ label: "Phone", numeric: true, maxLength: 8 });
    await userEvent.fill(textbox("Phone"), "912 34 567");
    await expect.element(textbox("Phone")).toHaveValue("91234567");
    await expect.element(page.getByRole("status", { name: "Held" })).toHaveTextContent("91234567");
    // A full field takes nothing more.
    const input = element(textbox("Phone"));
    if (!(input instanceof HTMLInputElement)) throw new Error("expected an <input> named Phone");
    input.setSelectionRange(8, 8);
    await userEvent.keyboard("9");
    await expect.element(textbox("Phone")).toHaveValue("91234567");
  });

  it("keeps a read-only input focusable without accepting typed changes", async () => {
    mountEmail({ readOnly: true, value: "Stay" });
    const input = element(textbox("Email"));
    expect(input).toHaveProperty("readOnly", true);
    input.focus();
    expect(document.activeElement).toBe(input);
    await userEvent.keyboard("x");
    expect(input).toHaveProperty("value", "Stay");
  });

  it.each([
    { state: "pending", marks: { pending: true }, spins: true },
    { state: "successful", marks: { pending: true, success: true }, spins: false },
  ])("shows one mark for a $state field without a label", async ({ marks, spins }) => {
    const { host } = mountEmail({ label: null, ariaLabel: "Status", ...marks });
    await expect.element(textbox("Status")).toBeInTheDocument();
    const svgs = [...host.querySelectorAll('[data-slot="field"] svg')];
    expect(svgs).toHaveLength(2);
    // The crossfade eases the marks' opacity, so read it once those transitions end. The spin
    // never ends, so it is left out of the wait.
    await Promise.allSettled(
      svgs.flatMap((svg) =>
        svg
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition)
          .map((animation) => animation.finished)
      )
    );
    const shown = svgs.filter((svg) => getComputedStyle(svg).opacity === "1");
    expect(shown).toHaveLength(1);
    const animation = shown.map((svg) => getComputedStyle(svg).animationName);
    if (spins) expect(animation).not.toEqual(["none"]);
    else expect(animation).toEqual(["none"]);
  });

  it("moves focus from the label to the input, and Tab skips a disabled field", async () => {
    mountEmail();
    mountEmail({ label: "Off", disabled: true });
    await userEvent.click(page.getByText("Email", { exact: true }));
    expect(document.activeElement).toBe(element(textbox("Email")));
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(page.getByRole("button", { name: "After" }).first().element());
    await userEvent.keyboard("{Tab}{Tab}");
    expect(document.activeElement).toBe(page.getByRole("button", { name: "After" }).last().element());
    expect(element(textbox("Off"))).toHaveProperty("disabled", true);
  });

  it("disables the input inside a disabled FieldSet", async () => {
    mountEmail({ fieldDisabled: true });
    await expect.element(textbox("Email")).toBeDisabled();
  });

  it("hides the whole field and its input", async () => {
    const { host } = mountEmail({ hidden: true });
    const root = host.querySelector<HTMLElement>('[data-slot="field"]');
    await expect.element(root).not.toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Email", exact: true })).not.toBeInTheDocument();
    expect(host.querySelector("input")).toHaveProperty("hidden", true);
  });

  it.each([
    [null, "Fill out this field."],
    ["Enter your email.", "Enter your email."],
  ])("words a required field left empty as %s", async (requiredMessage, message) => {
    mountEmail({ required: true, invalid: true, requiredMessage });
    await expect.element(textbox("Email")).toHaveAttribute("required");
    await expect.element(page.getByRole("alert")).toHaveTextContent(message);
    await expect.element(textbox("Email")).toHaveAccessibleDescription(message);
  });

  it("lays a card's description beside the input and its error under both, with the icon at the input's end", async () => {
    const { host } = mountEmail({
      variant: "card",
      description: "Estimated kWh",
      invalid: true,
      error: "Too high.",
      icon: true,
    });
    const root = host.querySelector<HTMLElement>('[data-slot="field"]');
    await expect.element(root).toHaveAttribute("data-variant", "card");
    const input = element(textbox("Email")).getBoundingClientRect();
    const description = element(page.getByText("Estimated kWh")).getBoundingClientRect();
    const error = element(page.getByRole("alert")).getBoundingClientRect();
    const icon = element(page.getByText("@")).getBoundingClientRect();
    expect(description.left).toBeGreaterThanOrEqual(input.right);
    expect(error.top).toBeGreaterThanOrEqual(Math.max(input.bottom, description.bottom));
    expect(icon.right).toBeLessThanOrEqual(input.right);
    expect(icon.left).toBeGreaterThan(input.left + input.width / 2);
  });
});
