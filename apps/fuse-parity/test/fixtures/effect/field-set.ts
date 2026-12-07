// The FieldSet: a legend and a description over a FieldGroup of a responsive Company field and a
// vertical Tax ID field, the Tax ID field headed by a label-variant legend. Parity and looks mount
// this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Field, FieldGroup, FieldSet } from "@elmeragroup/fuse-effect/field";
import { Input } from "@elmeragroup/fuse-effect/input";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const FieldSetFixtureProps = Schema.Struct({
  disabled: Schema.Boolean,
  /** The FieldGroup's width in px: past 448 the responsive field lays out as a row. */
  width: Schema.Finite,
});

/** The FieldSet fixture's props. */
export type FieldSetFixtureOptions = typeof FieldSetFixtureProps.Type;

/** An enabled set whose group is wide enough for the responsive field's row. */
export const FIELD_SET_DEFAULTS: FieldSetFixtureOptions = { disabled: false, width: 560 };

/** A Fuse FieldSet named "Billing", described, around a FieldGroup of two fields. */
const FieldSetFixture = Html.component({
  name: "FieldSetFixture",
  props: FieldSetFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    FieldSet(h, {
      props: { disabled: h.props.disabled ? true : undefined },
      described: true,
      view: (set) =>
        set.root(h.fieldset).children(
          set.legend(h.div).children("Billing"),
          set.description(h.p).children("Where invoices go."),
          FieldGroup(h.div.attr("style", `width: ${h.props.width}px`)).children(
            Field(h, {
              key: "company",
              orientation: "responsive",
              view: (field) =>
                field
                  .root(h.div)
                  .children(
                    field.label(h.label).children("Company"),
                    Input(h, { element: field.control(h.input), props: { value: "" } })
                  ),
            }),
            Field(h, {
              key: "tax",
              legend: "label",
              view: (field) =>
                field
                  .root(h.div)
                  .children(
                    field.legend(h.div).children("Tax"),
                    field.label(h.label).children("Tax ID"),
                    Input(h, { element: field.control(h.input), props: { value: "" } })
                  ),
            })
          )
        ),
    }),
});

/**
 * Mounts a Fuse FieldSet.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountFieldSet = (options: FieldSetFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(FieldSetFixture, options, container, { key }), parent);
