// The Effect apps the tour's browser files mount: a consumer whose Model holds the session, with
// React Fuse's `tour.browser.test.tsx` fixture drawn from the Effect parts.
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import * as UiSchema from "effect/ui/UiSchema";
import { expect, vi } from "vitest";
import { page } from "vitest/browser";

import { TourRecordSchema } from "../src/internal/tour-schema";
import { Tooltip } from "../src/tooltip";
import {
  defineTour,
  initialTourSession,
  isTourStepDone,
  memoryTourStorage,
  Tour,
  TourAutoStart,
  TourBeacon,
  TourDefinitionSchema,
  TourEvent,
  TourPopup,
  TourPopupProps,
  TourRequest,
  TourSession,
  tourDoneCount,
  tourStateOf,
  TourStore,
  TourTarget,
} from "../src/tour";
import type { TourDefinition, TourPopupParts, TourRecords, TourStorage } from "../src/tour";
import { serveAndHydrate } from "./hydrate";
import { mountEffect } from "./mount";

export const welcome = defineTour({
  id: "welcome",
  steps: ["intro", "usage", "price"],
  targetTimeoutMs: 100,
  content: { intro: { title: "Welcome", description: "A short look around.", placement: "center" } },
});

/** The words React Fuse's fixture registers through `Tour.Target` and `useTourStep`. */
const wordsOf = (stepId: string) =>
  stepId === "usage"
    ? { title: "Usage", description: "Your usage this month." }
    : stepId === "price"
      ? { title: "Price", description: "What you pay per kWh." }
      : undefined;

const DemoMessage = UiSchema.TaggedEnum({
  Changed: { session: TourSession },
  Reported: { event: TourEvent },
  Failed: { source: Schema.String },
  Shifted: {},
  Opened: {},
  ToggledTip: { open: Schema.Boolean },
});

/** A part that names a tour once the user opens it, as React Fuse's late checklist parts do. */
const LateReader = Schema.Literals(["none", "target", "beacon", "auto", "popup"]);

const Boolean$ = Schema.Boolean;

/** The checklist tour React Fuse's late-registration cases make known. */
export const setup = defineTour({ id: "setup", steps: ["meter", "payment"] });

/** What the demo draws besides the starter: which tours, targets, popups and extras. */
export const DemoProps = Schema.Struct({
  tours: Schema.Array(TourDefinitionSchema),
  /** Draws the usage card and the price button of React Fuse's `renderWelcome`. */
  welcomeTargets: Schema.Boolean,
  /** Plain-HTML targets, each a `data-tour-step` value and its text. */
  plain: Schema.Array(
    Schema.Struct({ step: Schema.String, text: Schema.String, style: Schema.optional(Schema.String) })
  ),
  /** The popup's props beside its tour, or `null` for none. */
  popup: Schema.NullOr(TourPopupProps.mapFields(({ tour: _tour, ...rest }) => rest)),
  /** Draws only the title and Next in the popup, as React Fuse's minimal popups do. */
  minimal: Schema.Boolean,
  /** Tours to auto-start, with their delays. */
  autoStart: Schema.Array(Schema.Struct({ tour: TourDefinitionSchema, delayMs: Schema.Finite })),
  /** Tours with a beacon. */
  beacons: Schema.Array(TourDefinitionSchema),
  autoStartCooldownMs: Schema.optional(Schema.Finite),
  initialRecords: Schema.optional(Schema.Record(Schema.String, TourRecordSchema)),
  /**
   * What the popup's body adds: a "Note" text input, a part that throws while a step shows, a
   * second close button named "Dismiss", as a view that draws one per breakpoint, or a description
   * whose own `forward` hook fills it.
   */
  extras: Schema.Literals(["none", "note", "throwing", "twoCloses", "forwardedDescription"]),
  /** The checklist controls of React Fuse's `Checklist`. */
  checklist: Schema.Boolean,
  /** A hidden "Shift" button that moves the usage card 120px down without changing the page height. */
  shifting: Boolean$,
  /** The reader an "Open the checklist" button draws for the `setup` tour. */
  late: LateReader,
  /** A Fuse tooltip, "Hint", beside the page controls. */
  tooltip: Boolean$,
  /** Whether the app stops drawing the `Tour` as it hears `Ended`, as an app that navigates away. */
  leaveOnEnd: Boolean$,
  /** Whether the tours have no Start buttons, so only `autoStart` starts them. */
  autoOnly: Boolean$,
});

export type DemoOptions = typeof DemoProps.Type;

const DEFAULTS: DemoOptions = {
  tours: [welcome],
  welcomeTargets: true,
  plain: [],
  popup: {},
  minimal: false,
  autoStart: [],
  beacons: [],
  extras: "none",
  checklist: false,
  shifting: false,
  late: "none",
  tooltip: false,
  leaveOnEnd: false,
  autoOnly: false,
};

