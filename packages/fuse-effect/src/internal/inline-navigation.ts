import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { DirectionProvider } from "effect/ui/kit";
import * as ListNavigation from "effect/ui/kit/ListNavigation";
import * as Mount from "effect/ui/Mount";
import * as Renderer from "effect/ui/Renderer";
import * as UiSchema from "effect/ui/UiSchema";
import * as View from "effect/ui/View";

import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement, isNode } from "@elmeragroup/fuse-core/dom/dom-node";

import { tabStopsIn } from "./tab-stops";

/**
 * The open item, the axis the list runs along, and how long the mouse rests on a trigger before
 * its panel shows.
 *
 * - `value`: the `value` of the trigger whose panel shows, or `null`. Required: the consumer owns it.
 * - `orientation`: `"horizontal"` by default, where Right and Left move focus, swapped when the list
 *   is right-to-left: by the nearest kit `DirectionProvider`, or else by the list's CSS `direction`,
 *   as the kit's own lists read it. `"vertical"` uses Down and Up.
 * - `delay`: milliseconds the mouse rests on a trigger before its panel shows, 50 by default.
 */
export const InlineNavigationProps = Schema.Struct({
  value: Schema.NullOr(Schema.String),
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  delay: Schema.optional(Schema.Finite),
});

/** The props of an inline navigation menu. */
export type InlineNavigationProps = typeof InlineNavigationProps.Type;

/** Why an inline navigation menu asks to show a panel: a press on its trigger, or the mouse resting on it. */
export const InlineNavigationOpenReason = Schema.Literals(["trigger-press", "trigger-hover"]);

/** Why an inline navigation menu asks to show a panel. */
export type InlineNavigationOpenReason = typeof InlineNavigationOpenReason.Type;

/**
 * `RequestedOpen` asks for the panel of the trigger with `value` to show in place of the one that
 * shows, with the reason. Nothing asks to hide a panel: a press on the trigger whose panel shows
 * keeps it, and the pointer leaving keeps it.
 */
export const InlineNavigationEvents = UiSchema.TaggedEnum({
  RequestedOpen: { value: Schema.String, reason: InlineNavigationOpenReason },
});

/** What an inline navigation menu emits. */
export type InlineNavigationEvents = typeof InlineNavigationEvents.Type;

const InlineNavigationMessage = UiSchema.TaggedEnum({
  PressedTrigger: { value: Schema.String },
  EnteredTrigger: { value: Schema.String },
  LeftTrigger: {},
  CompletedWait: { value: Schema.String },
});

/** An enabled trigger, by its item's value. A disabled trigger carries no ref. */
const Trigger = Html.ref("FuseInlineNavigationTrigger", "button");

// A trigger disabled or removed during the wait sent no `pointerleave`, so the wait looks it up once
// it is over, as the kit's NavigationMenu does.
const WaitBeforeOpening = Command.make(
  "FuseInlineNavigation.WaitBeforeOpening",
  { args: { delay: Schema.Finite, value: Schema.String }, mode: "switch" },
  ({ delay, value }) =>
    Effect.gen(function* () {
      yield* Effect.sleep(delay);
      const trigger = yield* Renderer.Refs.use((refs) => refs.lookup(Trigger.at(value)));
      return Option.isSome(trigger)
        ? InlineNavigationMessage.CompletedWait({ value })
        : InlineNavigationMessage.LeftTrigger();
    })
);

/** The attribute the list tells its triggers and links by, with the menu's scope. */
const ITEM = "data-navigation-inline-item";
/** The attribute that names the item a trigger shows. */
const TRIGGER = "data-navigation-inline-trigger";

const attrSelector = (name: string, value: string): string => `[${name}="${CSS.escape(value)}"]`;

const modified = (event: KeyboardEvent): boolean =>
  event.defaultPrevented || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;

/** What the list's arrow keys read: the menu's scope, its axis, and the provider's direction. */
const ArrowKeyArgs = Schema.Struct({
  scope: Schema.String,
  orientation: ListNavigation.Orientation,
  /** The nearest `DirectionProvider`'s direction, `true` for right-to-left, or `null` without one. */
  rtl: Schema.NullOr(Schema.Boolean),
});

type ArrowKeyArgs = typeof ArrowKeyArgs.Type;

/**
 * Moves focus to the next item of the list that takes it on the kit's arrow keys for the list's
 * axis and direction, and cancels the key's default only when focus moved. A provider's direction
 * wins over the list's CSS `direction`, as in the kit. Focus stops at either end.
 */
