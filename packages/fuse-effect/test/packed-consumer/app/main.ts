// The packed consumer's page: Fuse's Effect UI components from the installed tarball, with no React
// in the tree. `scripts/packed-consumer.ts` copies this folder into a fresh consumer, builds it with
// Vite once per CSS path, and drives it in Chromium and WebKit.
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { fieldValidationProps } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import * as Validation from "effect/ui/Validation";

import { documentAttributes } from "@elmeragroup/fuse-effect";
import { Accordion } from "@elmeragroup/fuse-effect/accordion";
import { Button } from "@elmeragroup/fuse-effect/button";
import { Dialog } from "@elmeragroup/fuse-effect/dialog";
import { PartyingFace } from "@elmeragroup/fuse-effect/emoji";
import { Field } from "@elmeragroup/fuse-effect/field";
import { flagAssets } from "@elmeragroup/fuse-effect/flags";
import { Form } from "@elmeragroup/fuse-effect/form";
import { Check, Contract } from "@elmeragroup/fuse-effect/icons";
import { FkasMeter } from "@elmeragroup/fuse-effect/illustrations";
import { Input } from "@elmeragroup/fuse-effect/input";
import { LocaleProvider } from "@elmeragroup/fuse-effect/locale-provider";
import { Switch } from "@elmeragroup/fuse-effect/switch";
import { parseThemeSlug } from "@elmeragroup/fuse-effect/theme";

const Settings = Validation.make({
  name: {},
  alerts: { value: Schema.Boolean, required: "Turn this on to continue.", isEmpty: (on: boolean) => !on },
});

const PageMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  ToggledAlerts: { checked: Schema.Boolean },
  SubmittedSettings: { fields: Schema.Record(Schema.String, Schema.String) },
  RequestedTerms: { open: Schema.Boolean },
  RequestedNotice: { open: Schema.Boolean },
  ToggledFaq: { value: Schema.Array(Schema.String) },
});

const Page = Html.component({
  name: "PackedConsumerPage",
  model: Schema.Struct({
    form: Settings.State,
    status: Schema.String,
    submits: Schema.Finite,
    payload: Schema.String,
    terms: Schema.Boolean,
    notice: Schema.Boolean,
    faq: Schema.Array(Schema.String),
  }),
  message: PageMessage,
}).make({
  init: () => ({
    form: Settings.init({ name: "", alerts: false }),
    status: "Not sent",
    submits: 0,
    payload: "",
    terms: false,
    notice: false,
    faq: [],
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
    RequestedTerms: ($, { open }) => $.evolve({ terms: open }),
    RequestedNotice: ($, { open }) => $.evolve({ notice: open }),
    ToggledFaq: ($, { value }) => $.evolve({ faq: value }),
  },
  view: (h, model) => {
    const { fields } = Settings.validate(model.form);
    const errorOf = (field: Validation.Field<unknown>) =>
      field._tag === "Invalid" ? field.errors.join(" ") : "";
    return LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () =>
        h.main.children(
          Form(h, {
            onEmit: { Submitted: ({ fields }) => PageMessage.SubmittedSettings({ fields }) },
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
                        onUpdate: ({ value }) => PageMessage.UpdatedName({ value }),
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
                        onToggle: ({ checked }) => PageMessage.ToggledAlerts({ checked }),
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
          h.output.attr("aria-label", "Payload").children(model.payload),
          h.div.children(
            Check(h, { title: "Done", element: h.svg.class("size-5") }),
            Contract(h, { key: "first" }),
            Contract(h, { key: "second" }),
            PartyingFace(h, { label: "Party", element: h.svg.class("size-6") }),
            FkasMeter(h, { title: "Meter" }),
            h.img.attrs({ id: "flag", alt: "Norway", src: flagAssets.NO })
          ),
          Accordion(h, {
            props: { value: model.faq },
            onEmit: { Toggled: ({ value }) => PageMessage.ToggledFaq({ value }) },
            view: (accordion) =>
              accordion.root(h.div).children(
                accordion.item(h, {
                  key: "shipping",
                  props: { value: "shipping" },
                  view: (item) =>
                    item
                      .root(h.div)
                      .children(
                        item
                          .header(h.h3)
                          .children(item.trigger(h.button).children("How long does shipping take?")),
                        item.panel(h.div)?.children("Three to five working days.")
                      ),
                })
              ),
          }),
          // A transformed, clipping ancestor: a popup drawn in place would be confined to it.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 60px")
            .children(
              Dialog(h, {
                key: "terms",
                props: { open: model.terms },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedTerms({ open: true }),
                  RequestedClose: () => PageMessage.RequestedTerms({ open: false }),
                  Settled: () => undefined,
                },
                view: (dialog) =>
                  h.div.children(
                    dialog.trigger(h.button).children("Open terms"),
                    dialog.content(
                      {},
                      dialog
                        .header(h.div)
                        .children(
                          dialog.title(h.h2).children("Contract terms"),
                          dialog.description(h.p).children("Read before you sign.")
                        )
                    )
                  ),
              }),
              Dialog(h, {
                key: "notice",
                props: { open: model.notice },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedNotice({ open: true }),
                  RequestedClose: () => PageMessage.RequestedNotice({ open: false }),
                  Settled: () => undefined,
                },
                view: (dialog) =>
                  h.div.children(
                    dialog.trigger(h.button).children("Open notice"),
                    dialog.content(
                      { closeLabel: "Avslutt" },
                      dialog.header(h.div).children(dialog.title(h.h2).children("Notice"))
                    )
                  ),
              })
            )
        ),
    });
  },
});

// The document's theme comes from the theme entry, as a host stamps it: the HTML names none, so
// the theme sheet's tokens apply only when these attributes land.
const theme = parseThemeSlug("neutral-fkas-private");
if (theme !== null) {
  for (const [name, value] of Object.entries(documentAttributes({ theme, density: "dense" }))) {
    document.documentElement.setAttribute(name, value);
  }
}

const container = document.getElementById("app");
if (container !== null) {
  Layer.launch(BrowserHost.mount(Page, {}, container)).pipe(Effect.runFork);
}
