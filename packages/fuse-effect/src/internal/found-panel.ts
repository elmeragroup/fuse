/**
 * Takes `hidden` back off a collapsible panel that the kit hides again after a find-in-page match
 * has opened it. The kit's `beforematch` handler sends the match and starts a timer, a `setTimeout`
 * and then one animation frame. When the timer runs before the kit's `TrackPanel` receives the
 * props that say the panel is open, it writes `data-starting-style` and `hidden="until-found"`
 * back, as for a match the consumer did not open. `TrackPanel` receives new props after the
 * renderer draws them, and on a busy page the timer can run between the two. The panel then stays
 * hidden while its trigger reads `aria-expanded="true"`. The renderer's record of the open panel has
 * no `hidden`, so it leaves the stale attribute in place while the panel stays open. Drop this
 * module once the kit is fixed (#1538).
 */
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

/**
 * Repairs the panel after a match its collapsible opened. The wrapper passes the collapsible's
 * `open`, which reaches the mount after the renderer draws it, as `TrackPanel`'s props do. A
 * `beforematch` on the panel arms the repair, and `open` going false disarms it. While the repair is
 * armed and `open` is true, a `hidden="until-found"` on the panel is the kit's timer's, so the mount
 * removes it and the timer's `data-starting-style`, then disarms. It checks when `hidden` changes
 * and when `open` arrives, because the timer can run before or after the mount receives the open.
 *
 * The mount ignores the panel's `data-open`, because another part composed on the same builder, such
 * as an open collapsible's root, can write it on a closed panel. In a normal close, the mount
 * receives `open: false` with `TrackPanel` and disarms the repair before the kit writes `hidden`
 * again at the end of the exit transition. After a close that arrives within about a frame of the
 * match, the kit's own final render puts `hidden="until-found"` back.
 */
const RestoreFoundPanel = Mount.makeStream(
  "Fuse.RestoreFoundPanel",
  { args: { open: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (host: unknown, args, changes) => {
    if (!isHTMLElement(host)) return Stream.empty;
    let open = args.open;
    let armed = false;
    const repair = () => {
      if (!armed || !open || host.getAttribute("hidden") !== "until-found") return;
      host.removeAttribute("hidden");
      host.removeAttribute("data-starting-style");
      armed = false;
    };
    const follow = (next: { readonly open: boolean }) => {
      if (open && !next.open) armed = false;
      open = next.open;
      repair();
    };
    const install = () => {
      const controller = new AbortController();
      host.addEventListener(
        "beforematch",
        (event) => {
          if (event.target === host) armed = true;
        },
        { signal: controller.signal }
      );
      const observer = new MutationObserver(repair);
      observer.observe(host, { attributeFilter: ["hidden"] });
      return () => {
        controller.abort();
        observer.disconnect();
      };
    };
    return Stream.unwrap(
      Effect.acquireRelease(Effect.sync(install), (stop) => Effect.sync(stop)).pipe(
        Effect.as(
          changes.pipe(
            Stream.tap((next) => Effect.sync(() => follow(next))),
            Stream.drain
          )
        )
      )
    );
  }
);

/**
 * The repair as a headless part, as the kit draws its own behavior. `root`, on the panel, takes the
 * collapsible's `open` and adds the repair in a layer of its own, so the kit's panel mount on the
 * same builder keeps its slot. Its call runs the consumer's view, so a view that throws reaches the
 * `fallback` and `onFailure` passed to it, and no other.
 */
export const FoundPanel = Html.component({
  name: "FuseFoundPanel",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({
    root: p.part((b, open: boolean) => b.onMount(RestoreFoundPanel({ open }))),
  }),
});
