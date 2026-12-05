import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Carousel } from "@elmeragroup/fuse-effect/carousel";

import type { PageFamily } from "../family";

const OffersMessage = UiSchema.TaggedEnum({ Requested: { index: Schema.Finite } });

/** Three slides between Previous, the slide picker and Next, whose page lives in the model. */
const Offers = Html.component({
  name: "PackedCarousel",
  model: Schema.Struct({ index: Schema.Finite }),
  message: OffersMessage,
}).make({
  init: () => ({ index: 0 }),
  update: { Requested: ($, { index }) => $.evolve({ index }) },
  view: (h, model) =>
    Carousel(h, {
      label: "Tilbud",
      props: { index: model.index },
      onEmit: { RequestedIndex: ({ index }) => OffersMessage.Requested({ index }) },
      view: (carousel) =>
        carousel
          .root(h.div.attr("style", "width:240px"))
          .children(
            carousel
              .viewport(h.div)
              .children(
                ["Vinter", "Vår", "Sommer"].map((season) =>
                  carousel.slide(h.div.key(season)).children(h.p.children(season))
                )
              ),
            carousel
              .controls(h.div)
              .children(
                carousel.previous({ element: h.button }),
                carousel.indicators(h.div),
                carousel.next({ element: h.button })
              )
          ),
    }),
});

/** The Carousel, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Offers(h, {}) };
