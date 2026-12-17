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
import { LocaleProvider, SupportedLocaleSchema } from "../src/locale-provider";
import { TextareaField } from "../src/textarea-field";
import { mountEffect } from "./mount";

// Expectations come from React Fuse's textarea-field.browser.test.tsx: the textarea named by its
// label and described by the description and the error, the string each edit reports, the
// native maxlength that caps the text and the counter that follows it, `0/0` included, the
// native disabled and required states, a disabled Field.Set, no label row without a label or a
// counter, and the root's and the textarea's own classes.

const BioProps = Schema.Struct({
  provider: Schema.NullOr(SupportedLocaleSchema),
  label: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  invalid: Schema.Boolean,
  disabled: Schema.Boolean,
  fieldDisabled: Schema.Boolean,
  required: Schema.Boolean,
  maxLength: Schema.NullOr(Schema.Int),
  value: Schema.String,
  /** Whether the model stores what `onUpdate` reports. */
  accepts: Schema.Boolean,
});

type BioOptions = typeof BioProps.Type;

const DEFAULTS: BioOptions = {
  provider: null,
  label: "Bio",
  description: null,
  error: null,
  invalid: false,
  disabled: false,
  fieldDisabled: false,
  required: false,
  maxLength: null,
  value: "",
  accepts: true,
};

const BioMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/**
 * A Fuse TextareaField with the root class `root-marker` and the textarea's `data-marker`, in a
 * Fuse FieldSet in a form named "Profile", whose value lives in the model unless it refuses edits.
 * Without a label, the textarea is named "Bare".
 */
const Bio = Html.component({
  name: "BioFixture",
  props: BioProps,
  model: Schema.Struct({ value: Schema.String }),
  message: BioMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Updated: ($, { value }) => $.evolve({ value: (held) => ($.props.accepts ? value : held) }) },
  view: (h, model) => {
    const p = h.props;
    const body = h.form.attr("aria-label", "Profile").children(
      FieldSet(h, {
        props: { disabled: p.fieldDisabled ? true : undefined },
        view: (set) =>
          set.root(h.fieldset).children(
            TextareaField(h, {
              props: { value: model.value, disabled: p.disabled, required: p.required },
              onUpdate: ({ value }) => BioMessage.Updated({ value }),
              element: (p.label === null ? h.textarea.attr("aria-label", "Bare") : h.textarea).attr(
                "data-marker",
                "control"
              ),
              className: "root-marker",
              label: p.label ?? undefined,
              description: p.description ?? undefined,
              errorMessage: p.error ?? undefined,
              invalid: p.invalid,
              maxLength: p.maxLength ?? undefined,
            })
          ),
      })
    );
    return p.provider === null
      ? body
      : LocaleProvider(h, { props: { locale: p.provider }, view: () => body });
  },
});

const mountBio = (options: Partial<BioOptions> = {}) =>
  mountEffect((container, key) => BrowserHost.mount(Bio, { ...DEFAULTS, ...options }, container, { key }));

const textbox = (name: string) => page.getByRole("textbox", { name, exact: true });

describe("TextareaField", () => {
  it("names the textarea by its label and describes it by the description and the error", async () => {
    const { host } = mountBio({
      description: "Shown to other users.",
      invalid: true,
      error: "Keep it under 120 characters.",
    });
    const area = textbox("Bio");
    await expect.element(area).toHaveAttribute("data-slot", "textarea");
    await expect.element(area).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(area)
      .toHaveAccessibleDescription("Shown to other users. Keep it under 120 characters.");
    await expect.element(page.getByRole("alert")).toHaveTextContent("Keep it under 120 characters.");
    await assertNoAxeViolations(host);
  });

  it.each([
    ["en-US", "4,268/5,000"],
    ["nb-NO", "4\u00a0268/5\u00a0000"],
  ] as const)("formats the count and limit in the provider's locale %s", async (provider, expected) => {
    mountBio({ provider, value: "a".repeat(4268), maxLength: 5000 });
    await expect.element(textbox("Bio")).toBeInTheDocument();
    expect(page.getByText(/\d\/\d/).element().textContent).toBe(expected);
  });

  it("caps the text natively at maxLength, and the counter follows each edit", async () => {
    mountBio({ maxLength: 3 });
    await expect.element(page.getByText("0/3", { exact: true })).toBeInTheDocument();
    await userEvent.fill(textbox("Bio"), "ab");
    await expect.element(page.getByText("2/3", { exact: true })).toBeInTheDocument();
    await userEvent.type(textbox("Bio"), "cd");
    await expect.element(textbox("Bio")).toHaveValue("abc");
    await expect.element(page.getByText("3/3", { exact: true })).toBeInTheDocument();
    expect(textbox("Bio").element()).toHaveProperty("maxLength", 3);
  });

  it("keeps the model's value and count when the model refuses an edit and after a native form reset", async () => {
    const refusing = mountBio({ label: "Locked", value: "Stay", maxLength: 10, accepts: false });
    await userEvent.type(textbox("Locked"), "x");
    await expect.element(textbox("Locked")).toHaveValue("Stay");
    await expect.element(page.getByText("4/10", { exact: true })).toBeInTheDocument();

    refusing.host.querySelector("form")?.reset();
    await expect.element(textbox("Locked")).toHaveValue("Stay");

    const { host } = mountBio({ maxLength: 20 });
    await userEvent.fill(textbox("Bio"), "Wind");
    host.querySelector("form")?.reset();
    await expect.element(textbox("Bio")).toHaveValue("Wind");
    await expect.element(page.getByText("4/20", { exact: true })).toBeInTheDocument();
  });

  it("disables the textarea and marks it required natively", async () => {
    mountBio({ label: "Disabled", disabled: true });
    mountBio({ label: "Required", required: true });
    await expect.element(textbox("Disabled")).toBeDisabled();
    await expect.element(textbox("Required")).toBeRequired();
  });

  it("disables the textarea inside a disabled FieldSet", async () => {
    mountBio({ fieldDisabled: true });
    await expect.element(textbox("Bio")).toBeDisabled();
  });

  it("leaves the label row out without a label or a counter, and counts 0/0 for a maxLength of 0", async () => {
    const bare = mountBio({ label: null });
    mountBio({ label: "Notes", maxLength: 0 });
    await expect.element(textbox("Bare")).toBeInTheDocument();
    expect(bare.host.querySelector<HTMLElement>('[data-slot="field"]')?.children).toHaveLength(1);
    await expect.element(page.getByText("0/0", { exact: true })).toBeInTheDocument();
    expect(textbox("Notes").element()).toHaveProperty("maxLength", 0);
  });

  it("puts className on the field's root and the element's attributes on the textarea", async () => {
    const { host } = mountBio();
    const area = textbox("Bio");
    await expect.element(area).toHaveAttribute("data-marker", "control");
    await expect.element(area).not.toHaveClass("root-marker");
    const root = host.querySelector<HTMLElement>('[data-slot="field"]');
    await expect.element(root).toHaveClass("root-marker");
    await expect.element(root).not.toHaveAttribute("data-marker");
  });
});
