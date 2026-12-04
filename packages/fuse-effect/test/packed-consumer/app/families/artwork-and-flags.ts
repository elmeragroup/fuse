import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { PartyingFace } from "@elmeragroup/fuse-effect/emoji";
import { flagAssets } from "@elmeragroup/fuse-effect/flags";
import { Check, Contract } from "@elmeragroup/fuse-effect/icons";
import { FkasMeter } from "@elmeragroup/fuse-effect/illustrations";

import type { PageFamily } from "../family";

/** An icon, a bespoke icon twice, an emoji, an illustration and a flag, each from its own entry. */
const ArtworkAndFlags = Html.component({
  name: "PackedArtworkAndFlags",
  model: Schema.Struct({}),
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => ({}),
  update: {},
  view: (h) =>
    h.div.children(
      Check(h, { title: "Done", element: h.svg.class("size-5") }),
      Contract(h, { key: "first" }),
      Contract(h, { key: "second" }),
      PartyingFace(h, { label: "Party", element: h.svg.class("size-6") }),
      FkasMeter(h, { title: "Meter" }),
      h.img.attrs({ id: "flag", alt: "Norway", src: flagAssets.NO })
    ),
});

/** The part after the form. */
export const family: PageFamily = { order: 20, view: (h) => ArtworkAndFlags(h, {}) };
