// The Carousel. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Carousel } from "@elmeragroup/fuse-effect/carousel";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const OffersMessage = UiSchema.TaggedEnum({ Requested: { index: Schema.Finite } });

/** Three slides 240px wide on the first page, under Previous, the slide picker and Next, in en-US. */
const CarouselFixture = Html.component({
  name: "CarouselFixture",
  model: Schema.Struct({ index: Schema.Finite }),
  message: OffersMessage,
}).make({
  init: () => ({ index: 0 }),
  update: { Requested: ($, { index }) => $.evolve({ index }) },
  view: (h, model) =>
    Carousel(h, {
      label: "Offers",
      props: { index: model.index, locale: "en-US" },
      onEmit: { RequestedIndex: ({ index }) => OffersMessage.Requested({ index }) },
      view: (carousel) =>
        carousel
          .root(h.div.attr("style", "width: 240px;"))
          .children(
            carousel
              .viewport(h.div)
              .children(
                ["Winter", "Spring", "Summer"].map((season) =>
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

/**
 * Mounts the Carousel.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountCarousel = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CarouselFixture, {}, container, { key }), parent);
