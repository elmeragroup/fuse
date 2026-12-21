// A Checkbox in a Field, and a CheckboxGroup with a parent box. Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Checkbox, CheckboxGroup } from "@elmeragroup/fuse-effect/checkbox";
import { Field, FieldContent } from "@elmeragroup/fuse-effect/field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const CheckboxFixtureProps = Schema.Struct({
  checked: Schema.Boolean,
  indeterminate: Schema.Boolean,
  disabled: Schema.Boolean,
  invalid: Schema.Boolean,
  label: Schema.String,
  /** The description under the label, which puts the label, it and the error in a `FieldContent`. */
  description: Schema.NullOr(Schema.String),
});

/** The checkbox fixture's props. */
export type CheckboxFixtureOptions = typeof CheckboxFixtureProps.Type;

/** An enabled, valid, unchecked checkbox named "Terms", with no description. */
export const CHECKBOX_DEFAULTS: CheckboxFixtureOptions = {
  checked: false,
  indeterminate: false,
  disabled: false,
  invalid: false,
  label: "Terms",
  description: null,
};

const ToggleMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

/**
 * A Fuse checkbox named by its label, "Terms" by default, in a horizontal Fuse Field, with an error
 * while invalid, inside a form named "Consents", whose value lives in the model. With a
 * description, the label, the description and the error sit in a `FieldContent`.
 */
const CheckboxFixture = Html.component({
  name: "CheckboxFixture",
  props: CheckboxFixtureProps,
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: ToggleMessage,
}).make({
  init: ({ props }) => ({ checked: props.checked }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Consents").children(
      Field(h, {
        orientation: "horizontal",
        props: {
          invalid: h.props.invalid ? true : undefined,
          described: h.props.description === null ? undefined : true,
        },
        view: (field) => {
          const label = field.label(h.label).children(h.props.label);
          const error = field.error(h.div)?.children("Accept the terms");
          return field.root(h.div).children(
            Checkbox(h, {
              props: {
                checked: model.checked,
                indeterminate: h.props.indeterminate,
                disabled: h.props.disabled,
                name: "terms",
              },
              onEmit: { Toggled: ({ checked }) => ToggleMessage.Toggled({ checked }) },
              view: (checkbox) => checkbox.root(field.control(h.button)).children(checkbox.indicator(h.span)),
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

/**
 * Mounts a Fuse checkbox in a Fuse Field.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountCheckbox = (options: CheckboxFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CheckboxFixture, options, container, { key }), parent);

/** The members of the toppings group, by value and name. Olive is disabled. */
export const TOPPINGS = [
  { value: "pepperoni", name: "Pepperoni" },
  { value: "mushroom", name: "Mushroom" },
  { value: "olive", name: "Olive" },
] as const;

/** The toppings the group starts with: Pepperoni alone, so the parent is mixed. */
export const TOPPINGS_VALUE: ReadonlyArray<string> = ["pepperoni"];

const UpdateMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.Array(Schema.String) } });

const CheckboxGroupFixtureProps = Schema.Struct({ framed: Schema.Boolean, invalid: Schema.Boolean });

/** The checkbox group fixture's props: whether the group has its labeled frame, and whether it is invalid. */
export type CheckboxGroupFixtureOptions = typeof CheckboxGroupFixtureProps.Type;

/** A group with no label, description or error, which is valid. */
export const CHECKBOX_GROUP_DEFAULTS: CheckboxGroupFixtureOptions = { framed: false, invalid: false };

/**
 * A horizontal Fuse checkbox group, with a parent box named "All toppings" and the `TOPPINGS`
 * members, Olive disabled, each a member of the group's field, whose selection lives in the model,
 * inside a form named "Order" under the name `toppings`. A framed group has the legend "Toppings",
 * the description "Choose extras." and the error "Pick a topping." while invalid.
 */
const CheckboxGroupFixture = Html.component({
  name: "CheckboxGroupFixture",
  props: CheckboxGroupFixtureProps,
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: UpdateMessage,
}).make({
  init: () => ({ value: TOPPINGS_VALUE }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Order").children(
      CheckboxGroup(h, {
        orientation: "horizontal",
        label: h.props.framed ? "Toppings" : undefined,
        description: h.props.framed ? "Choose extras." : undefined,
        errorMessage: h.props.framed ? "Pick a topping." : undefined,
        invalid: h.props.invalid,
        props: { value: model.value, allValues: TOPPINGS.map(({ value }) => value), name: "toppings" },
        onEmit: { Updated: ({ value }) => UpdateMessage.Updated({ value }) },
        view: (group) =>
          group.root(h.div).children(
            Checkbox(h, {
              key: "all",
              props: { parent: true },
              view: (checkbox) =>
                checkbox
                  .root(group.member(h.button.attr("aria-label", "All toppings")))
                  .children(checkbox.indicator(h.span)),
            }),
            TOPPINGS.map(({ value, name }) =>
              Checkbox(h, {
                key: value,
                props: { value, disabled: value === "olive" },
                view: (checkbox) =>
                  checkbox
                    .root(group.member(h.button.attr("aria-label", name)))
                    .children(checkbox.indicator(h.span)),
              })
            )
          ),
      })
    ),
});

/**
 * Mounts the Fuse checkbox group of toppings.
 *
 * @param parent - Where the container goes, the body when left out.
 * @param options - The fixture's props, a group without its frame when left out.
 * @returns The container and `stop`.
 */
export const mountCheckboxGroup = (
  parent?: Element,
  options: CheckboxGroupFixtureOptions = CHECKBOX_GROUP_DEFAULTS
) =>
  mountEffect(
    (container, key) => BrowserHost.mount(CheckboxGroupFixture, options, container, { key }),
    parent
  );
