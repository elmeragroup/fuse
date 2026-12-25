// The polar surface's mount, which turns its pointer, keys and focus into the core's messages.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import type { PolarSlot } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { paintedOf } from "@elmeragroup/fuse-core/components/chart/chart-polar-painted";
import { trackPointer } from "@elmeragroup/fuse-core/components/chart/layout/pointer-speed";
import type { TrackedPointer } from "@elmeragroup/fuse-core/components/chart/layout/pointer-speed";
import { sweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { inTriangle, nearEdge } from "@elmeragroup/fuse-core/components/chart/layout/polar-lane";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { polarPickAt } from "@elmeragroup/fuse-core/dom/chart/chart-polar-pick";
import type { ClientPoint } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-anchor";
import { isElement, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { ActiveSource } from "./chart-model";
import { figureOf, ownPopup, ownPositioner } from "./chart-own";
import {
  createTapLift,
  escapeDismisses,
  focusOption,
  listenFocus,
  listenPopupOut,
  listenPopupPress,
  optionKey,
} from "./chart-surface-input";
import { polarMotionOf } from "./polar-draw";
import { handlesPolarKey } from "./polar-keys";
import { PolarCoreMessage, PolarSchema } from "./polar-model";

const PointArgs = Schema.Struct({
  /** The chart's own id, which names its options. */
  chart: Schema.String,
  polar: PolarSchema,
  /** The active option and what moved it, as the core holds them. */
  active: Schema.NullOr(Schema.Finite),
  near: Schema.NullOr(Schema.Finite),
  source: Schema.NullOr(ActiveSource),
  pinned: Schema.Boolean,
  dismissed: Schema.NullOr(Schema.Finite),
  /** The current option's focused series, or -1 for every series, which a keyboard click presses. */
  focusSeries: Schema.Finite,
  /** The option a keyboard step mounted, which takes focus, or null. */
  focus: Schema.NullOr(Schema.Finite),
});

type PointState = typeof PointArgs.Type;

/** How long, in milliseconds, a mouse that left the dial keeps its option before it lets go. */
const LEAVE_GRACE_MS = 120;

/** How long, in milliseconds, a pointer's near series holds after it changes. */
const NEAR_FIRM_MS = 150;

/** A touch or pen press in progress: whether a tooltip was pinned, and the option it landed on. */
type Gesture = { readonly pinned: boolean; readonly index: number | null };

/**
 * Turns the polar surface's pointer, keys and focus into the core's messages, as React Fuse's polar
 * surface does: a pointer picks the option and series under it by angle, by radius band or by the
 * nearest spoke, and sends them only when either changes; a press or a tap pins or selects; the keys
 * step through the options; and focus entering or leaving the surface shows or clears the keyboard's
 * option. A mouse that leaves the dial lets go of its option 120 ms later, unless it comes back
 * first. It cancels the keys the surface handles, and moves focus to the option each keyboard step
 * mounts.
 */
export const TrackPolarPoint = Mount.makeStream(
  "Fuse.PolarChart.TrackPoint",
  { args: PointArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<PolarCoreMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const surface = node;
      const send = (message: PolarCoreMessage) => {
        Queue.offerUnsafe(queue, message);
      };
      const doc = surface.ownerDocument;
      const polar = figureOf(surface);
      const figure = isHTMLElement(polar) ? polar : null;
      // The popup draws inside the figure, so its pointer events reach the figure. A nested chart's
      // popup belongs to that chart.
      const popupOf = (target: EventTarget | null) => ownPopup(figure, target);
      let current: PointState = args;
      let gesture: Gesture | null = null;
      let sent: PolarSlot | null = null;
      let tracked: TrackedPointer | null = null;
      const tap = createTapLift();
      // When the near series last changed, which holds it for a moment, so a fast pointer that crosses
      // three series never flickers the dims.
      let nearSince = Number.NEGATIVE_INFINITY;
      let leaving: ReturnType<typeof setTimeout> | null = null;
      const stayed = () => {
        if (leaving !== null) clearTimeout(leaving);
        leaving = null;
      };
      // Where the pointer last stood on an option, the corridor's apex, and the watch on a pointer that
      // crosses the gap toward the popup.
      let apex: ClientPoint | null = null;
      let crossing: (() => void) | null = null;

      /** Whether a client point lies on the dial, within its outer radius of its center. */
      const insideDial = (point: ClientPoint): boolean => {
        const rect = surface.getBoundingClientRect();
        const box = sweepBox(current.polar.sweep);
        const width = box.right - box.left;
        if (!(rect.width > 0) || !(width > 0)) return false;
        const scale = rect.width / width;
        return (
          Math.hypot(box.left + (point.x - rect.left) / scale, box.top + (point.y - rect.top) / scale) <= 1
        );
      };

      /**
       * Whether a pointer at a point heads for the open popup from the active option: past the rim,
       * inside the triangle from where it last stood on that option to the popup's near edge. Inside
       * the dial the pick always wins.
       */
      const heading = (to: ClientPoint): boolean => {
        const from = apex;
        if (from === null || figure === null || insideDial(to)) return false;
        const positioner = ownPositioner(figure);
        if (positioner?.querySelector(`${partSelector("tooltip")}[data-open]`) == null) return false;
        const [a, b] = nearEdge(from, positioner.getBoundingClientRect());
        return inTriangle(to, from, a, b);
      };

      /**
       * Follows a pointer that left the dial toward the popup across the gap between them, where no
       * surface event reaches it. It keeps the option until the pointer reaches the popup or the
       * surface again, or leaves the corridor, which ends the hover.
       */
      const crossGap = () => {
        crossing?.();
        const move = (event: PointerEvent) => {
          const target = isElement(event.target) ? event.target : null;
          if (popupOf(target) !== null || (target !== null && surface.contains(target))) {
            stop();
            return;
          }
          if (heading({ x: event.clientX, y: event.clientY })) return;
          stop();
          if (current.source === "pointer" && !current.pinned) {
            sent = null;
            send(PolarCoreMessage.PointerLeft());
          }
        };
        const stop = () => {
          doc.removeEventListener("pointermove", move, true);
          crossing = null;
        };
        doc.addEventListener("pointermove", move, true);
        crossing = stop;
      };

      /**
       * The option and series under a pointer, or null where nothing picks. A pointer that holds an
       * option keeps it across the pick's 2 px dead band, and keeps its series unless another lies
       * nearer by more than 0.06 of the outer radius.
       */
      const pickAt = (event: MouseEvent): PolarSlot | null => {
        const { active, near, source } = current;
        const firm = event.timeStamp - nearSince < NEAR_FIRM_MS;
        const held = source === "pointer" && active !== null ? { slot: active, near, firm } : null;
        // While a mark tweens, the pick reads the model. At rest it reads the angles the frame painted.
        const motion = figure === null ? undefined : polarMotionOf(figure);
        const painted = motion === undefined || motion.running() ? undefined : paintedOf(motion);
        const found = polarPickAt(surface, current.polar, painted, event.clientX, event.clientY, held);
        if (found !== null && found.near !== near) nearSince = event.timeStamp;
        return found;
      };

      const hover = (event: PointerEvent) => {
        crossing?.();
        stayed();
        tracked = trackPointer(tracked, event.clientX, event.clientY, event.pointerType, event.timeStamp);
        if (current.pinned) return;
        const found = pickAt(event);
        const point = { x: event.clientX, y: event.clientY };
        // A pointer heading for the open popup keeps the option it left, over the options it crosses.
        if (
          current.active !== null &&
          current.source === "pointer" &&
          found?.slot !== current.active &&
          heading(point)
        )
          return;
        if (found === null) {
          apex = null;
          if (current.source !== "pointer" && sent === null) return;
          sent = null;
          send(
            PolarCoreMessage.PointerMoved({
              slot: null,
              near: null,
              speed: tracked.speed,
              type: tracked.type,
              at: event.timeStamp,
            })
          );
          return;
        }
        // A dismissed tooltip stays closed while the pointer stays on its option.
        if (current.dismissed === found.slot) return;
        apex = point;
        if (
          current.source === "pointer" &&
          current.active === found.slot &&
          current.near === found.near &&
          sent?.slot === found.slot &&
          sent.near === found.near
        )
          return;
        sent = found;
        send(
          PolarCoreMessage.PointerMoved({
            ...found,
            speed: tracked.speed,
            type: tracked.type,
            at: event.timeStamp,
          })
        );
      };

      const onKeyDown = (event: KeyboardEvent) => {
        const key = optionKey(event);
        if (key === null) return;
        const holds = current.active !== null || current.pinned;
        if (escapeDismisses(event, holds, () => send(PolarCoreMessage.Dismissed({ outside: false })))) return;
        if (!handlesPolarKey(current.polar, key)) return;
        event.preventDefault();
        send(PolarCoreMessage.PressedKey({ key }));
      };
      const onPointerDown = (event: PointerEvent) => {
        tap.pointerDown();
        if (event.pointerType === "mouse") return;
        gesture = { pinned: current.pinned, index: pickAt(event)?.slot ?? null };
        if (current.dismissed !== null) {
          send(PolarCoreMessage.ClearedDismissal());
          // The core answers after this handler, and the pick below must not find the tap's own slot
          // still dismissed.
          current = { ...current, dismissed: null };
        }
        hover(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        const started = gesture;
        gesture = null;
        if (event.pointerType === "mouse" || started === null) return;
        const index = started.pinned ? started.index : (sent?.slot ?? current.active);
        if (index === null) return;
        tap.lifted();
        const near = started.pinned ? current.near : (sent?.near ?? current.near);
        send(PolarCoreMessage.Pressed({ slot: index, focus: near ?? -1, reason: "plot" }));
      };
      const onPointerCancel = () => {
        // A touch that turns into a pinch ends here, with no lift and no leave. A pin stays.
        gesture = null;
        sent = null;
        send(PolarCoreMessage.PointerLeft());
      };
      const onPointerLeave = (event: PointerEvent) => {
        if (popupOf(event.relatedTarget) !== null || event.pointerType !== "mouse") return;
        if (current.dismissed !== null) send(PolarCoreMessage.ClearedDismissal());
        // A mouse that leaves the dial gives up its option a moment later, unless it comes back first,
        // so a pointer that grazes the edge and returns keeps a steady readout. One that leaves toward
        // the popup keeps the option across the gap to it.
        if (current.source !== "pointer" || current.pinned) return;
        if (heading({ x: event.clientX, y: event.clientY })) {
          crossGap();
          return;
        }
        stayed();
        leaving = setTimeout(() => {
          leaving = null;
          sent = null;
          send(PolarCoreMessage.PointerLeft());
        }, LEAVE_GRACE_MS);
      };
      // A pointer that leaves the popup for the page outside the dial gives up its option, as React
      // Fuse's popup does. The surface's own pointerleave fired as the pointer entered the popup.
      const onPopupOut = (into: "surface" | "page") => {
        if (into === "surface" || current.source !== "pointer" || current.pinned) return;
        crossing?.();
        stayed();
        sent = null;
        send(PolarCoreMessage.PointerLeft());
      };
      const onClick = (event: MouseEvent) => {
        if (tap.skips(event)) return;
        if (event.detail === 0) {
          if (current.active !== null)
            send(
              PolarCoreMessage.Pressed({
                slot: current.active,
                focus: current.focusSeries,
                reason: "keyboard",
              })
            );
          return;
        }
        const found = pickAt(event);
        if (found !== null)
          send(PolarCoreMessage.Pressed({ slot: found.slot, focus: found.near ?? -1, reason: "plot" }));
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
              focused: (within) => send(PolarCoreMessage.Focused({ within })),
              blurred: (tapped) => send(PolarCoreMessage.Blurred({ tapped })),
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
          listenPopupOut(figure, surface, popupOf, onPopupOut, listening.signal);
          listenPopupPress(figure, popupOf, () => current.pinned, tap, listening.signal);
        }).pipe(
          // The reader starts at once, so a keyboard step that mounts its option in the next render
          // finds the reader waiting and moves focus in that flush.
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
            stayed();
            crossing?.();
            listening.abort();
          })
      );
    })
);
