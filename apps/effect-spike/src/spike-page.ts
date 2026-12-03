// @effect-diagnostics unstableApiUsage:off -- effect/ui and its kit mark every export unstable, and this spike exists to try them

import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Command from "effect/ui/Command";
import * as Html from "effect/ui/html/Html";
import { Field } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";

import { buttonVariants, fieldVariants, inputVariants } from "@elmeragroup/fuse/recipe-catalog";

import { DENSITIES, documentAttributesOf, stampAttributes, THEME_SLUGS } from "./document-theme";
import { FuseAccordion } from "./fuse/accordion";
import { FuseDialog } from "./fuse/dialog";
import { FuseSwitch } from "./fuse/switch";

const DensitySchema = Schema.Literals(["dense", "comfortable"]);

/** What the page starts with, which the host also stamps on `<html>` before it mounts. */
export const SpikePageProps = Schema.Struct({
  theme: Schema.String,
  density: DensitySchema,
});

const SpikePageModel = Schema.Struct({
  theme: Schema.String,
  density: DensitySchema,
  updates: Schema.Boolean,
  terms: Schema.Boolean,
  submitted: Schema.Boolean,
  faq: Schema.Array(Schema.String),
  dialog: Schema.Boolean,
});

const SpikePageMessage = UiSchema.TaggedEnum({
  PickedTheme: { value: Schema.String },
  PickedDensity: { value: Schema.String },
  ToggledUpdates: { checked: Schema.Boolean },
  ToggledTerms: { checked: Schema.Boolean },
  SubmittedSettings: {},
  ToggledFaq: { value: Schema.Array(Schema.String) },
  RequestedDialog: { open: Schema.Boolean },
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
      return SpikePageMessage.StampedDocument();
    })
);

const FAQ = [
  { id: "shipping", question: "How long does shipping take?", answer: "Three to five working days." },
  { id: "returns", question: "Can I return an item?", answer: "Within 30 days of delivery." },
] as const;

const fieldSlots = fieldVariants({ orientation: "horizontal" });
const nameFieldSlots = fieldVariants({ orientation: "vertical" });

/**
 * The spike's page: a theme and density picker that stamps `<html>`, and Fuse's Switch, Accordion
 * and Dialog drawn on the kit.
 */
export const SpikePage = Html.component({
  name: "SpikePage",
  props: SpikePageProps,
  model: SpikePageModel,
  message: SpikePageMessage,
}).make({
  init: ({ props }) => ({
    theme: props.theme,
    density: props.density,
    updates: false,
    terms: false,
    submitted: false,
    faq: ["shipping"],
    dialog: false,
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
    RequestedDialog: ($, { open }) => $.evolve({ dialog: open }),
    StampedDocument: ($) => $.model,
  },
  view: (h, model) =>
    h.main.class("mx-auto flex max-w-xl flex-col gap-8 p-6").children(
      h.h1.class("text-2xl font-semibold").children("Fuse on Effect UI"),
      h.div
        .class("flex flex-wrap gap-4")
        .children(
          h.label
            .class("flex flex-col gap-1 text-sm")
            .children(
              "Theme",
              h.select
                .on("change", ({ value }) => SpikePageMessage.PickedTheme({ value }))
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
                .on("change", ({ value }) => SpikePageMessage.PickedDensity({ value }))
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
        .on("submit", () => SpikePageMessage.SubmittedSettings())
        .children(
          Field(h, {
            key: "updates",
            props: {},
            view: (field) =>
              field.root(h.div.class(fieldSlots.root())).children(
                FuseSwitch(h, {
                  props: { checked: model.updates, name: "updates" },
                  onToggle: ({ checked }) => SpikePageMessage.ToggledUpdates({ checked }),
                  view: (p) => p.root(field.control(h.button)).children(p.thumb(h.span)),
                }),
                field.label(h.label.class(fieldSlots.label())).children("Email me updates")
              ),
          }),
          Field(h, {
            key: "terms",
            props: { invalid: model.submitted && !model.terms },
            view: (field) =>
              field.root(h.div.class(fieldSlots.root())).children(
                FuseSwitch(h, {
                  props: { checked: model.terms, name: "terms", required: true },
                  onToggle: ({ checked }) => SpikePageMessage.ToggledTerms({ checked }),
                  size: "sm",
                  view: (p) => p.root(field.control(h.button)).children(p.thumb(h.span)),
                }),
                field.label(h.label.class(fieldSlots.label())).children("Accept the terms"),
                field.error(h.div.class(fieldSlots.error()))?.children("Accept the terms to continue")
              ),
          }),
          h.button.attr("type", "submit").class(buttonVariants()).children("Save")
        ),
      FuseAccordion(h, {
        props: { value: model.faq },
        onEmit: { Toggled: ({ value }) => SpikePageMessage.ToggledFaq({ value }) },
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
                      item.panel(h.div, entry.answer)
                    ),
              })
            )
          ),
      }),
      FuseDialog(h, {
        props: { open: model.dialog },
        locale: "en-US",
        onEmit: {
          RequestedOpen: () => SpikePageMessage.RequestedDialog({ open: true }),
          RequestedClose: () => SpikePageMessage.RequestedDialog({ open: false }),
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div.children(
            dialog.trigger(h.button.class(buttonVariants({ variant: "outline" }))).children("Edit profile"),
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
                  field
                    .root(h.div.class(nameFieldSlots.root()))
                    .children(
                      field.label(h.label.class(nameFieldSlots.label())).children("Name"),
                      field.control(h.input.class(inputVariants()).attrs({ name: "name" }))
                    ),
              })
            )
          ),
      })
    ),
});
