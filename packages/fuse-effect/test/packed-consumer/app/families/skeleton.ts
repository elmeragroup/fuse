import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Skeleton, SkeletonReveal } from "@elmeragroup/fuse-effect/skeleton";

import type { PageFamily } from "../family";

const LoadMessage = UiSchema.TaggedEnum({ Shown: {}, Loaded: {}, Revealed: {} });

/**
 * A Skeleton bar and a reveal of one card, drawn once "Vis" is pressed and loaded once "Last inn"
 * is. Until then the page holds no pulse, which never ends, so another family's check that waits
 * for the page's animations still settles.
 */
const Loading = Html.component({
  name: "PackedSkeleton",
  model: Schema.Struct({ shown: Schema.Boolean, loading: Schema.Boolean, revealed: Schema.Finite }),
  message: LoadMessage,
}).make({
  init: () => ({ shown: false, loading: true, revealed: 0 }),
  update: {
    Shown: ($) => $.evolve({ shown: true }),
    Loaded: ($) => $.evolve({ loading: false }),
    Revealed: ($) => $.evolve({ revealed: (count) => count + 1 }),
  },
  view: (h, model) =>
    h.div.children(
      model.shown && model.loading
        ? Skeleton(h, { element: h.div.class("h-4 w-48").attr("id", "packed-skeleton") })
        : null,
      model.shown
        ? SkeletonReveal(h, {
            props: { loading: model.loading, reveal: "together" },
            onReveal: () => LoadMessage.Revealed(),
            content: h.div
              .class("w-64")
              .children(h.h3.children("Faktura 4711"), h.p.children("Forfaller 1. februar")),
          })
        : null,
      h.button.attr("type", "button").on("click", LoadMessage.Shown()).children("Vis"),
      h.button.attr("type", "button").on("click", LoadMessage.Loaded()).children("Last inn"),
      h.output.attr("aria-label", "Revealed").children(String(model.revealed))
    ),
});

/** The Skeleton and SkeletonReveal, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Loading(h, {}) };
