// The packed consumer's page: Fuse's Effect UI components from the installed tarball, with no React
// in the tree. `scripts/packed-consumer.ts` copies this folder into a fresh consumer, builds it with
// Vite once per CSS path, and drives it in Chromium and WebKit.
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { fieldValidationProps } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import * as Validation from "effect/ui/Validation";

import { documentAttributes } from "@elmeragroup/fuse-effect";
import { Accordion } from "@elmeragroup/fuse-effect/accordion";
import { AlertDialog } from "@elmeragroup/fuse-effect/alert-dialog";
import { Button } from "@elmeragroup/fuse-effect/button";
import { Dialog } from "@elmeragroup/fuse-effect/dialog";
import { DropdownMenu } from "@elmeragroup/fuse-effect/dropdown-menu";
import { PartyingFace } from "@elmeragroup/fuse-effect/emoji";
import { Field } from "@elmeragroup/fuse-effect/field";
import { flagAssets } from "@elmeragroup/fuse-effect/flags";
import { Form } from "@elmeragroup/fuse-effect/form";
import { Check, Contract } from "@elmeragroup/fuse-effect/icons";
import { FkasMeter } from "@elmeragroup/fuse-effect/illustrations";
import { Input } from "@elmeragroup/fuse-effect/input";
import { LocaleProvider } from "@elmeragroup/fuse-effect/locale-provider";
import { NavigationMenu, NavigationMenuInline } from "@elmeragroup/fuse-effect/navigation-menu";
import { Popover } from "@elmeragroup/fuse-effect/popover";
import { PopoverInfoButton } from "@elmeragroup/fuse-effect/popover-info-button";
import { Select } from "@elmeragroup/fuse-effect/select";
import { Sheet } from "@elmeragroup/fuse-effect/sheet";
import { Switch } from "@elmeragroup/fuse-effect/switch";
import { parseThemeSlug } from "@elmeragroup/fuse-effect/theme";
import {
  requestToast,
  Toast,
  Toaster,
  ToasterRelay,
  ToastProvider,
  withToast,
} from "@elmeragroup/fuse-effect/toast";
import { Tooltip, TooltipProvider } from "@elmeragroup/fuse-effect/tooltip";

const Settings = Validation.make({
  name: {},
  alerts: { value: Schema.Boolean, required: "Turn this on to continue.", isEmpty: (on: boolean) => !on },
});

const NoticePosterMessage = UiSchema.TaggedEnum({ Pressed: {}, PressedExport: {}, PressedDropLink: {} });

/** The export's link to the meters, which stays up until the page's "Drop link" button drops it. */
class ExportLink extends Context.Service<ExportLink, Deferred.Deferred<void>>()("packed/ExportLink") {
  static readonly layer = Layer.effect(ExportLink, Deferred.make<void>());
}

/**
 * An export that waits for the link to drop, then fails as offline, with its toasts posted through
 * the page's `Toaster`: a loading toast while it waits, then the error toast in its place.
 */
class ExportReadings extends Command.Service<ExportReadings>()("packed/ExportReadings", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      const link = yield* ExportLink;
      return () =>
        Deferred.await(link).pipe(
          Effect.andThen(Effect.fail("offline")),
          withToast({
            loading: { title: "Eksporterer" },
            success: { title: "Eksportert" },
            error: (reason) => ({ title: "Eksport feilet", description: reason }),
          }),
          Effect.provideService(Toaster, toaster),
          Effect.ignore
        );
    })
  );
}

/** Drops the export's link, so a running export fails. */
class DropExportLink extends Command.Service<DropExportLink>()("packed/DropExportLink", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const link = yield* ExportLink;
      return () => Deferred.succeed(link, undefined).pipe(Effect.asVoid);
    })
  );
}

/** Buttons inside the toast provider's view: one posts a toast to it, one runs the export. */
const NoticePoster = Html.component({
  name: "NoticePoster",
  model: Schema.Struct({}),
  message: NoticePosterMessage,
}).make({
  init: () => ({}),
  update: {
    Pressed: ($) =>
      $.send(ToastProvider, requestToast({ id: "reading", title: "Reading saved", type: "success" })),
    PressedExport: ($) => $.run(ExportReadings.make()),
    PressedDropLink: ($) => $.run(DropExportLink.make()),
  },
  view: (h) =>
    h.div.children(
      h.button.attr("type", "button").on("click", NoticePosterMessage.Pressed()).children("Post notice"),
      h.button
        .attr("type", "button")
        .on("click", NoticePosterMessage.PressedExport())
        .children("Export readings"),
      h.button.attr("type", "button").on("click", NoticePosterMessage.PressedDropLink()).children("Drop link")
    ),
});

const PageMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  ToggledAlerts: { checked: Schema.Boolean },
  SubmittedSettings: { fields: Schema.Record(Schema.String, Schema.String) },
  RequestedTerms: { open: Schema.Boolean },
  RequestedNotice: { open: Schema.Boolean },
  ToggledFaq: { value: Schema.Array(Schema.String) },
  RequestedConfirm: { open: Schema.Boolean },
  Discarded: {},
  RequestedFilters: { open: Schema.Boolean },
  RequestedCopyTip: { open: Schema.Boolean },
  RequestedRentInfo: { open: Schema.Boolean },
  RequestedOrderMenu: { open: Schema.Boolean },
  PickedOrderAction: { value: Schema.String },
  RequestedDelivery: { open: Schema.Boolean },
  PickedDelivery: { value: Schema.String },
  RequestedMeter: { open: Schema.Boolean },
  RequestedPlans: { value: Schema.NullOr(Schema.String) },
  RequestedRegion: { value: Schema.NullOr(Schema.String) },
  RequestedAudience: { value: Schema.String },
  UndidNotice: { id: Schema.String },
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
    confirm: Schema.Boolean,
    discards: Schema.Finite,
    filters: Schema.Boolean,
    copyTip: Schema.Boolean,
    rentInfo: Schema.Boolean,
    orderMenu: Schema.Boolean,
    orderAction: Schema.String,
    delivery: Schema.Boolean,
    deliveryValue: Schema.String,
    meter: Schema.Boolean,
    plans: Schema.NullOr(Schema.String),
    region: Schema.NullOr(Schema.String),
    audience: Schema.String,
    undone: Schema.String,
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
    confirm: false,
    discards: 0,
    filters: false,
    copyTip: false,
    rentInfo: false,
    orderMenu: false,
    orderAction: "",
    delivery: false,
    deliveryValue: "standard",
    meter: false,
    plans: null,
    region: null,
    audience: "homes",
    undone: "",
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
    RequestedConfirm: ($, { open }) => $.evolve({ confirm: open }),
    Discarded: ($) => $.evolve({ discards: (count) => count + 1 }),
    RequestedFilters: ($, { open }) => $.evolve({ filters: open }),
    RequestedCopyTip: ($, { open }) => $.evolve({ copyTip: open }),
    RequestedRentInfo: ($, { open }) => $.evolve({ rentInfo: open }),
    RequestedOrderMenu: ($, { open }) => $.evolve({ orderMenu: open }),
    PickedOrderAction: ($, { value }) => $.evolve({ orderAction: value }),
    RequestedDelivery: ($, { open }) => $.evolve({ delivery: open }),
    PickedDelivery: ($, { value }) => $.evolve({ deliveryValue: value }),
    RequestedMeter: ($, { open }) => $.evolve({ meter: open }),
    // The submenu and the inline menu live in the Plans panel, so they start over as it closes.
    RequestedPlans: ($, { value }) =>
      $.evolve({
        plans: () => value,
        region: (region) => (value === null ? null : region),
        audience: (audience) => (value === null ? "homes" : audience),
      }),
    RequestedRegion: ($, { value }) => $.evolve({ region: () => value }),
    RequestedAudience: ($, { value }) => $.evolve({ audience: () => value }),
    UndidNotice: ($, { id }) => $.evolve({ undone: () => id }),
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
              }),
              AlertDialog(h, {
                key: "confirm",
                props: { open: model.confirm },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedConfirm({ open: true }),
                  RequestedClose: () => PageMessage.RequestedConfirm({ open: false }),
                  Settled: () => undefined,
                },
                view: (alert) =>
                  h.div.children(
                    alert.trigger(h.button).children("Discard draft"),
                    alert.content(
                      { title: "Discard draft?", actionLabel: "Discard", onAction: PageMessage.Discarded() },
                      "You can't undo this."
                    )
                  ),
              })
            ),
          // A second one for the popover, which opens below its trigger, past the ancestor's end.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
            .children(
              Popover(h, {
                key: "filters",
                props: { open: model.filters },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedFilters({ open: true }),
                  RequestedClose: () => PageMessage.RequestedFilters({ open: false }),
                  Settled: () => undefined,
                },
                view: (popover) =>
                  h.div.children(
                    popover.trigger({ element: h.button }).children("Filters"),
                    popover.content(
                      { showArrow: true },
                      popover.header(h.div).children(popover.title(h.h2).children("Filter orders")),
                      h.input.attr("aria-label", "Customer")
                    )
                  ),
              })
            ),
          // A third one for the tooltip, which opens above its trigger, past the ancestor's start. Its
          // provider's delay, 0 by default, opens it on the hover.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
            .children(
              TooltipProvider(h, {
                props: {},
                view: () =>
                  Tooltip(h, {
                    key: "copy",
                    props: { open: model.copyTip },
                    onEmit: {
                      RequestedOpen: () => PageMessage.RequestedCopyTip({ open: true }),
                      RequestedClose: () => PageMessage.RequestedCopyTip({ open: false }),
                    },
                    view: (tooltip) =>
                      h.div.children(
                        tooltip.trigger(h.button).children("Copy link"),
                        tooltip.content({}, "Copies the order's link")
                      ),
                  }),
              })
            ),
          // A fourth one for the info button, whose popover opens on its right, past the ancestor's
          // end. It takes its name from the page's nb-NO LocaleProvider.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
            .children(
              PopoverInfoButton(h, {
                key: "rent",
                props: { open: model.rentInfo },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedRentInfo({ open: true }),
                  RequestedClose: () => PageMessage.RequestedRentInfo({ open: false }),
                  Settled: () => undefined,
                },
                view: () => "Grid rent is the fee for using the electricity grid.",
              })
            ),
          // A fifth one for the dropdown menu, which opens below its trigger, past the ancestor's end.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
            .children(
              DropdownMenu(h, {
                key: "order-actions",
                props: {
                  open: model.orderMenu,
                  items: [
                    { value: "duplicate", label: "Duplicate" },
                    { value: "archive", label: "Archive" },
                  ],
                },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedOrderMenu({ open: true }),
                  RequestedClose: () => PageMessage.RequestedOrderMenu({ open: false }),
                  Picked: ({ value }) => PageMessage.PickedOrderAction({ value }),
                  Highlighted: () => undefined,
                  RequestedQuery: () => undefined,
                  Settled: () => undefined,
                },
                view: (menu) =>
                  h.div.children(
                    menu.trigger({ element: h.button }).children("Order actions"),
                    menu.content(
                      {},
                      menu.item({ element: h.div, value: "duplicate" }).children("Duplicate"),
                      menu
                        .item({ element: h.div, value: "archive", variant: "destructive" })
                        .children("Archive")
                    )
                  ),
              })
            ),
          // A sixth one for the select, whose popup opens over its trigger, past the ancestor's ends.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 40px")
            .children(
              Select(h, {
                key: "delivery",
                props: {
                  open: model.delivery,
                  value: model.deliveryValue,
                  name: "delivery",
                  items: [
                    { value: "pickup", label: "Pickup" },
                    { value: "standard", label: "Standard" },
                    { value: "express", label: "Express" },
                  ],
                },
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedDelivery({ open: true }),
                  RequestedClose: () => PageMessage.RequestedDelivery({ open: false }),
                  Picked: ({ value }) =>
                    Predicate.isString(value) ? PageMessage.PickedDelivery({ value }) : undefined,
                  Settled: () => undefined,
                },
                view: (select) =>
                  h.div.children(
                    select
                      .triggerWithCaret(h.button.attr("aria-label", "Delivery"))
                      .children(select.value(h.span)),
                    select.content(
                      {},
                      select.itemRow({ element: h.div, value: "pickup" }),
                      select.itemRow({ element: h.div, value: "standard" }),
                      select.itemRow({ element: h.div, value: "express" })
                    )
                  ),
              })
            ),
          // A seventh one for the sheet, whose panel fills the viewport's left edge.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
            .children(
              Sheet(h, {
                key: "meter",
                props: { open: model.meter },
                side: "left",
                onEmit: {
                  RequestedOpen: () => PageMessage.RequestedMeter({ open: true }),
                  RequestedClose: () => PageMessage.RequestedMeter({ open: false }),
                  Settled: () => undefined,
                  Snapped: () => undefined,
                },
                view: (sheet) =>
                  h.div.children(
                    sheet.trigger(h.button).children("Meter details"),
                    sheet.panel(
                      {},
                      sheet.header(h.div).children(sheet.title(h.h2).children("Meter readings")),
                      sheet.body(h.div).children("Usage history.")
                    )
                  ),
              })
            ),
          // An eighth one for the navigation menu, whose popup opens below its trigger, past the
          // ancestor's end.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 300px; height: 40px")
            .children(
              NavigationMenu(h, {
                key: "plans",
                props: { value: model.plans },
                onEmit: {
                  RequestedOpen: ({ value }) => PageMessage.RequestedPlans({ value }),
                  RequestedClose: () => PageMessage.RequestedPlans({ value: null }),
                  Settled: () => undefined,
                },
                view: (menu) =>
                  menu.root(h.nav.attr("aria-label", "Plans")).children(
                    menu.list(h.ul).children(
                      // A trigger before the last, whose panel Tab leaves for the next trigger.
                      menu
                        .item(h.li)
                        .children(menu.trigger({ element: h.button, value: "tariffs" }).children("Tariffs")),
                      menu
                        .item(h.li)
                        .children(menu.trigger({ element: h.button, value: "plans" }).children("Plans"))
                    ),
                    menu.panelPopup(
                      {},
                      menu.value === "tariffs" &&
                        menu
                          .content(h.div)
                          .children(
                            menu.link({ element: h.a.attr("href", "#hourly") }).children("Hourly"),
                            menu.link({ element: h.a.attr("href", "#night") }).children("Night")
                          ),
                      menu.value === "plans" &&
                        menu.content(h.div).children(
                          menu.link({ element: h.a.attr("href", "#fixed") }).children("Fixed price"),
                          menu.link({ element: h.a.attr("href", "#spot") }).children("Spot price"),
                          // A submenu that opens to the right of its trigger.
                          NavigationMenu(h, {
                            props: {
                              value: model.region,
                              orientation: "vertical",
                              side: "right",
                              align: "end",
                            },
                            onEmit: {
                              RequestedOpen: ({ value }) => PageMessage.RequestedRegion({ value }),
                              RequestedClose: () => PageMessage.RequestedRegion({ value: null }),
                              Settled: () => undefined,
                            },
                            view: (submenu) =>
                              submenu
                                .root(h.nav.attr("aria-label", "Regions"))
                                .children(
                                  submenu
                                    .list(h.ul)
                                    .children(
                                      submenu
                                        .item(h.li)
                                        .children(
                                          submenu
                                            .trigger({ element: h.button, value: "north" })
                                            .children("North")
                                        )
                                    ),
                                  submenu.panelPopup(
                                    {},
                                    submenu.value === "north" &&
                                      submenu
                                        .content(h.div)
                                        .children(
                                          submenu
                                            .link({ element: h.a.attr("href", "#tromso") })
                                            .children("Tromsø")
                                        )
                                  )
                                ),
                          }),
                          // An inline menu that shows its open item's panel beside its list.
                          NavigationMenuInline(h, {
                            props: { value: model.audience, orientation: "vertical" },
                            onEmit: {
                              RequestedOpen: ({ value }) => PageMessage.RequestedAudience({ value }),
                            },
                            view: (inline) =>
                              inline
                                .root(h.div)
                                .children(
                                  inline
                                    .list(h.ul)
                                    .children(
                                      inline
                                        .item(h.li)
                                        .children(
                                          inline
                                            .trigger({ element: h.button, value: "homes" })
                                            .children("Homes")
                                        ),
                                      inline
                                        .item(h.li)
                                        .children(
                                          inline
                                            .trigger({ element: h.button, value: "businesses" })
                                            .children("Businesses")
                                        )
                                    ),
                                  inline
                                    .viewport(h.div)
                                    .children(
                                      inline.value === "homes" &&
                                        inline
                                          .content(h.div)
                                          .children(
                                            inline
                                              .link({ element: h.a.attr("href", "#charger") })
                                              .children("Home charger")
                                          ),
                                      inline.value === "businesses" &&
                                        inline
                                          .content(h.div)
                                          .children(
                                            inline
                                              .link({ element: h.a.attr("href", "#fleet") })
                                              .children("Fleet")
                                          )
                                    )
                                ),
                          })
                        )
                    )
                  ),
              })
            ),
          // A ninth one for the toasts, whose viewport sits in the top layer at the viewport's corner.
          h.div
            .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
            .children(
              Toast(h, {
                key: "notices",
                props: { timeout: 0 },
                view: (toasts) =>
                  h.div.children(
                    ToasterRelay(h, {}),
                    NoticePoster(h, {}),
                    toasts.viewport(h.div).children(
                      ...toasts.toasts.map((toast) =>
                        toasts.toast(toast, {
                          action: (button) =>
                            button
                              .on("click", () => PageMessage.UndidNotice({ id: toast.id }))
                              .children("Angre"),
                        })
                      )
                    )
                  ),
              })
            ),
          h.output.attr("aria-label", "Undone notice").children(model.undone),
          h.output.attr("aria-label", "Order action").children(model.orderAction),
          h.output.attr("aria-label", "Discards").children(String(model.discards)),
          // Room below the last control, so the select's trigger can scroll to the viewport's middle,
          // where the kit opens the popup over it.
          h.div.attr("style", "height: 100vh")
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
  const App = Component.provide(
    Page,
    Layer.provideMerge(
      Layer.mergeAll(ExportReadings.layer, DropExportLink.layer),
      Layer.mergeAll(Toaster.layer, ExportLink.layer)
    )
  );
  Layer.launch(BrowserHost.mount(App, {}, container)).pipe(Effect.runFork);
}