const moveFocus = (list: HTMLElement, args: ArrowKeyArgs) => (event: KeyboardEvent) => {
  if (modified(event)) return;
  const rtl =
    args.orientation === "horizontal" &&
    (args.rtl ?? list.ownerDocument.defaultView?.getComputedStyle(list).direction === "rtl");
  const { next, previous } = ListNavigation.arrowKeys(args.orientation, rtl);
  if (event.key !== next && event.key !== previous) return;
  const target = event.target;
  if (!isNode(target)) return;
  const items = Array.from(list.querySelectorAll<HTMLElement>(attrSelector(ITEM, args.scope)));
  const from = items.findIndex((item) => item.contains(target));
  if (from < 0) return;
  const ahead = event.key === next ? items.slice(from + 1) : items.slice(0, from).reverse();
  const focused = activeElementFrom(list);
  const moved = ahead.some((item) => {
    if (item.getAttribute("aria-disabled") === "true") return false;
    item.focus();
    return activeElementFrom(list) !== focused;
  });
  if (moved) event.preventDefault();
};

/**
 * A mount's body that sends the host's keydown to `onKey` with the mount's latest args. A part's
 * decoration builder has no element type, so the body takes any node and listens only on an HTML
 * element, which a list and a root always are in a browser host.
 */
const onKeyDownMount =
  <A>(onKey: (element: HTMLElement, args: A) => (event: KeyboardEvent) => void) =>
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (element: unknown, args: A, changes: Stream.Stream<A>) => {
    if (!isHTMLElement(element)) return Effect.succeed(Component.noop);
    let current = args;
    const onKeyDown = (event: KeyboardEvent) => onKey(element, current)(event);
    return Effect.acquireRelease(
      Effect.sync(() => element.addEventListener("keydown", onKeyDown)),
      () => Effect.sync(() => element.removeEventListener("keydown", onKeyDown))
    ).pipe(
      Effect.tap(() =>
        Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              current = next;
            })
          )
        )
      ),
      Effect.as(Component.noop)
    );
  };

const TrackArrowKeys = Mount.make(
  "FuseInlineNavigation.TrackArrowKeys",
  { args: ArrowKeyArgs.fields },
  onKeyDownMount(moveFocus)
);

/** What Tab reads: the menu's scope and the item whose panel shows. */
const TabArgs = Schema.Struct({ scope: Schema.String, value: Schema.NullOr(Schema.String) });

/**
 * Takes Tab through the page with the open panel just after its trigger, though the viewport is
 * drawn after the list: Tab from the open trigger goes to the panel's first stop, Tab past the
 * panel's last stop to the stop after the trigger, and Shift+Tab the other way. It moves focus
 * itself for each of those steps, so the panel's links are stops in every engine. Tab from the root's
 * last stop, a trigger after the open one, leaves the root with the viewport inert for that key, so
 * neither the browser nor an enclosing navigation menu steps into the panel first. From the panel's
 * last stop, when the open trigger is the last, the viewport stays as it is: it holds focus, and the
 * page's order already leads out of the root. Shift+Tab into the root from after it reaches the
 * panel's last stop first, in document order, as Base UI's inline Root does. A panel with no stop
 * leaves Tab to the browser.
 */
