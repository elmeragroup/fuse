"use client";

import { useEffect, useRef } from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent, PointerEvent, ReactElement } from "react";

import { dotCenter } from "@elmeragroup/fuse-core/components/chart/layout/scatter-frame";
import {
  focusPoint,
  pointOf,
  stepPoint,
  walkPosition,
} from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import { walkStepOf } from "@elmeragroup/fuse-core/components/chart/layout/walk-step";
import { scatterOptionName } from "@elmeragroup/fuse-core/components/chart/scatter-chart-text";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import {
  buildScatterIndexAfterPaint,
  pickScatterPoint,
} from "@elmeragroup/fuse-core/dom/chart/chart-scatter-pick";
import type { ScatterPointer } from "@elmeragroup/fuse-core/dom/chart/chart-scatter-pick";

import { listboxProps, StatusRegion, SurfaceName, useGestureEnd, useOptionHandoff } from "./chart-listbox";
import { useTapLift } from "./chart-tap-lift";
import { useScatterFrame, useScatterRoot, useWalkPlace, walkOf } from "./scatter-chart-context";
import type { ScatterRootContextValue } from "./scatter-chart-context";
import { useScatterStore } from "./scatter-chart-store";

/**
 * The point under a client point, through the shared pick in the domains the Root's glide draws
 * under now.
 *
 * @param context - The Root's model and its domain glide.
 * @param surface - The plot's surface, or null before it mounts.
 * @param event - The pointer's client point and type.
 * @returns The point id, or -1 when none lies within the hit radius.
 */
export function pickPoint(
  context: Pick<ScatterRootContextValue, "model" | "glide">,
  surface: Element | null,
  event: ScatterPointer
): number {
  return pickScatterPoint(context.model, context.glide.get(), surface, event);
}

/**
 * A touch or pen tap at a client point, wherever it lands, the plot or the popup over it. It
 * records the input, picks the point under it through `pickPoint` in the current model and drawn
 * frame, and presses it.
 *
 * @param context - The Root.
 * @param surface - The plot's surface.
 * @param event - The tap's client point and pointer type.
 */
export function tapPoint(
  context: Pick<ScatterRootContextValue, "model" | "store" | "glide">,
  surface: Element | null,
  event: { readonly clientX: number; readonly clientY: number; readonly pointerType: string }
): void {
  context.store.press(context.model, trackedPick(context, surface, event));
}

/**
 * Records the pointer's position and type, then picks the point under it through `pickPoint`, as
 * every pointer event the plot or its popup acts on does.
 *
 * @param context - The Root.
 * @param surface - The plot's surface.
 * @param event - The pointer's client point and type.
 * @returns The point id, or -1 when none lies within the hit radius.
 */
function trackedPick(
  context: Pick<ScatterRootContextValue, "model" | "store" | "glide">,
  surface: Element | null,
  event: { readonly clientX: number; readonly clientY: number; readonly pointerType: string }
): number {
  context.store.track(event.clientX, event.clientY, event.pointerType);
  return pickPoint(context, surface, event);
}

/**
 * The plot's single tab stop, the listbox of `chart-listbox.tsx`, whose one option names the walk's
 * place. The option takes Tab from the first measured draw on, so the server and a chart that has
 * not measured its plot write it with `tabIndex={-1}`. The point and the focus it names live in the
 * store, so a data update carries them in the one transition Root runs, and an option is only its
 * element. The surface is also the plot's one pointer target. A pointer picks the nearest point
 * through `pickPoint` and never moves focus or the place.
 */
