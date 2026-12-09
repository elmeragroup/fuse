import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Command from "effect/ui/Command";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Accordion } from "@elmeragroup/fuse-effect/accordion";
import { Button } from "@elmeragroup/fuse-effect/button";
import { Dialog } from "@elmeragroup/fuse-effect/dialog";
import { Field } from "@elmeragroup/fuse-effect/field";
import { Input } from "@elmeragroup/fuse-effect/input";
import { LocaleProvider } from "@elmeragroup/fuse-effect/locale-provider";
import { Switch } from "@elmeragroup/fuse-effect/switch";

import { DENSITIES, documentAttributesOf, stampAttributes, THEME_SLUGS } from "./document-theme";

const DensitySchema = Schema.Literals(["dense", "comfortable"]);

/** What the page starts with, which the host also stamps on `<html>` before it mounts. */
export const ParityPageProps = Schema.Struct({
  theme: Schema.String,
  density: DensitySchema,
});

const ParityPageModel = Schema.Struct({
  theme: Schema.String,
  density: DensitySchema,
  updates: Schema.Boolean,
  terms: Schema.Boolean,
  submitted: Schema.Boolean,
  faq: Schema.Array(Schema.String),
  dialog: Schema.Boolean,
  name: Schema.String,
});

const ParityPageMessage = UiSchema.TaggedEnum({
  PickedTheme: { value: Schema.String },
  PickedDensity: { value: Schema.String },
  ToggledUpdates: { checked: Schema.Boolean },
  ToggledTerms: { checked: Schema.Boolean },
  SubmittedSettings: {},
  ToggledFaq: { value: Schema.Array(Schema.String) },
  RequestedDialog: { open: Schema.Boolean },
  UpdatedName: { value: Schema.String },
  StampedDocument: {},
});

// Writes the theme and density on `<html>`, as a Fuse host does: density is a document axis that
// role metrics follow, so a wrapper element cannot carry it.
const StampDocument = Command.make(
  "StampDocument",
  { args: { theme: Schema.String, density: DensitySchema } },
  ({ density, theme }) =>
    Effect.sync(() => {
      const attributes = documentAttributesOf(theme, density);
      if (attributes !== undefined) stampAttributes(document.documentElement, attributes);
      return ParityPageMessage.StampedDocument();
    })
);

const FAQ = [
  { id: "shipping", question: "How long does shipping take?", answer: "Three to five working days." },
  { id: "returns", question: "Can I return an item?", answer: "Within 30 days of delivery." },
] as const;

/**
 * The Effect UI half of the page: a theme and density picker that stamps `<html>`, and
 * `@elmeragroup/fuse-effect`'s components.
 */
