// The surface's mount, which turns its pointer, keys and focus into the core's messages.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import { trackPointer } from "@elmeragroup/fuse-core/components/chart/layout/pointer-speed";
import type { TrackedPointer } from "@elmeragroup/fuse-core/components/chart/layout/pointer-speed";
import { pointerSlot } from "@elmeragroup/fuse-core/dom/chart/chart-pick";
import type { PanelEntry, PointerSlot } from "@elmeragroup/fuse-core/dom/chart/chart-pick";
import { entersToward } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import type { ClientPoint } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { handlesKey } from "./chart-keys";
import { ActiveSource, ChartCoreMessage, DerivedSchema } from "./chart-model";
import { PlotsSchema } from "./chart-mount-args";
import { figureOf, ownPopup } from "./chart-own";
import { describedElements, KEY, PART, ROOT_OWNER } from "./chart-parts";
import { frameOf } from "./chart-place";
import {
  createTapLift,
  escapeDismisses,
  focusOption,
  listenFocus,
  listenPopupOut,
  listenPopupPress,
  optionKey,
} from "./chart-surface-input";

const PointArgs = Schema.Struct({
  /** The chart's own id, which names its options. */
  chart: Schema.String,
  derived: DerivedSchema,
  plots: PlotsSchema,
  /** The active slot and what moved it, as the core holds them. */
  active: Schema.NullOr(Schema.Finite),
  near: Schema.NullOr(Schema.Finite),
  source: Schema.NullOr(ActiveSource),
  pinned: Schema.Boolean,
  dismissed: Schema.NullOr(Schema.Finite),
  /** Whether a LegendToggleGroup is drawn, so a press selects a series in place of pinning. */
  hasToggles: Schema.Boolean,
  /** The option a keyboard step mounted, which takes focus, or null. */
  focus: Schema.NullOr(Schema.Finite),
});

type PointState = typeof PointArgs.Type;

/** A touch or pen press on the surface, from its start: the pin, the slot and whether it hides. */
type Gesture = { readonly pinned: boolean; readonly slot: number; readonly shown: boolean };

/**
 * Turns the surface's pointer, keys and focus into the core's messages, as React Fuse's chart
 * surface does: a pointer move sends the slot and series under it only when either changes, a
 * press or a tap pins or selects, the keys step through the options, and focus entering or leaving
 * the surface shows or clears the keyboard's slot. It cancels the keys the surface handles, and
 * moves focus to the option each keyboard step mounts.
 */