const bridgeTab = (root: HTMLElement, scope: string, value: string | null) => (event: KeyboardEvent) => {
  if (event.key !== "Tab" || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
  const viewport = root.querySelector<HTMLElement>(attrSelector("data-navigation-inline-viewport", scope));
  const trigger =
    value === null
      ? null
      : root.querySelector<HTMLElement>(attrSelector(ITEM, scope) + attrSelector(TRIGGER, value));
  const focused = activeElementFrom(root);
  if (viewport === null || trigger === null || !isHTMLElement(focused)) return;
  const stops = tabStopsIn(root);
  const panel = stops.filter((stop) => viewport.contains(stop));
  const outside = stops.filter((stop) => !viewport.contains(stop));
  const after = outside.indexOf(trigger) + 1;
  if (panel.length === 0 || after === 0) return;
  const order = [...outside.slice(0, after), ...panel, ...outside.slice(after)];
  const at = order.indexOf(focused);
  if (at === -1) return;
  const next = order[at + (event.shiftKey ? -1 : 1)];
  if (next === undefined) {
    // Tab leaves the root from a trigger, but the browser would step into the panel first.
    if (!event.shiftKey && !viewport.inert && !viewport.contains(focused)) {
      viewport.inert = true;
      setTimeout(() => {
        viewport.inert = false;
      }, 0);
    }
    return;
  }
  event.preventDefault();
  next.focus();
};

const TrackTab = Mount.make(
  "FuseInlineNavigation.TrackTab",
  { args: TabArgs.fields },
  onKeyDownMount((root, args: typeof TabArgs.Type) => bridgeTab(root, args.scope, args.value))
);

const flag = (on: boolean): "" | undefined => (on ? "" : undefined);

/**
 * A headless navigation menu that shows its open item's panel in place, in a viewport beside its
 * list, rather than in a popup. It is built the way the kit builds its own: the consumer owns
 * `value`, stores what `RequestedOpen` asks for, and draws the markup through parts that take its
 * builders. It owns the ARIA and data attributes, the list's arrow keys, the hover timing and the
 * Tab order around the panel.
 *
 * A trigger is a disclosure button with `aria-expanded`. A press, Enter or Space on a trigger, or
 * the mouse resting on it `delay` milliseconds, asks to show its panel; nothing asks to hide one.
 * The arrow keys move focus along the list without showing a panel, the kit's `ListNavigation` keys
 * for its axis, read right-to-left from the nearest kit `DirectionProvider`, or else from the list's
 * CSS `direction`. Focus and Tab stops are read in the root's own tree, so a menu in a shadow root
 * works. Escape is left to the page, so
 * in a navigation menu's panel it closes that panel. `root` takes the root element, `list` the
 * list, `item` an item, `trigger({ element, value, disabled })` a trigger, `link({ element, active })`
 * a link, and `viewport` the element the panel is drawn in. `value` is the item that shows. Two
 * menus under one parent each need a `key`.
 */
export const InlineNavigation = Html.component({
  name: "FuseInlineNavigation",
  props: InlineNavigationProps,
  model: Schema.Struct({}),
  message: InlineNavigationMessage,
  events: InlineNavigationEvents,
  reads: { provider: { provider: DirectionProvider, optional: true } },
  restore: false,
}).make({
  init: () => ({}),
  update: {
    PressedTrigger: ($, { value }) =>
      $.props.value === value
        ? $.run(Command.interrupt(WaitBeforeOpening))
        : $.run(Command.interrupt(WaitBeforeOpening)).emit(
            InlineNavigationEvents.RequestedOpen({ value, reason: "trigger-press" })
          ),
    EnteredTrigger: ($, { value }) =>
      $.props.value === value
        ? $.run(Command.interrupt(WaitBeforeOpening))
        : $.run(WaitBeforeOpening.make({ delay: $.props.delay ?? 50, value })),
    LeftTrigger: ($) => $.run(Command.interrupt(WaitBeforeOpening)),
    CompletedWait: ($, { value }) =>
      $.props.value === value
        ? $.model
        : $.emit(InlineNavigationEvents.RequestedOpen({ value, reason: "trigger-hover" })),
  },
  parts: (p) => {
    const props = p.props;
    const scope = p.id("menu");
    const viewportId = p.id("viewport");
    const triggerPart = p.part("button", (b, item: string, disabled: boolean) => {
      const expanded = props.value === item;
      const button = b
        .attrs({
          type: "button",
          "aria-expanded": `${expanded}`,
          "data-popup-open": flag(expanded),
          "data-disabled": flag(disabled),
          [ITEM]: scope,
          [TRIGGER]: item,
        })
        .disabled(disabled);
      return disabled
        ? button
        : button
            .ref(Trigger.at(item))
            .on("click", InlineNavigationMessage.PressedTrigger({ value: item }))
            .on("pointerenter", ({ pointerType }) =>
              pointerType === "touch" ? undefined : InlineNavigationMessage.EnteredTrigger({ value: item })
            )
            .on("pointerleave", ({ pointerType }) =>
              pointerType === "touch" ? undefined : InlineNavigationMessage.LeftTrigger()
            );
    });
    const linkPart = p.part("a", (b, active: boolean) =>
      b.attrs({ "aria-current": active ? "page" : undefined, "data-active": flag(active), [ITEM]: scope })
    );
    return {
      value: props.value,
      root: p.part((b) => b.onMount(TrackTab({ scope, value: props.value }))),
      list: p.part("ul", (b) =>
        b.onMount(
          TrackArrowKeys({
            scope,
            orientation: props.orientation ?? "horizontal",
            rtl: p.reads.provider === undefined ? null : p.reads.provider.direction === "rtl",
          })
        )
      ),
      item: p.part("li", (b) => b),
      trigger: View.wrapPart(
        triggerPart,
        <B extends View.PartTarget<"button">>(options: {
          readonly element: B;
          readonly value: string;
          readonly disabled?: boolean | undefined;
        }): ReturnType<B["attr"]> => triggerPart(options.element, options.value, options.disabled === true)
      ),
      link: View.wrapPart(
        linkPart,
        <B extends View.PartTarget<"a">>(options: {
          readonly element: B;
          readonly active?: boolean | undefined;
        }): ReturnType<B["attr"]> => linkPart(options.element, options.active === true)
      ),
      viewport: p.part("div", (b) => b.attrs({ id: viewportId, "data-navigation-inline-viewport": scope })),
    };
  },
});
