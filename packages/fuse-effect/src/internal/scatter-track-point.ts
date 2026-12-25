// The scatter surface's mount, which turns the pointer over the plot and its popup, the keys and
// focus into the core's messages, as React Fuse's scatter surface and tooltip popup handle them.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import type { ScatterModel } from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import {
  buildScatterIndexAfterPaint,
  pickScatterPoint,
} from "@elmeragroup/fuse-core/dom/chart/chart-scatter-pick";
import type { ScatterPointer } from "@elmeragroup/fuse-core/dom/chart/chart-scatter-pick";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { figureOf, ownPopup } from "./chart-own";
import {
  createTapLift,
  escapeDismisses,
  focusOption,
  listenFocus,
  listenPopupOut,
  listenPopupPress,
  optionKey,
} from "./chart-surface-input";
import { scatterDomainsOf } from "./scatter-draw";
import { handlesScatterKey } from "./scatter-keys";
import { ScatterCoreMessage, ScatterModelSchema, ScatterSource } from "./scatter-model";

/** How far a touch may move between down and up and still be a tap, in CSS pixels. */
const TAP_SLOP = 10;

/** The point under a client point, in the domains the chart's marks draw under now. */
const pickAt = (model: ScatterModel, surface: Element | null, event: ScatterPointer): number =>
  pickScatterPoint(
    model,
    scatterDomainsOf(surface === null ? null : figureOf(surface), model),
    surface,
    event
  );

const PointArgs = Schema.Struct({
  /** The chart's own id, which names its options. */
  chart: Schema.String,
  scatter: ScatterModelSchema,
  active: Schema.NullOr(Schema.Finite),
  source: Schema.NullOr(ScatterSource),
  pinned: Schema.Boolean,
  /** The option a keyboard step mounted, which takes focus, or null. */
  focus: Schema.NullOr(Schema.Finite),
});

type PointState = typeof PointArgs.Type;

/**
 * Turns the scatter surface's pointer, keys and focus into the core's messages. A pointer picks the
 * nearest point within its hit radius and never moves focus or the place, a click or a tap pins the
 * point under it, the keys walk the points, and focus entering or leaving shows or clears the
 * keyboard's point. It cancels the keys the surface handles, and moves focus to the option each
 * keyboard step mounts.
 */
