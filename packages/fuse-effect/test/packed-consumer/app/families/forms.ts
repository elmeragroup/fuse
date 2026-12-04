import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import { fieldValidationProps } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import * as Validation from "effect/ui/Validation";

import { Button } from "@elmeragroup/fuse-effect/button";
import { Field } from "@elmeragroup/fuse-effect/field";
import { Form } from "@elmeragroup/fuse-effect/form";
import { Input } from "@elmeragroup/fuse-effect/input";
import { Switch } from "@elmeragroup/fuse-effect/switch";

import type { PageFamily } from "../family";

const Settings = Validation.make({
  name: {},
  alerts: { value: Schema.Boolean, required: "Turn this on to continue.", isEmpty: (on: boolean) => !on },
});

const FormsMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  ToggledAlerts: { checked: Schema.Boolean },
  SubmittedSettings: { fields: Schema.Record(Schema.String, Schema.String) },
});

/** A Form of an Input and a required Switch, each in a Field, with what its submits did. */
const Forms = Html.component({
  name: "PackedForms",
  model: Schema.Struct({
    form: Settings.State,
    status: Schema.String,
    submits: Schema.Finite,
    payload: Schema.String,
  }),
  message: FormsMessage,
}).make({
  init: () => ({
    form: Settings.init({ name: "", alerts: false }),
    status: "Not sent",
    submits: 0,
    payload: "",
  }),
  update: {
    UpdatedName: ($, { value }) => $.evolve({ form: Settings.change("name", value) }),
    ToggledAlerts: ($, { checked }) => $.evolve({ form: Settings.change("alerts", checked) }),
    SubmittedSettings: ($, { fields }) => {
      const form = Settings.submit($.model.form);
      const saved = Option.isSome(Settings.validate(form).value);
      return $.evolve({
        form: () => form,
        status: () => (saved ? "Saved" : "Not saved"),
        submits: (count) => count + 1,
        payload: () => JSON.stringify(fields),
      });
    },
  },
  view: (h, model) => {
    const { fields } = Settings.validate(model.form);
    const errorOf = (field: Validation.Field<unknown>) =>
      field._tag === "Invalid" ? field.errors.join(" ") : "";
    return h.div.children(
      Form(h, {
        onEmit: { Submitted: ({ fields }) => FormsMessage.SubmittedSettings({ fields }) },
        view: (form) =>
          form.root(h.form.attr("aria-label", "Settings")).children(
            Field(h, {
              key: "name",
              props: fieldValidationProps(fields.name),
              view: (field) =>
                field.root(h.div).children(
                  field.label(h.label).children("Name"),
                  Input(h, {
                    element: field.control(h.input),
                    props: { value: model.form.values.name },
                    onUpdate: ({ value }) => FormsMessage.UpdatedName({ value }),
                  }).attr("name", "name")
                ),
            }),
            Field(h, {
              key: "alerts",
              orientation: "horizontal",
              props: fieldValidationProps(fields.alerts),
              view: (field) =>
                field.root(h.div).children(
                  Switch(h, {
                    props: { checked: model.form.values.alerts, name: "alerts", required: true },
                    onToggle: ({ checked }) => FormsMessage.ToggledAlerts({ checked }),
                    view: (parts) => parts.root(field.control(h.button)).children(parts.thumb(h.span)),
                  }),
                  field.label(h.label).children("Email me updates"),
                  field.error(h.div)?.children(errorOf(fields.alerts))
                ),
            }),
            Button(h, { props: { type: "submit" } }).children("Save")
          ),
      }),
      h.output.attr("aria-label", "Status").children(model.status),
      h.output.attr("aria-label", "Submits").children(String(model.submits)),
      h.output.attr("aria-label", "Payload").children(model.payload)
    );
  },
});

/** The page's first part, so a click at the page's top lands on it. */
export const family: PageFamily = { order: 10, view: (h) => Forms(h, {}) };
