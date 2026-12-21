// The Switch and the text field: Fuse's form controls in a Field and a Form.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Button } from "@elmeragroup/fuse-effect/button";
import { Field, FieldContent } from "@elmeragroup/fuse-effect/field";
import { Form } from "@elmeragroup/fuse-effect/form";
import { Input } from "@elmeragroup/fuse-effect/input";
import { Switch } from "@elmeragroup/fuse-effect/switch";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SwitchFixtureProps = Schema.Struct({
  label: Schema.String,
  name: Schema.String,
  checked: Schema.Boolean,
  /** The switch's own `disabled` prop. */
  disabled: Schema.Boolean,
  /** Whether the Field around the switch is disabled, which disables its control on its own. */
  fieldDisabled: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  size: Schema.Literals(["default", "sm"]),
  /** The description under the label, which puts the label, it and the error in a `FieldContent`. */
  description: Schema.NullOr(Schema.String),
  /**
   * Where the consumer class goes: chained on the builder before the part, after it, or written by
   * a `forward` hook of the consumer's own registered before the part.
   */
  rootClass: Schema.NullOr(
    Schema.Struct({ value: Schema.String, at: Schema.Literals(["before", "after", "forward-before"]) })
  ),
});

const SwitchMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

/** A Fuse switch in a Fuse Field with a label, inside a form named "Settings", whose value lives in the model. */
const SwitchFixture = Html.component({
  name: "SwitchFixture",
  props: SwitchFixtureProps,
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: SwitchMessage,
}).make({
  init: ({ props }) => ({ checked: props.checked }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Settings").children(
      Field(h, {
        orientation: "horizontal",
        props: {
          invalid: h.props.invalid ? true : undefined,
          disabled: h.props.fieldDisabled ? true : undefined,
          described: h.props.description === null ? undefined : true,
        },
        view: (field) => {
          const label = field.label(h.label).children(h.props.label);
          const error = field.error(h.div)?.children(`${h.props.label} is required`);
          return field.root(h.div).children(
            Switch(h, {
              props: {
                checked: model.checked,
                name: h.props.name,
                disabled: h.props.disabled,
                required: h.props.required,
              },
              onToggle: ({ checked }) => SwitchMessage.Toggled({ checked }),
              size: h.props.size,
              view: (p) => {
                const own = h.props.rootClass;
                const builder =
                  own?.at === "before"
                    ? h.button.class(own.value)
                    : own?.at === "forward-before"
                      ? h.button.forward((node) => node.attr("class", own.value))
                      : h.button;
                const control = field.control(builder);
                const root = p.root(control);
                return (own?.at === "after" ? root.class(own.value) : root).children(p.thumb(h.span));
              },
            }),
            ...(h.props.description === null
              ? [label, error]
              : [
                  FieldContent(h.div).children(
                    label,
                    field.description(h.p).children(h.props.description),
                    error
                  ),
                ])
          );
        },
      })
    ),
});

/** The switch fixture's props. */
export type SwitchFixtureOptions = typeof SwitchFixtureProps.Type;

/** An enabled, valid, optional, unchecked default-size switch named "Alerts" in an enabled Field, with no consumer class. */
export const SWITCH_DEFAULTS: SwitchFixtureOptions = {
  label: "Alerts",
  name: "alerts",
  checked: false,
  disabled: false,
  fieldDisabled: false,
  invalid: false,
  required: false,
  size: "default",
  description: null,
  rootClass: null,
};

/**
 * Mounts a Fuse switch in a Fuse Field, in a form named "Settings".
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the switch before the test ends.
 */
export const mountSwitch = (options: SwitchFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SwitchFixture, options, container, { key }), parent);

/** The text field fixture's props: whether the field is invalid. */
export type TextFieldFixtureOptions = { readonly invalid: boolean };

const TextFieldMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/**
 * A Fuse Form named "Signup" around a Fuse Field with an Input named "Email", a description, and an
 * error shown while invalid, then a submit Button.
 */
const TextFieldFixture = Html.component({
  name: "TextFieldFixture",
  props: Schema.Struct({ invalid: Schema.Boolean }),
  model: Schema.Struct({ email: Schema.String }),
  message: TextFieldMessage,
}).make({
  init: () => ({ email: "" }),
  update: { Updated: ($, { value }) => $.evolve({ email: value }) },
  view: (h, model) =>
    Form(h, {
      onEmit: { Submitted: () => undefined },
      view: (form) =>
        form.root(h.form.attr("aria-label", "Signup")).children(
          Field(h, {
            props: { invalid: h.props.invalid ? true : undefined, described: true },
            view: (field) =>
              field.root(h.div).children(
                field.label(h.label).children("Email"),
                Input(h, {
                  element: field.control(h.input),
                  props: { value: model.email },
                  onUpdate: ({ value }) => TextFieldMessage.Updated({ value }),
                }).attr("name", "email"),
                field.description(h.p).children("For receipts."),
                field.error(h.div)?.children("Enter an email address.")
              ),
          }),
          Button(h, { props: { type: "submit" }, variant: "outline", size: "sm" }).children("Sign up")
        ),
    }),
});

/**
 * Mounts a Fuse Form with a Field, an Input and a Button.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTextField = (options: TextFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TextFieldFixture, options, container, { key }), parent);
