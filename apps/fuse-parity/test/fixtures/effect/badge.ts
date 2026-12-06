// Badges in each family of variant and size. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Badge } from "@elmeragroup/fuse-effect/badge";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** A row of badges: the default, a small destructive one, a soft success one and a large outline info one. */
const BadgeFixture = Html.component({
  name: "BadgeFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Badge(h).children("Active"),
      Badge(h, { variant: "destructive", size: "sm" }).children("Overdue"),
      Badge(h, { variant: "soft-success" }).children("Paid"),
      Badge(h, { variant: "outline-info", size: "lg" }).children("Scheduled")
    ),
});

/**
 * Mounts the badges.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountBadges = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(BadgeFixture, {}, container, { key }), parent);
