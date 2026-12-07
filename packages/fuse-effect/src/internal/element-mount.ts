import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

/**
 * A mount that runs `install` on its host while the host is in the page, and the function `install`
 * returns when the host leaves.
 *
 * @param name - The mount's name.
 * @param install - Starts the behavior on the host and returns what stops it.
 * @returns The mount.
 */
export const elementMount = <const Name extends string>(
  name: Name,
  install: (host: HTMLElement) => () => void
) =>
  // A part's decoration builder has no element type, so the mount takes any node and runs only on an
  // HTML element, which the host always is in a browser host.
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  Mount.make(name, {}, (host: unknown) =>
    isHTMLElement(host)
      ? Effect.acquireRelease(
          Effect.sync(() => install(host)),
          (stop) => Effect.sync(stop)
        ).pipe(Effect.as(Component.noop))
      : Effect.succeed(Component.noop)
  );

/**
 * A mount as a headless part, as the kit draws its own behavior: `root` adds the mount in a layer of
 * its own, so a consumer's or the kit's `onMount` on the same builder keeps its slot and both run.
 *
 * @param name - The component's name.
 * @param mount - The mount `root` adds.
 * @returns The component.
 */
export const mountPart = <const Name extends string, A extends Component.Noop, R>(
  name: Name,
  mount: () => Mount.Issued<A, R, unknown, A>
) =>
  Html.component({
    name,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    parts: (p) => ({ root: p.part((b) => b.onMount(mount())) }),
  });