export const ParityPage = Html.component({
  name: "ParityPage",
  props: ParityPageProps,
  model: ParityPageModel,
  message: ParityPageMessage,
}).make({
  init: ({ props }) => ({
    theme: props.theme,
    density: props.density,
    updates: false,
    terms: false,
    submitted: false,
    faq: ["shipping"],
    dialog: false,
    name: "",
  }),
  update: {
    PickedTheme: ($, { value }) =>
      documentAttributesOf(value, $.model.density) === undefined
        ? $.model
        : $.evolve({ theme: value }).run(StampDocument.make({ theme: value, density: $.model.density })),
    PickedDensity: ($, { value }) => {
      const density = DENSITIES.find((candidate) => candidate === value);
      return density === undefined
        ? $.model
        : $.evolve({ density }).run(StampDocument.make({ theme: $.model.theme, density }));
    },
    ToggledUpdates: ($, { checked }) => $.evolve({ updates: checked }),
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
    SubmittedSettings: ($) => $.evolve({ submitted: true }),
    ToggledFaq: ($, { value }) => $.evolve({ faq: value }),
    RequestedDialog: ($, { open }) => $.evolve({ dialog: open, name: open ? $.model.name : "" }),
    UpdatedName: ($, { value }) => $.evolve({ name: value }),
    StampedDocument: ($) => $.model,
  },
  view: (h, model) =>
    LocaleProvider(h, {
      props: { locale: "en-US" },
      view: () =>
        h.main.class("mx-auto flex max-w-xl flex-col gap-8 p-6").children(
          h.h1.class("text-2xl font-semibold").children("Fuse for Effect UI"),
          h.div
            .class("flex flex-wrap gap-4")
            .children(
              h.label
                .class("flex flex-col gap-1 text-sm")
                .children(
                  "Theme",
                  h.select
                    .on("change", ({ value }) => ParityPageMessage.PickedTheme({ value }))
                    .children(
                      THEME_SLUGS.map((slug) =>
                        h.option
                          .attrs({ value: slug, selected: slug === model.theme ? "" : undefined })
                          .children(slug)
                      )
                    )
                ),
              h.label
                .class("flex flex-col gap-1 text-sm")
                .children(
                  "Density",
                  h.select
                    .on("change", ({ value }) => ParityPageMessage.PickedDensity({ value }))
                    .children(
                      DENSITIES.map((density) =>
                        h.option
                          .attrs({ value: density, selected: density === model.density ? "" : undefined })
                          .children(density)
                      )
                    )
                )
            ),
          h.form
            .attr("aria-label", "Settings")
            .class("flex flex-col gap-4")
            .on("submit", () => ParityPageMessage.SubmittedSettings())
            .children(
              Field(h, {
                key: "updates",
                orientation: "horizontal",
                props: {},
                view: (field) =>
                  field.root(h.div).children(
                    Switch(h, {
                      props: { checked: model.updates, name: "updates" },
                      onToggle: ({ checked }) => ParityPageMessage.ToggledUpdates({ checked }),
                      view: (p) => p.root(field.control(h.button)).children(p.thumb(h.span)),
                    }),
                    field.label(h.label).children("Email me updates")
                  ),
              }),
              Field(h, {
                key: "terms",
                orientation: "horizontal",
                props: { invalid: model.submitted && !model.terms },
                view: (field) =>
                  field.root(h.div).children(
                    Switch(h, {
                      props: { checked: model.terms, name: "terms", required: true },
                      onToggle: ({ checked }) => ParityPageMessage.ToggledTerms({ checked }),
                      size: "sm",
                      view: (p) => p.root(field.control(h.button)).children(p.thumb(h.span)),
                    }),
                    field.label(h.label).children("Accept the terms"),
                    field.error(h.div)?.children("Accept the terms to continue")
                  ),
              }),
              Button(h, { props: { type: "submit" } }).children("Save")
            ),
          Accordion(h, {
            props: { value: model.faq },
            onEmit: { Toggled: ({ value }) => ParityPageMessage.ToggledFaq({ value }) },
            view: (accordion) =>
              accordion.root(h.div).children(
                FAQ.map((entry) =>
                  accordion.item(h, {
                    key: entry.id,
                    props: { value: entry.id },
                    view: (item) =>
                      item
                        .root(h.div)
                        .children(
                          item.header(h.h3).children(item.trigger(h.button).children(entry.question)),
                          item.panel(h.div)?.children(item.content(h.div).children(entry.answer))
                        ),
                  })
                )
              ),
          }),
          Dialog(h, {
            props: { open: model.dialog },
            onEmit: {
              RequestedOpen: () => ParityPageMessage.RequestedDialog({ open: true }),
              RequestedClose: () => ParityPageMessage.RequestedDialog({ open: false }),
              Settled: () => undefined,
            },
            view: (dialog) =>
              h.div.children(
                Button(h, { element: dialog.trigger(h.button), variant: "outline" }).children("Edit profile"),
                dialog.content(
                  {},
                  dialog
                    .header(h.div)
                    .children(
                      dialog.title(h.h2).children("Edit profile"),
                      dialog
                        .description(h.p)
                        .children("This demo keeps no profile, so the name clears when the dialog closes.")
                    ),
                  Field(h, {
                    key: "name",
                    props: {},
                    view: (field) =>
                      field.root(h.div).children(
                        field.label(h.label).children("Name"),
                        Input(h, {
                          element: field.control(h.input),
                          props: { value: model.name },
                          onUpdate: ({ value }) => ParityPageMessage.UpdatedName({ value }),
                        }).attr("name", "name")
                      ),
                  })
                )
              ),
          })
        ),
    }),
});
