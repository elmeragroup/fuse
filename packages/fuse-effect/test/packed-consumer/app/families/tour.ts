import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import {
  defineTour,
  initialTourSession,
  Tour,
  TourPopup,
  TourRequest,
  TourSession,
  TourTarget,
} from "@elmeragroup/fuse-effect/tour";

import type { PageFamily } from "../family";

const packedTour = defineTour({
  id: "packed-tour",
  steps: ["intro", "usage"],
  content: {
    intro: { title: "Welcome aboard", placement: "center" },
    usage: { title: "Your usage", description: "What you used this month." },
  },
});

const PackedTourMessage = UiSchema.TaggedEnum({ Changed: { session: TourSession } });

/** A two-step tour: a centered welcome, then a step on a usage card, kept in localStorage. */
const PackedTour = Html.component({
  name: "PackedTour",
  model: Schema.Struct({ session: TourSession }),
  message: PackedTourMessage,
}).make({
  init: () => ({ session: initialTourSession() }),
  update: { Changed: ($, { session }) => $.evolve({ session }) },
  view: (h, model) =>
    Tour(h, {
      props: { session: model.session },
      onEmit: {
        Changed: ({ session }) => PackedTourMessage.Changed({ session }),
        Reported: () => undefined,
        Failed: () => undefined,
      },
      view: (tour) =>
        h.div.children(
          tour.trigger(h.button, TourRequest.Start({ tour: packedTour })).children("Take the tour"),
          TourTarget(h, {
            props: { tour: packedTour, step: "usage" },
            view: (target) => target.root(h.p.attr("style", "width: max-content")).children("Usage card"),
          }),
          TourPopup(h, {
            props: { tour: packedTour },
            view: (popup) =>
              popup.content(
                {},
                popup.header(h.div).children(popup.progress(h.div), popup.closeButton()),
                popup.title(h.h2),
                popup.description(h.p),
                popup.footer(h.div).children(popup.prev(h.button), popup.next(h.button))
              ),
          })
        ),
    }),
});

export const family: PageFamily = { order: 1000, view: (h) => PackedTour(h, {}) };