export const TrackPoint = Mount.makeStream(
  "Fuse.Chart.TrackPoint",
  { args: PointArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<ChartCoreMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const surface = node;
      const send = (message: ChartCoreMessage) => {
        Queue.offerUnsafe(queue, message);
      };
      let current: PointState = args;
      let gesture: Gesture | null = null;
      let sent: PointerSlot | null = null;
      // The pointer as last tracked, whose speed picks the spring a pointer step glides on.
      let tracked: TrackedPointer | null = null;
      const tap = createTapLift();
      const chartOf = figureOf(surface);
      const figure = isHTMLElement(chartOf) ? chartOf : null;
      const panelPlot = (key: string) => (): HTMLElement | null => {
        if (figure === null) return null;
        const plot = describedElements(figure)
          .find((element) => element.getAttribute(PART) === "panel" && element.getAttribute(KEY) === key)
          ?.querySelector(':scope > [data-slot="chart-plot"]');
        return isHTMLElement(plot) ? plot : null;
      };
      const slotAt = (event: { readonly clientX: number; readonly clientY: number }): PointerSlot => {
        const { derived, plots } = current;
        const panels: PanelEntry[] = derived.panels.map(({ key, layout }) => ({
          layout,
          plot: panelPlot(key),
        }));
        return pointerSlot(
          {
            model: derived.model,
            orientation: derived.orientation,
            xScale: derived.xScale,
            panels,
            domains: derived.domains,
          },
          frameOf(derived, plots, ROOT_OWNER),
          surface.getBoundingClientRect(),
          event.clientX,
          event.clientY
        );
      };
      // The last position on the plot, which tells whether the pointer entered the popup heading for it.
      let onPlot: ClientPoint | null = null;
      // Whether the pointer entered the popup heading for it from the active slot, which holds the
      // slot while it crosses the popup, as React Fuse's popup does.
      let frozen = false;
      const pick = (event: PointerEvent) => {
        tracked = trackPointer(tracked, event.clientX, event.clientY, event.pointerType, event.timeStamp);
        if (current.pinned) return;
        const picked = slotAt(event);
        if (current.dismissed === picked.slot) return;
        if (
          current.source === "pointer" &&
          current.active === picked.slot &&
          current.near === picked.near &&
          sent?.slot === picked.slot &&
          sent.near === picked.near
        )
          return;
        sent = picked;
        send(ChartCoreMessage.PointerMoved({ ...picked, speed: tracked.speed, type: tracked.type }));
      };
      const onKeyDown = (event: KeyboardEvent) => {
        const key = optionKey(event);
        if (key === null) return;
        const holds = current.active !== null || current.pinned;
        if (escapeDismisses(event, holds, () => send(ChartCoreMessage.Dismissed({ outside: false })))) return;
        if (!handlesKey(current.derived.orientation, key)) return;
        event.preventDefault();
        send(ChartCoreMessage.PressedKey({ key }));
      };
      const onPointerMove = (event: PointerEvent) => {
        onPlot = { x: event.clientX, y: event.clientY };
        pick(event);
      };
      // The popup draws inside the figure, so its pointer events reach the figure. A nested chart's
      // popup belongs to that chart.
      const popupOf = (target: EventTarget | null) => ownPopup(figure, target);
      const onPopupOver = (event: PointerEvent) => {
        const popup = popupOf(event.target);
        if (popup === null || popupOf(event.relatedTarget) === popup) return;
        const from = onPlot;
        frozen =
          from !== null &&
          entersToward(
            slotAt({ clientX: from.x, clientY: from.y }).slot,
            current.active,
            from,
            { x: event.clientX, y: event.clientY },
            popup.getAttribute("data-side")
          );
      };
      const onPopupMove = (event: PointerEvent) => {
        if (popupOf(event.target) === null) return;
        if (frozen || current.pinned || current.source === "keyboard") return;
        pick(event);
      };
      const onPointerDown = (event: PointerEvent) => {
        tap.pointerDown();
        if (event.pointerType === "mouse") return;
        const { slot } = slotAt(event);
        gesture = {
          pinned: current.pinned,
          slot,
          shown: current.hasToggles && current.source === "pointer" && current.active === slot,
        };
        if (current.dismissed !== null) {
          send(ChartCoreMessage.ClearedDismissal());
          // The core answers after this handler, and the pick below must not find the tap's own slot
          // still dismissed.
          current = { ...current, dismissed: null };
        }
        pick(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        const started = gesture;
        gesture = null;
        if (event.pointerType === "mouse" || started === null) return;
        const slot = started.pinned ? started.slot : (sent?.slot ?? current.active);
        if (slot === null) return;
        tap.lifted();
        send(ChartCoreMessage.Pressed({ slot, shown: started.shown && slot === started.slot }));
      };
      const onPointerCancel = () => {
        // A touch that turns into a scroll ends here, with no lift and no leave. A pin stays.
        gesture = null;
        sent = null;
        send(ChartCoreMessage.PointerLeft());
      };
      const onPointerLeave = (event: PointerEvent) => {
        if (popupOf(event.relatedTarget) !== null || event.pointerType !== "mouse") return;
        sent = null;
        send(ChartCoreMessage.PointerLeft());
      };
      const onClick = (event: MouseEvent) => {
        if (tap.skips(event)) return;
        if (event.detail === 0) {
          if (current.active !== null) send(ChartCoreMessage.Pressed({ slot: current.active, shown: false }));
          return;
        }
        send(ChartCoreMessage.Pressed({ slot: slotAt(event).slot, shown: false }));
      };
      const listening = new AbortController();
      const options = { signal: listening.signal };
      return Effect.acquireRelease(
        Effect.sync(() => {
          surface.addEventListener("keydown", onKeyDown, options);
          listenFocus(
            surface,
            () => tap.focusing() || gesture !== null,
            {
              focused: (within) => send(ChartCoreMessage.Focused({ within })),
              blurred: (tapped) => send(ChartCoreMessage.Blurred({ tapped })),
            },
            listening.signal
          );
          surface.addEventListener("pointermove", onPointerMove, options);
          surface.addEventListener("mousedown", tap.mouseDown, options);
          surface.addEventListener("pointerdown", onPointerDown, options);
          surface.addEventListener("pointerup", onPointerUp, options);
          surface.addEventListener("pointercancel", onPointerCancel, options);
          surface.addEventListener("pointerleave", onPointerLeave, options);
          surface.addEventListener("click", onClick, options);
          figure?.addEventListener("pointerover", onPopupOver, options);
          figure?.addEventListener("pointermove", onPopupMove, options);
          listenPopupPress(figure, popupOf, () => current.pinned, tap, listening.signal);
          // A pointer that leaves the popup for the page gives up the point, and `frozen` stays, as
          // React Fuse's tooltip body keeps it.
          listenPopupOut(
            figure,
            surface,
            popupOf,
            (into) => {
              if (into === "surface" || current.source !== "pointer" || current.pinned) return;
              sent = null;
              send(ChartCoreMessage.PointerLeft());
            },
            listening.signal
          );
        }).pipe(
          Effect.tap(() =>
            Effect.forkScoped(
              Stream.runForEach(changes, (next) =>
                Effect.sync(() => {
                  focusOption(surface, next.chart, next.focus, current.focus);
                  current = next;
                })
              ),
              { startImmediately: true }
            )
          )
        ),
        () =>
          Effect.sync(() => {
            tap.dispose();
            listening.abort();
          })
      );
    })
);