export const TrackScatterPoint = Mount.makeStream(
  "Fuse.ScatterChart.TrackPoint",
  { args: PointArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<ScatterCoreMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const surface = node;
      const send = (message: ScatterCoreMessage) => {
        Queue.offerUnsafe(queue, message);
      };
      let current: PointState = args;
      const tap = createTapLift();
      // Whether a touch or pen press is under way. It holds no point id, since a data update may
      // land between the press and its lift.
      let pressing = false;
      // The last pick a move sent, so a pointer that stays over one point sends nothing more.
      let sent: { readonly point: number; readonly type: string; readonly model: ScatterModel } | null = null;
      let unbuild = buildScatterIndexAfterPaint(args.scatter);
      const chartOf = figureOf(surface);
      const figure = isHTMLElement(chartOf) ? chartOf : null;
      // The last position on the plot, which tells whether the pointer entered the popup from the point.
      let onPlot: ScatterPointer | null = null;
      // Whether the pointer entered the popup heading for it from the active point, which holds the
      // point while it crosses the popup, as React Fuse's popup does.
      let frozen = false;
      // Where a touch the popup took went down, so its lift tells a tap from a scroll.
      let popupPress: { readonly x: number; readonly y: number } | null = null;

      // The popup draws inside the figure, so its pointer events reach the figure. A nested chart's
      // popup belongs to that chart.
      const popupOf = (target: EventTarget | null) => ownPopup(figure, target);
      const pick = (event: ScatterPointer) => pickAt(current.scatter, surface, event);
      const hover = (event: PointerEvent) => {
        onPlot = { clientX: event.clientX, clientY: event.clientY, pointerType: event.pointerType };
        const point = pick(event);
        const { scatter } = current;
        if (sent?.point === point && sent.type === event.pointerType && sent.model === scatter) return;
        sent = { point, type: event.pointerType, model: scatter };
        send(ScatterCoreMessage.PointerMoved({ point, type: event.pointerType, model: scatter }));
      };

      const onKeyDown = (event: KeyboardEvent) => {
        const key = optionKey(event);
        if (key === null) return;
        // The one dismissal, which a pointer that stays on the point does not undo.
        const holds = current.active !== null || current.pinned;
        if (escapeDismisses(event, holds, () => send(ScatterCoreMessage.Dismissed({ outside: false }))))
          return;
        if (!handlesScatterKey(key)) return;
        event.preventDefault();
        send(ScatterCoreMessage.PressedKey({ key }));
      };
      const onPointerDown = (event: PointerEvent) => {
        tap.pointerDown();
        if (event.pointerType === "mouse") return;
        pressing = true;
        // A new tap ends a dismissal, so a third tap on the same point opens the tooltip again.
        send(ScatterCoreMessage.Touched({ type: event.pointerType }));
        sent = null;
        hover(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        const started = pressing;
        pressing = false;
        if (event.pointerType === "mouse" || !started) return;
        tap.lifted();
        // A lift picks its point in the model and frame of the lift, and pins it, and on the pinned
        // point or on empty plot it dismisses.
        send(ScatterCoreMessage.Pressed({ point: pick(event), model: current.scatter }));
      };
      const onPointerCancel = () => {
        // A touch that turns into a scroll ends here, with no lift and no leave. A pin stays.
        pressing = false;
        sent = null;
        send(ScatterCoreMessage.PointerLeft());
      };
      const onPointerLeave = (event: PointerEvent) => {
        // A pointer that moves into the tooltip keeps the point, so the popup stays hoverable.
        if (popupOf(event.relatedTarget) !== null || event.pointerType !== "mouse") return;
        sent = null;
        send(ScatterCoreMessage.PointerLeft());
      };
      const onClick = (event: MouseEvent) => {
        // A touch or pen press already acted on its lift, so only a mouse click and a keyboard or
        // assistive click, which reports a detail of 0, act here.
        if (tap.skips(event)) return;
        if (event.detail === 0) {
          send(ScatterCoreMessage.PressedOption());
          return;
        }
        send(
          ScatterCoreMessage.Pressed({
            point: pick({ clientX: event.clientX, clientY: event.clientY, pointerType: "mouse" }),
            model: current.scatter,
          })
        );
      };
      const onPopupOver = (event: PointerEvent) => {
        const popup = popupOf(event.target);
        if (popup === null || popupOf(event.relatedTarget) === popup) return;
        const from = onPlot;
        // The pointer must come from the active point and move along the axis that leads to the
        // popup, up or down to a popup above or below it.
        frozen =
          from !== null &&
          current.active !== null &&
          pick(from) === current.active &&
          Math.abs(event.clientY - from.clientY) > Math.abs(event.clientX - from.clientX);
      };
      const onPopupMove = (event: PointerEvent) => {
        if (popupOf(event.target) === null) return;
        // The popup lies over the plot, so a pointer that scrubs across it picks the points under it.
        if (frozen || current.source === "keyboard") return;
        hover(event);
      };
      // A pointer that leaves the popup ends its freeze, as React Fuse's scatter popup resets it,
      // and gives up the point unless it went back to the plot.
      const onPopupOut = (into: "surface" | "page") => {
        frozen = false;
        if (into === "surface") return;
        sent = null;
        send(ScatterCoreMessage.PointerLeft());
      };
      const onPopupDown = (event: PointerEvent) => {
        if (event.pointerType === "mouse" || popupOf(event.target) === null) return;
        // A touch that lands on the popup while it still takes the pointer switches the input, so
        // the next tap passes through.
        send(ScatterCoreMessage.Tracked({ type: event.pointerType }));
        popupPress = { x: event.clientX, y: event.clientY };
      };
      const onPopupUp = (event: PointerEvent) => {
        const start = popupPress;
        popupPress = null;
        const popup = popupOf(event.target);
        if (event.pointerType === "mouse" || start === null || popup === null) return;
        // A drag scrolled the popup and is no tap.
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return;
        // A popup that scrolls keeps touch, so a tap on it takes the one dismissal a tap beside the
        // chart would. Otherwise the tap acts on the plot under it, as one there does.
        if (popup.hasAttribute("data-scrolls")) send(ScatterCoreMessage.Dismissed({ outside: false }));
        else send(ScatterCoreMessage.Pressed({ point: pick(event), model: current.scatter }));
      };
      const listening = new AbortController();
      const options = { signal: listening.signal };
      return Effect.acquireRelease(
        Effect.sync(() => {
          surface.addEventListener("keydown", onKeyDown, options);
          // A tap focuses the option after its lift, and the point the finger picked stays active.
          listenFocus(
            surface,
            () => tap.focusing() || pressing,
            {
              focused: (within) => send(ScatterCoreMessage.Focused({ within })),
              blurred: (tapped) => send(ScatterCoreMessage.Blurred({ tapped })),
            },
            listening.signal
          );
          surface.addEventListener("pointermove", hover, options);
          surface.addEventListener("mousedown", tap.mouseDown, options);
          surface.addEventListener("pointerdown", onPointerDown, options);
          surface.addEventListener("pointerup", onPointerUp, options);
          surface.addEventListener("pointercancel", onPointerCancel, options);
          surface.addEventListener("pointerleave", onPointerLeave, options);
          surface.addEventListener("click", onClick, options);
          figure?.addEventListener("pointerover", onPopupOver, options);
          figure?.addEventListener("pointermove", onPopupMove, options);
          listenPopupOut(figure, surface, popupOf, onPopupOut, listening.signal);
          listenPopupPress(figure, popupOf, () => current.pinned, tap, listening.signal);
          figure?.addEventListener("pointerdown", onPopupDown, options);
          figure?.addEventListener("pointerup", onPopupUp, options);
        }).pipe(
          // The reader starts at once, so a keyboard step that mounts its option in the next render
          // finds the reader waiting and moves focus in that flush.
          Effect.tap(() =>
            Effect.forkScoped(
              Stream.runForEach(changes, (next) =>
                Effect.sync(() => {
                  focusOption(surface, next.chart, next.focus, current.focus);
                  // A step from elsewhere, such as a key, makes the pointer's next pick count again.
                  if (next.source !== "pointer" || next.active !== sent?.point) sent = null;
                  if (next.scatter !== current.scatter) {
                    unbuild();
                    unbuild = buildScatterIndexAfterPaint(next.scatter);
                  }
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
            unbuild();
            listening.abort();
          })
      );
    })
);
