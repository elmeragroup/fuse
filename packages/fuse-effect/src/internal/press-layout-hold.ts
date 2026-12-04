import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { watchPresses } from "@elmeragroup/fuse-core/dom/press-layout-hold";

/**
 * Registers a field root with core's press layout hold while the root is in the page, so a press
 * outside the focused field holds the root's height until its click lands.
 */
// A part's decoration builder has no element type, so the mount takes any node and holds only an
// HTML element, which a field root always is in a browser host.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const HoldPressLayout = Mount.make("Fuse.Field.HoldPressLayout", {}, (root: unknown) =>
  isHTMLElement(root)
    ? Effect.acquireRelease(
        Effect.sync(() => watchPresses({ root, alsoOwns: () => false })),
        (stop) => Effect.sync(stop)
      ).pipe(Effect.as(Component.noop))
    : Effect.succeed(Component.noop)
);

/**
 * The press layout hold as a headless part, as the kit draws its own behavior: `root` adds the
 * hold's mount in a layer of its own, so a consumer's `onMount` on the same builder keeps its slot
 * and both run.
 */
export const PressLayoutHold = Html.component({
  name: "FusePressLayoutHold",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ root: p.part((b) => b.onMount(HoldPressLayout())) }),
});
