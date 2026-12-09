// The Tour: a run open on a step that points at a card, with every part of the popup drawn.
// Parity and looks mount this fixture from here.
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import {
  defineTour,
  initialTourSession,
  memoryTourStorage,
  Tour,
  TourPopup,
  TourRequest,
  TourBeacon,
  TourSession,
  TourStore,
  TourTarget,
} from "@elmeragroup/fuse-effect/tour";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The two-step tour both sides run: a card, then a plain-HTML price button. */
export const parityTour = defineTour({
  id: "parity",
  steps: ["usage", "price"],
  content: {
    usage: { title: "Usage", description: "Your usage this month." },
    price: { title: "Price", description: "What you pay per kWh." },
  },
});

const TourMessage = UiSchema.TaggedEnum({ Changed: { session: TourSession } });

/** A "Start tour" button, the usage card, the price button and the tour's popup. */
const TourFixture = Html.component({
  name: "TourFixture",
  model: Schema.Struct({ session: TourSession }),
  message: TourMessage,
}).make({
  init: () => ({ session: initialTourSession() }),
  update: { Changed: ($, { session }) => $.evolve({ session }) },
  view: (h, model) =>
    Tour(h, {
      props: { session: model.session },
      onEmit: {
        Changed: ({ session }) => TourMessage.Changed({ session }),
        Reported: () => undefined,
        Failed: () => undefined,
      },
      view: (tour) =>
        h.div.children(
          tour.trigger(h.button, TourRequest.Start({ tour: parityTour })).children("Start tour"),
          TourTarget(h, {
            props: { tour: parityTour, step: "usage" },
            view: (target) => target.root(h.div.attr("style", "width: 240px")).children("Usage card"),
          }),
          h.button.attrs({ type: "button", "data-tour-step": "parity.price" }).children("Price"),
          TourPopup(h, {
            props: { tour: parityTour },
            view: (popup) =>
              popup.content(
                {},
                popup.header(h.div).children(popup.progress(h.div), popup.closeButton()),
                popup.title(h.h2),
                popup.description(h.p),
                popup.footer(h.div).children(popup.skip(h.button), popup.prev(h.button), popup.next(h.button))
              ),
          })
        ),
    }),
});

/**
 * Mounts the Effect tour, with its records in memory.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTour = (parent?: Element) =>
  mountEffect(
    (container, key) =>
      BrowserHost.mount(
        Component.provide(TourFixture, Layer.succeed(TourStore, memoryTourStorage())),
        {},
        container,
        { key }
      ),
    parent
  );

/** A one-step tip that a beacon starts, shown under a spotlight with a ring. */
export const parityTip = defineTour({
  id: "parity-tip",
  steps: ["export"],
  content: { export: { title: "Export your data" } },
});

/** A beacon and the tip's popup, under a spotlight with a ring, holding focus. */
const TipFixture = Html.component({
  name: "TourTipFixture",
  model: Schema.Struct({ session: TourSession }),
  message: TourMessage,
}).make({
  init: () => ({ session: initialTourSession() }),
  update: { Changed: ($, { session }) => $.evolve({ session }) },
  view: (h, model) =>
    Tour(h, {
      props: { session: model.session },
      onEmit: {
        Changed: ({ session }) => TourMessage.Changed({ session }),
        Reported: () => undefined,
        Failed: () => undefined,
      },
      view: () =>
        h.div.children(
          h.div.attr("style", "padding: 120px").children(TourBeacon(h, { props: { tour: parityTip } })),
          TourPopup(h, {
            props: { tour: parityTip, modal: "trap-focus", spotlight: {}, ring: {} },
            view: (popup) => popup.content({}, popup.closeButton(), popup.title(h.h2), popup.next(h.button)),
          })
        ),
    }),
});

/**
 * Mounts the Effect tip, with its records in memory.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTourTip = (parent?: Element) =>
  mountEffect(
    (container, key) =>
      BrowserHost.mount(
        Component.provide(TipFixture, Layer.succeed(TourStore, memoryTourStorage())),
        {},
        container,
        { key }
      ),
    parent
  );
