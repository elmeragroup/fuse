// Fuse's Avatar for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Avatar, AvatarGroup } from "@elmeragroup/fuse-effect/avatar";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** A 1px PNG that loads. */
export const AVATAR_PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/** A source that fails to load. */
export const AVATAR_BROKEN = "data:image/png;base64,not-a-png";

const AvatarFixtureProps = Schema.Struct({ sources: Schema.Array(Schema.String) });

/** The avatar fixture's props: one avatar per source, in a group. */
export type AvatarFixtureOptions = typeof AvatarFixtureProps.Type;

/** A group of Fuse avatars for Ada Lovelace, "AL" while an image is not loaded. */
const AvatarFixture = Html.component({
  name: "AvatarFixture",
  props: AvatarFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    AvatarGroup(h.div).children(
      ...h.props.sources.map((src, index) =>
        Avatar(h, {
          key: String(index),
          props: { src },
          view: (avatar) =>
            avatar
              .root(h.span)
              .children(
                avatar.image(h.img.attr("alt", "Ada Lovelace")),
                avatar.fallback(h.span)?.children("AL")
              ),
        })
      )
    ),
});

/**
 * Mounts a group of Fuse avatars.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the avatars before the test ends.
 */
export const mountAvatar = (options: AvatarFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AvatarFixture, options, container, { key }), parent);
