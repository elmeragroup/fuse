import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { pageList } from "@elmeragroup/fuse-core/dom/list-page";

/** The list inside the popup, the listbox that scrolls. */
const LIST = ':scope > [role="listbox"]';

/**
 * Pages the popup's list on PageDown and PageUp while the popup itself has focus, as React Fuse's
 * `Select.Content` does. A key a handler already canceled stays canceled, and a key that moves no
 * list keeps its default.
 */
const pageOnKey = (popup: HTMLElement) => (event: KeyboardEvent) => {
  if (
    (event.key !== "PageDown" && event.key !== "PageUp") ||
    event.target !== popup ||
    event.defaultPrevented
  )
    return;
  const list = popup.querySelector<HTMLElement>(LIST);
  if (list !== null && pageList(list, event.key === "PageDown")) event.preventDefault();
};

// A part's decoration builder has no element type, so the mount takes any node and pages only from
// an HTML element, which a div always is in a browser host.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const PageListOnKeys = Mount.make("Fuse.PageListOnKeys", {}, (popup: unknown) =>
  isHTMLElement(popup)
    ? Effect.acquireRelease(
        Effect.sync(() => {
          const listener = pageOnKey(popup);
          popup.addEventListener("keydown", listener);
          return () => {
            popup.removeEventListener("keydown", listener);
          };
        }),
        (remove) => Effect.sync(remove)
      ).pipe(Effect.as(Component.noop))
    : Effect.succeed(Component.noop)
);

/**
 * PageDown and PageUp on a select's popup as a headless part, as the kit draws its own behavior. The
 * kit focuses the popup while no option is highlighted, as after a press opens it, and leaves the
 * keys to the browser, which scrolls the focused popup, and the popup does not scroll. `root`, on
 * the popup, pages the list inside it with core's `pageList`. Its mount sits in a layer of its
 * own, so the kit's parts on the same builder keep their slots.
 */
export const ListPageKeys = Html.component({
  name: "FuseListPageKeys",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ root: p.part((b) => b.onMount(PageListOnKeys())) }),
});