const popupBody = (
  h: Html.H<typeof DemoMessage.Type>,
  popup: TourPopupParts<typeof DemoMessage.Type>,
  minimal: boolean,
  extras: DemoOptions["extras"]
) => {
  if (extras === "throwing" && popup.step !== null) throw new Error("broken words");
  const words = popup.step === null ? undefined : wordsOf(popup.step.stepId);
  return minimal
    ? [
        popup.title(h.h2.children(words?.title)),
        extras === "note" ? h.input.attr("aria-label", "Note") : null,
        popup.next(h.button),
      ]
    : [
        popup
          .header(h.div)
          .children(
            popup.progress(h.div),
            popup.closeButton(),
            extras === "twoCloses" ? popup.closeButton({ label: "Dismiss" }) : null
          ),
        popup.title(h.h2.children(words?.title)),
        popup.description(
          extras === "forwardedDescription"
            ? h.p.forward((p) => p.children("Filled by a hook"))
            : h.p.children(words?.description)
        ),
        popup.footer(h.div).children(popup.skip(h.button), popup.prev(h.button), popup.next(h.button)),
      ];
};

// The `setup` checklist's list, whose payment item is a plain-HTML target, with the reader that
// names the tour.
const lateReader = (h: Html.H<typeof DemoMessage.Type>, late: typeof LateReader.Type) =>
  h.ul(
    h.li.attr("data-tour-step", "setup.payment").children("Add a payment method"),
    late === "target"
      ? TourTarget(h, {
          props: { tour: setup, step: "meter" },
          view: (target) => target.root(h.li).children("Connect your meter"),
        })
      : h.li.attr("data-tour-step", "setup.meter").children("Connect your meter"),
    late === "beacon" ? h.li(TourBeacon(h, { props: { tour: setup, step: "meter" } })) : null,
    late === "auto" ? TourAutoStart(h, { props: { tour: setup, delayMs: 0 } }) : null,
    late === "popup"
      ? TourPopup(h, { props: { tour: setup }, view: (parts) => parts.content({}, parts.title(h.h2)) })
      : null
  );

const Demo = Html.component({
  name: "TourDemo",
  props: DemoProps,
  model: Schema.Struct({
    session: TourSession,
    events: Schema.Array(TourEvent),
    failures: Schema.Array(Schema.String),
    shifted: Schema.Boolean,
    opened: Schema.Boolean,
    remounts: Schema.Finite,
    tip: Schema.Boolean,
    left: Schema.Boolean,
  }),
  message: DemoMessage,
}).make({
  init: ({ props }) => ({
    session: initialTourSession(props.initialRecords),
    events: [],
    failures: [],
    shifted: false,
    opened: false,
    remounts: 0,
    tip: false,
    left: false,
  }),
  update: {
    Changed: ($, { session }) => $.evolve({ session }),
    Reported: ($, { event }) =>
      $.evolve({
        events: (all) => [...all, event],
        left: (left) => left || ($.props.leaveOnEnd && event._tag === "Ended"),
      }),
    Failed: ($, { source }) => $.evolve({ failures: (all) => [...all, source] }),
    Shifted: ($) => $.evolve({ shifted: true }),
    Opened: ($) => $.evolve({ opened: true, remounts: (count) => count + 1 }),
    ToggledTip: ($, { open }) => $.evolve({ tip: open }),
  },
  view: (h, model) => {
    const { tours, popup, minimal, autoStartCooldownMs } = h.props;
    if (model.left) return h.p.children("Left the tour");
    return Tour(h, {
      props: { session: model.session, autoStartCooldownMs },
      onEmit: {
        Changed: ({ session }) => DemoMessage.Changed({ session }),
        Reported: ({ event }) => DemoMessage.Reported({ event }),
        Failed: ({ source }) => DemoMessage.Failed({ source }),
      },
      view: (tour) =>
        h.div(
          ...tours.map((each) =>
            h.div
              .key(each.id)
              .children(
                h.props.autoOnly
                  ? null
                  : tour.trigger(h.button, TourRequest.Start({ tour: each })).children(`Start ${each.id}`),
                h.output.attr("aria-label", `${each.id} state`).children(tourStateOf(model.session, each.id))
              )
          ),
          h.props.welcomeTargets
            ? h.div.attr("data-testid", "page-controls").children(
                h.props.shifting
                  ? h.button
                      .attrs({ type: "button", hidden: "" })
                      .on("click", DemoMessage.Shifted())
                      .children("Shift")
                  : null,
                h.div
                  .attr(
                    "style",
                    model.shifted
                      ? "padding-block: 120px 0"
                      : h.props.shifting
                        ? "padding-block: 0 120px"
                        : undefined
                  )
                  .children(
                    TourTarget(h, {
                      key: "usage",
                      props: { tour: welcome, step: "usage" },
                      view: (target) => target.root(h.div).children("Usage card"),
                    })
                  ),
                h.button.attrs({ type: "button", "data-tour-step": "welcome.price" }).children("Price")
              )
            : null,
          h.props.checklist
            ? h.div(
                h.output
                  .attr("aria-label", "Done count")
                  .children(String(tourDoneCount(model.session, welcome))),
                h.output
                  .attr("aria-label", "Usage done")
                  .children(String(isTourStepDone(model.session, welcome, "usage"))),
                tour
                  .trigger(h.button, TourRequest.Start({ tour: welcome, at: "usage", mode: "step" }))
                  .children("Show the usage tip"),
                ...welcome.steps.map((step) =>
                  tour
                    .trigger(h.button.key(step), TourRequest.CompleteStep({ tour: welcome, step }))
                    .children(`Finish ${step}`)
                )
              )
            : null,
          h.props.late === "none"
            ? null
            : h.div(
                h.button
                  .attr("type", "button")
                  .on("click", DemoMessage.Opened())
                  .children("Open the checklist"),
                model.opened ? lateReader(h, h.props.late) : null
              ),
          h.props.tooltip
            ? Tooltip(h, {
                props: { open: model.tip, delay: 0 },
                onEmit: {
                  RequestedOpen: () => DemoMessage.ToggledTip({ open: true }),
                  RequestedClose: () => DemoMessage.ToggledTip({ open: false }),
                },
                view: (parts) =>
                  h.span.children(
                    parts.trigger(h.button).children("Hint"),
                    parts.content({}, "Add to library")
                  ),
              })
            : null,
          ...h.props.plain.map(({ step, text, style }) =>
            h.div.key(step).attrs({ "data-tour-step": step, style }).children(text)
          ),
          // "Remount auto start" draws the auto starts once more, then again, as a remount does.
          ...(h.props.late === "none" && model.opened && model.remounts % 2 === 1
            ? []
            : h.props.autoStart.map(({ tour: each, delayMs }) =>
                TourAutoStart(h, { key: each.id, props: { tour: each, delayMs } })
              )),
          ...h.props.beacons.map((each) => TourBeacon(h, { key: each.id, props: { tour: each } })),
          h.props.autoStart.length === 0
            ? null
            : h.button
                .attr("type", "button")
                .on("click", DemoMessage.Opened())
                .children("Remount auto start"),
          h.output.attr("aria-label", "events").children(JSON.stringify(model.events)),
          h.output.attr("aria-label", "failures").children(model.failures.join(",")),
          ...(popup === null
            ? []
            : tours.map((each) =>
                TourPopup(h, {
                  key: each.id,
                  props: { ...popup, tour: each },
                  view: (parts) => parts.content({}, ...popupBody(h, parts, minimal, h.props.extras)),
                  onFailure: (failure) => DemoMessage.Failed({ source: `popup ${String(failure.cause)}` }),
                })
              ))
        ),
    });
  },
});