export function ScatterSurface({
  labelledBy,
}: {
  readonly labelledBy: string | undefined;
}): ReactElement | null {
  const context = useScatterRoot("ScatterChart.Root");
  const { model, store, id, locale, name } = context;
  const listbox = useRef<HTMLDivElement>(null);
  const handoff = useOptionHandoff(id, listbox, () => ({}));
  /**
   * Whether a touch or pen press is under way. It holds no point id, since a data update may land
   * between the press and its lift.
   */
  const pressing = useRef(false);
  const lift = useTapLift();
  const frame = useScatterFrame(context);
  const pinned = useScatterStore(store, (snapshot) => snapshot.pinned);
  const { place, focus } = useWalkPlace(context);
  useGestureEnd(place !== null, lift, pressing, false);
  useEffect(() => (model.empty ? undefined : buildScatterIndexAfterPaint(model)), [model]);

  const current = handoff.current;
  if (place === null || current === undefined) return null;

  /** The walk in the current model, as an event finds it. */
  const walk = () => walkOf(store.get(), model);

  const move = (point: number, nextFocus: number): void => {
    handoff.step({});
    store.step(model, point, nextFocus);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (!(event.target instanceof HTMLElement) || event.target.getAttribute("role") !== "option") return;
    const now = walk();
    const at = now.place ?? place;
    const step = walkStepOf(event.key);
    const seriesStep = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step !== undefined) {
      move(stepPoint(model, at, now.focus, step), now.focus);
    } else if (seriesStep !== 0) {
      // The focus cycles "all series" first, then each series with points, in config order.
      const drawn = [
        -1,
        ...model.series.flatMap(({ xs, seriesIndex }) => (xs.length > 0 ? [seriesIndex] : [])),
      ];
      const index = drawn.indexOf(now.focus);
      const nextFocus = drawn[Math.max(0, Math.min(drawn.length - 1, index + seriesStep))] ?? -1;
      if (nextFocus !== now.focus) move(focusPoint(model, at, nextFocus), nextFocus);
    } else if (event.key === "Enter" || event.key === " ") {
      store.togglePin(model);
    } else if (event.key === "Escape") {
      const snapshot = store.get();
      if (snapshot.active === null && !snapshot.pinned) return;
      // The one dismissal, which a pointer that stays on the point does not undo.
      store.dismiss(model);
      event.stopPropagation();
    } else {
      return;
    }
    event.preventDefault();
  };

  const onFocus = (event: FocusEvent<HTMLDivElement>): void => {
    if (handoff.within(event)) {
      // The old option leaves in the commit after the new one took focus.
      handoff.prune();
      return;
    }
    // A tap focuses the option after its lift, and the point the finger picked stays active.
    if (lift.tapFocus() || pressing.current) return;
    store.enter(model);
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (handoff.within(event) || handoff.kept(event)) return;
    if (!lift.tapFocus() && !pressing.current) store.release();
    // The next entry meets a new option that carries the description again.
    handoff.reset({});
  };

  const pointAt = (event: PointerEvent<HTMLDivElement> | MouseEvent<HTMLDivElement>): number =>
    trackedPick(context, event.currentTarget, {
      clientX: event.clientX,
      clientY: event.clientY,
      pointerType: "pointerType" in event ? event.pointerType : "mouse",
    });

  const naming = { id, name, labelledBy, locale };
  const placed = pointOf(model, place);
  const center = frame === null ? null : dotCenter(frame, placed.x, placed.y, 0);
  const { position, size } = walkPosition(model, place, focus);
  const label = scatterOptionName(context, place);

  return (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- the active option holds the one tab stop
    <div
      ref={listbox}
      role="listbox"
      {...listboxProps(naming, pinned, "horizontal")}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerMove={(event) => {
        // A touch's moves pick as it scrubs, and its lift pins.
        store.hover(model, pointAt(event));
      }}
      onMouseDown={() => {
        lift.mouseDown();
      }}
      onPointerDown={(event) => {
        lift.press();
        if (event.pointerType === "mouse") return;
        pressing.current = true;
        // A new tap ends a dismissal, so a third tap on the same point opens the tooltip again.
        store.reopen();
        store.hover(model, pointAt(event));
      }}
      onPointerUp={(event) => {
        const started = pressing.current;
        pressing.current = false;
        if (event.pointerType === "mouse" || !started) return;
        lift.lift();
        // A lift picks its point in the model and frame of the lift, and pins it, and on the
        // pinned point or on empty plot it dismisses.
        tapPoint(context, event.currentTarget, event);
      }}
      onPointerCancel={() => {
        // A touch that turns into a scroll ends here, with no lift and no leave. A pin stays.
        pressing.current = false;
        store.leave();
      }}
      onPointerLeave={(event) => {
        // A pointer that moves into the tooltip keeps the point, so the popup stays hoverable.
        const intoPopup =
          event.relatedTarget instanceof Element &&
          event.relatedTarget.closest(partSelector("tooltip")) !== null;
        if (intoPopup || event.pointerType !== "mouse") return;
        store.leave();
      }}
      onClick={(event) => {
        // A touch or pen press already acted on its lift, so only a mouse click and a keyboard or
        // assistive click, which reports a detail of 0, act here.
        if (!lift.clickActs(event)) return;
        // A tap or a click pins the point under the pointer, and on the pinned point dismisses it.
        if (event.detail === 0) {
          store.press(model, walk().active ?? place);
          return;
        }
        store.press(model, pointAt(event));
      }}>
      <SurfaceName {...naming} />
      {handoff.options.map((option) => (
        // Once the plot is measured, the option covers the place's point, where a touch reader's
        // double tap lands. An outgoing option names the same point until it leaves.
        <div
          key={option.id}
          id={option.id}
          role="option"
          // A plot option is never selected. Without aria-selected, Chromium reports the focused option
          // as selected.
          aria-selected={false}
          data-slot="chart-scatter-option"
          data-focus-ring-control=""
          tabIndex={option === current && frame !== null ? 0 : -1}
          aria-label={label}
          aria-posinset={position}
          aria-setsize={size}
          aria-describedby={option.entry ? `${id}-description ${id}-instructions` : undefined}
          style={
            center === null
              ? undefined
              : { "--chart-option-x": `${String(center.x)}px`, "--chart-option-y": `${String(center.y)}px` }
          }
        />
      ))}
    </div>
  );
}

/** Root's status region, which announces what Root's store says. */
export function ScatterStatus(): ReactElement {
  const { store } = useScatterRoot("ScatterChart.Root");
  const text = useScatterStore(store, (snapshot) => snapshot.announcement.text);
  const count = useScatterStore(store, (snapshot) => snapshot.announcement.count);
  return <StatusRegion text={text} count={count} />;
}

Object.assign(ScatterSurface, { displayName: "ScatterChart.Root.Surface" });
Object.assign(ScatterStatus, { displayName: "ScatterChart.Root.Status" });
