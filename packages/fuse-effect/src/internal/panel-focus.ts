import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { isHTMLElement, isKeyboardEvent, isShadowRoot } from "@elmeragroup/fuse-core/dom/dom-node";

import { focusedFrom, tabStopsIn, treeOf } from "./tab-stops";

/** Whether `event` is Tab, with or without Shift, that nothing has taken yet. */
const isOpenTab = (event: KeyboardEvent): boolean =>
  event.key === "Tab" && !event.defaultPrevented && !event.altKey && !event.ctrlKey && !event.metaKey;

/** The popup an expanded trigger controls, in the trigger's own tree, or `null` while it is collapsed. */
const panelOf = (trigger: HTMLElement): HTMLElement | null => {
  if (trigger.getAttribute("aria-expanded") !== "true") return null;
  const id = trigger.getAttribute("aria-controls");
  return id === null ? null : treeOf(trigger).getElementById(id);
};

/**
 * Moves focus from an expanded trigger to the first Tab stop of the popup it controls, on Tab
 * without a modifier, and cancels the key's default. A trigger that is collapsed, or whose popup has
 * no stop, leaves Tab alone.
 */
const enterPanel = (trigger: HTMLElement) => (event: KeyboardEvent) => {
  if (!isOpenTab(event) || event.shiftKey) return;
  const panel = panelOf(trigger);
  const first = panel === null ? undefined : tabStopsIn(panel)[0];
  if (first === undefined) return;
  event.preventDefault();
  first.focus();
};

/**
 * In a shadow root, takes Tab through the tree with the open panel just after its trigger, as the
 * kit's own Tab handling does in a document: the kit collects the page's stops from the document's
 * body, which does not see into a shadow root, so there it leaves every step to the browser. It
 * moves focus only where the browser's order differs, and leaves a step out of the tree to the
 * browser.
 */
const bridgeTab = (trigger: HTMLElement, tree: ShadowRoot) => (event: Event) => {
  // A shadow root's listeners take a plain `Event`.
  if (!isKeyboardEvent(event, tree) || !isOpenTab(event)) return;
  const panel = panelOf(trigger);
  const focused = focusedFrom(trigger);
  if (panel === null || focused === null) return;
  const stops = tabStopsIn(tree);
  const inside = stops.filter((stop) => panel.contains(stop));
  const outside = stops.filter((stop) => !panel.contains(stop));
  const after = outside.indexOf(trigger) + 1;
  if (inside.length === 0 || after === 0) return;
  const order = [...outside.slice(0, after), ...inside, ...outside.slice(after)];
  const step = event.shiftKey ? -1 : 1;
  const at = order.findIndex((stop) => stop === focused);
  const next = at === -1 ? undefined : order[at + step];
  const native = stops[stops.findIndex((stop) => stop === focused) + step];
  if (next === undefined || next === native) return;
  event.preventDefault();
  next.focus();
};

/**
 * In a shadow root, returns focus to the trigger when Escape from its panel closes it, as the kit
 * does in a document: the kit looks the trigger and the focused element up in the document, which
 * does not see into a shadow root. Escape in a submenu's panel closes only the submenu, so only its
 * trigger takes focus back. Any later key or press forgets the Escape, so a close for another reason
 * leaves focus alone, as the kit's does.
 */
const returnFocusOnEscape = (trigger: HTMLElement, tree: ShadowRoot) => {
  let escaped = false;
  const onInput = (event: Event) => {
    escaped = false;
    if (!isKeyboardEvent(event, tree) || event.key !== "Escape") return;
    const panel = panelOf(trigger);
    const focused = focusedFrom(trigger);
    escaped = panel !== null && focused !== null && panel.contains(focused);
  };
  const observer = new MutationObserver(() => {
    if (!escaped || trigger.getAttribute("aria-expanded") !== "false") return;
    escaped = false;
    trigger.focus();
  });
  return {
    start: () => {
      tree.addEventListener("keydown", onInput, { capture: true });
      tree.addEventListener("pointerdown", onInput, { capture: true });
      observer.observe(trigger, { attributeFilter: ["aria-expanded"] });
    },
    stop: () => {
      tree.removeEventListener("keydown", onInput, { capture: true });
      tree.removeEventListener("pointerdown", onInput, { capture: true });
      observer.disconnect();
    },
  };
};

/**
 * Adds the trigger's listeners, and the shadow-root ones when its tree is a shadow root, and
 * returns their removal.
 */
const listen = (trigger: HTMLElement): (() => void) => {
  const enter = enterPanel(trigger);
  trigger.addEventListener("keydown", enter);
  const tree = treeOf(trigger);
  if (!isShadowRoot(tree)) return () => trigger.removeEventListener("keydown", enter);
  const bridge = bridgeTab(trigger, tree);
  const escape = returnFocusOnEscape(trigger, tree);
  tree.addEventListener("keydown", bridge);
  escape.start();
  return () => {
    trigger.removeEventListener("keydown", enter);
    tree.removeEventListener("keydown", bridge);
    escape.stop();
  };
};

// A part's decoration builder has no element type, so the mount takes any node and listens only on
// an HTML element, which a trigger always is in a browser host.
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const TrackPanelFocus = Mount.make("Fuse.TrackPanelFocus", {}, (trigger: unknown) =>
  isHTMLElement(trigger)
    ? Effect.acquireRelease(
        Effect.sync(() => listen(trigger)),
        (stop) => Effect.sync(stop)
      ).pipe(Effect.as(Component.noop))
    : Effect.succeed(Component.noop)
);

/**
 * The navigation menu's focus steps that Fuse takes for a trigger, as a headless part, as the kit
 * draws its own behavior. Its mount sits in a layer of its own, so a consumer's or the kit's
 * `onMount` on the same builder keeps its slot.
 *
 * - Tab from the open trigger goes to its panel's first stop. The kit draws the popup after its list
 *   and takes that step itself, except where it reckons the browser goes there anyway: when the
 *   panel's first link is the next stop in the page's order, as for the last trigger in the list. It
 *   counts links as stops, but WebKit's Tab skips links, as Safari does by default, so there focus
 *   passed the panel. Base UI's focus guards take the same step. The kit's own Tab handling skips a
 *   key whose default is canceled, and on this step it moves focus only.
 * - In a shadow root, Tab through and out of the panel, and focus back on the trigger when Escape
 *   closes it, which the kit takes only in a document.
 */
export const PanelFocus = Html.component({
  name: "FusePanelFocus",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ root: p.part((b) => b.onMount(TrackPanelFocus())) }),
});
