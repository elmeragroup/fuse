import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Avatar, AvatarGroup } from "@elmeragroup/fuse-effect/avatar";

import type { PageFamily } from "../family";

const BROKEN = "data:image/png;base64,not-a-png";

/** A row of one avatar whose image fails, so it shows its initials. */
const Profiles = Html.component({
  name: "PackedAvatar",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    AvatarGroup(h.div).children(
      Avatar(h, {
        props: { src: BROKEN },
        view: (avatar) =>
          avatar
            .root(h.span)
            .children(
              avatar.image(h.img.attr("alt", "Ada Lovelace")),
              avatar.fallback(h.span)?.children("AL")
            ),
      })
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => Profiles(h, {}) };
