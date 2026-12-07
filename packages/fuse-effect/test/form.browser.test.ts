import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { fieldValidationProps } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import * as Validation from "effect/ui/Validation";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { assertNoAxeViolations } from "../../fuse/test/axe.ts";
import { Button } from "../src/button";
import { Field } from "../src/field";
import { Form } from "../src/form";
import { Input } from "../src/input";
import { Switch } from "../src/switch";
import { mountEffect } from "./mount";

// Forms follow Effect UI (PLAN decision 1): the root writes `novalidate`, `Validation` decides in
// `update`, and after a submit the first invalid control takes focus, as React Fuse's Form focuses
// its first invalid field.

const Signup = Validation.make({
  email: { required: "Enter your email.", rules: [Validation.Rule.email()] },
  terms: { value: Schema.Boolean, required: "Accept the terms.", isEmpty: (accepted: boolean) => !accepted },
});

const SignupMessage = UiSchema.TaggedEnum({
  UpdatedEmail: { value: Schema.String },
  ToggledTerms: { checked: Schema.Boolean },
  Submitted: {},
});

const SignupForm = Html.component({
  name: "SignupForm",
  model: Schema.Struct({ form: Signup.State, sent: Schema.Boolean }),
  message: SignupMessage,
}).make({
  init: () => ({ form: Signup.init({ email: "", terms: false }), sent: false }),
  update: {
    UpdatedEmail: ($, { value }) => $.evolve({ form: Signup.change("email", value) }),
    ToggledTerms: ($, { checked }) => $.evolve({ form: Signup.change("terms", checked) }),
    Submitted: ($) => {
      const form = Signup.submit($.model.form);
      return $.evolve({ form: () => form, sent: () => Option.isSome(Signup.validate(form).value) });
    },
  },
  view: (h, model) => {
    const { fields } = Signup.validate(model.form);
    const message = (field: Validation.Field<unknown>) =>
      field._tag === "Invalid" ? field.errors.join(" ") : "";
    return h.div.children(
      Form(h, {
        onEmit: { Submitted: () => SignupMessage.Submitted() },
        view: (form) =>
          form.root(h.form.attr("aria-label", "Sign up")).children(
            Field(h, {
              key: "email",
              props: fieldValidationProps(fields.email),
              view: (field) =>
                field.root(h.div).children(
                  field.label(h.label).children("Email"),
                  Input(h, {
                    element: field.control(h.input),
                    props: { value: model.form.values.email },
                    onUpdate: ({ value }) => SignupMessage.UpdatedEmail({ value }),
                  }).attr("name", "email"),
                  field.error(h.div)?.children(message(fields.email))
                ),
            }),
            Field(h, {
              key: "terms",
              orientation: "horizontal",
              props: fieldValidationProps(fields.terms),
              view: (field) =>
                field.root(h.div).children(
                  Switch(h, {
                    props: { checked: model.form.values.terms, name: "terms", required: true },
                    onToggle: ({ checked }) => SignupMessage.ToggledTerms({ checked }),
                    view: (parts) => parts.root(field.control(h.button)).children(parts.thumb(h.span)),
                  }),
                  field.label(h.label).children("Accept the terms"),
                  field.error(h.div)?.children(message(fields.terms))
                ),
            }),
            Button(h, { props: { type: "submit" } }).children("Sign up")
          ),
      }),
      h.output.attr("aria-label", "Sent").children(model.sent ? "yes" : "no")
    );
  },
});

const mount = () => mountEffect((container, key) => BrowserHost.mount(SignupForm, {}, container, { key }));

describe("Form", () => {
  it("turns the browser's checks off and marks its root as Fuse's", async () => {
    const { host } = mount();
    const form = page.getByRole("form", { name: "Sign up" });
    await expect.element(form).toHaveAttribute("novalidate", "");
    await expect.element(form).toHaveAttribute("data-slot", "form");
    await assertNoAxeViolations(host);
  });

  it("holds back an invalid submit, focuses the first invalid control, and sends once every field passes", async () => {
    mount();
    await userEvent.click(page.getByRole("button", { name: "Sign up" }));
    const email = page.getByRole("textbox", { name: "Email" });
    await expect.element(email).toHaveFocus();
    await expect.element(email).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(page.getByRole("switch", { name: "Accept the terms" }))
      .toHaveAttribute("aria-invalid", "true");
    await expect.element(page.getByRole("status", { name: "Sent" })).toHaveTextContent("no");

    await userEvent.fill(email, "ada@example.com");
    await userEvent.click(page.getByRole("button", { name: "Sign up" }));
    const terms = page.getByRole("switch", { name: "Accept the terms" });
    await expect.element(terms).toHaveFocus();
    await expect.element(page.getByRole("status", { name: "Sent" })).toHaveTextContent("no");

    await userEvent.click(terms);
    await userEvent.click(page.getByRole("button", { name: "Sign up" }));
    await expect.element(page.getByRole("status", { name: "Sent" })).toHaveTextContent("yes");
    expect(page.getByRole("alert").query()).toBeNull();
  });
});
