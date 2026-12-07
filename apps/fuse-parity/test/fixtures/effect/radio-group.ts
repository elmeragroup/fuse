// The RadioGroup: rows of labeled radios, or icon buttons, in a form. Parity and looks mount this
// fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { House, List } from "@elmeragroup/fuse-effect/icons";
import { RadioGroup } from "@elmeragroup/fuse-effect/radio-group";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The rows' values and labels, in order. */
export const RADIO_CONTRACTS = [
  { value: "fixed", label: "Fixed" },
  { value: "spot", label: "Spot" },
] as const;

/** The icon buttons' values and names, in order. */
export const RADIO_VIEWS = [
  { value: "list", label: "List" },
  { value: "house", label: "Home" },
] as const;

const RadioGroupFixtureProps = Schema.Struct({
  /** Labeled rows, or icon buttons. */
  kind: Schema.Literals(["rows", "icons"]),
  value: Schema.NullOr(Schema.String),
  /** Whether the second option is disabled. */
  secondDisabled: Schema.Boolean,
  invalid: Schema.Boolean,
  orientation: Schema.Literals(["vertical", "horizontal"]),
  /** The legend, or none, as the group alone. */
  label: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  errorMessage: Schema.NullOr(Schema.String),
  pending: Schema.Boolean,
  required: Schema.Boolean,
  requiredMessage: Schema.NullOr(Schema.String),
});

const RadioGroupMessage = UiSchema.TaggedEnum({ Picked: { value: Schema.String } });

/** A Fuse radio group in a form, whose value lives in the model. */
const RadioGroupFixture = Html.component({
  name: "RadioGroupFixture",
  props: RadioGroupFixtureProps,
  model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
  message: RadioGroupMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Picked: ($, { value }) => $.evolve({ value }) },
  view: (h, model) => {
    const options = h.props.kind === "rows" ? RADIO_CONTRACTS : RADIO_VIEWS;
    return h.form.attr("aria-label", "Plan").children(
      RadioGroup(h, {
        props: {
          value: model.value,
          items: options.map(({ value }, index) => ({
            value,
            disabled: index === 1 && h.props.secondDisabled ? true : undefined,
          })),
          name: "choice",
          invalid: h.props.invalid ? true : undefined,
          required: h.props.required,
        },
        onEmit: { Picked: ({ value }) => RadioGroupMessage.Picked({ value }) },
        orientation: h.props.orientation,
        label: h.props.label ?? undefined,
        description: h.props.description ?? undefined,
        errorMessage: h.props.errorMessage ?? undefined,
        requiredMessage: h.props.requiredMessage ?? undefined,
        pending: h.props.pending,
        view: (group) =>
          group
            .root(h.div)
            .children(
              h.props.kind === "rows"
                ? RADIO_CONTRACTS.map(({ value, label }) => group.radioRow({ element: h.div, value }, label))
                : RADIO_VIEWS.map(({ value, label }) =>
                    group
                      .iconButton({ element: h.button.attr("aria-label", label), value })
                      .children(value === "list" ? List(h) : House(h))
                  )
            ),
      })
    );
  },
});

/** The radio group fixture's props. */
export type RadioGroupFixtureOptions = typeof RadioGroupFixtureProps.Type;

/** Two enabled, valid, optional, idle, vertical rows with nothing picked, and no legend or messages. */
export const RADIO_GROUP_DEFAULTS: RadioGroupFixtureOptions = {
  kind: "rows",
  value: null,
  secondDisabled: false,
  invalid: false,
  orientation: "vertical",
  label: null,
  description: null,
  errorMessage: null,
  pending: false,
  required: false,
  requiredMessage: null,
};

/**
 * Mounts a Fuse radio group in a form named "Plan".
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the group before the test ends.
 */
export const mountRadioGroup = (options: RadioGroupFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(RadioGroupFixture, options, container, { key }), parent);