/** Mounts the demo with `storage`, a fresh memory storage unless given, in `parent`. */
export const mountTour = (
  options: Partial<DemoOptions> = {},
  storage: TourStorage = memoryTourStorage(),
  parent: ParentNode = document.body
) => {
  const mounted = mountEffect(
    (container, key) =>
      BrowserHost.mount(
        Component.provide(Demo, Layer.succeed(TourStore, storage)),
        { ...DEFAULTS, ...options },
        container,
        { key }
      ),
    parent
  );
  return { ...mounted, storage };
};

/**
 * Renders the demo on the server with `storage`, a fresh memory storage unless given, puts the HTML
 * on the page and hydrates it there.
 */
export const hydrateTour = (
  options: Partial<DemoOptions> = {},
  storage: TourStorage = memoryTourStorage()
) => {
  const app = Component.provide(Demo, Layer.succeed(TourStore, storage));
  const props = { ...DEFAULTS, ...options };
  return serveAndHydrate(
    (key) => HtmlServer.renderToHtml(app, props, { key }),
    (container, state) => HtmlHydrate.hydrateEffect(app, props, container, state)
  );
};

/** The element with `role` and the exact accessible `name`. */
export const roleNamed = (role: Parameters<typeof page.getByRole>[0], name: string): HTMLElement =>
  // SAFETY: every role the tour's files look up is drawn as an HTML element.
  page.getByRole(role, { name, exact: true }).element() as HTMLElement;

/** Waits for the dialog named `name` and returns it. */
export async function dialogNamed(name: string): Promise<HTMLElement> {
  await expect.element(page.getByRole("dialog", { name, exact: true })).toBeVisible();
  return roleNamed("dialog", name);
}

/** Waits until no dialog shows. */
export async function expectNoDialog(): Promise<void> {
  await vi.waitFor(() => {
    expect(page.getByRole("dialog").query()).toBeNull();
  });
}

const RecordedEvents = Schema.fromJsonString(Schema.Array(TourEvent));

/** The events the demo recorded, as `Reported` carried them. */
export const eventsOf = (): ReadonlyArray<TourEvent> =>
  Schema.decodeSync(RecordedEvents)(roleNamed("status", "events").textContent);

/** The records `storage` holds. */
export const recordsOf = async (storage: TourStorage): Promise<TourRecords> => storage.read();

export type { TourDefinition };
