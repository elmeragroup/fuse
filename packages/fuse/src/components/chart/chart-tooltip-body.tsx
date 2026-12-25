"use client";

/**
 * The tooltip every chart family shares: the popup over the active datum, which a pointer can move
 * into and pin, its glide between steps and its dismissals. It reads the Root through its readout,
 * and the family's Tooltip part hands it the anchor the popup rests on and the content it shows.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { flushSync } from "react-dom";

import * as Point from "@elmeragroup/fuse-core/components/chart/active-point";
import {
  TOOLTIP_POSITIONER,
  tooltipInput,
  tooltipPopupClass,
} from "@elmeragroup/fuse-core/components/chart/chart-tooltip-popup";
import { chartSurface } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { createTooltipGlider } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-glide";
import type { GlideRoute, TooltipGlider } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-glide";
import { watchOverflow } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-popup";

import { useRenderAdjustedState } from "../../hooks/use-render-adjusted-state";
import { OverlayPortal } from "../overlay/overlay-portal";
import { useActivePoint } from "./chart-active-point";
import { useChartFollower } from "./chart-followers";
import { useChartReadout } from "./chart-readout";
import type { TooltipPlacer } from "./chart-readout-port";
import { ChartHeldPointContext, ChartLiveContext } from "./chart-scope-contexts";
import type { HeldPoint } from "./chart-scope-contexts";
import { useChartStore } from "./chart-store";
import { useSurfaceInView } from "./chart-surface-in-view";
import { shareCorridor } from "./chart-tooltip-corridor";
import { chartTakesPress, useTooltipOpenedBy } from "./chart-tooltip-popup";
import type { ChartLayerProps } from "./chart-types";

/** What a family's Tooltip part passes the shared body. */
export type ChartTooltipBodyProps = ChartLayerProps & {
  /** The popup's surface. */
  readonly variant: "default" | "frosted";
  /** The family's anchor. */
  readonly placer: TooltipPlacer;
  /** The popup's content. */
  readonly children: ReactNode;
};

const STRAIGHT: GlideRoute = { kind: "straight" };

/**
 * The positioner props of a popup that keeps its lane: Base UI puts its corner at the lane's anchor
 * and never moves it to avoid a collision, since the anchor places it inside the Root's figure.
 */
function laneProps(figure: HTMLElement | null) {
  return {
    ...TOOLTIP_POSITIONER,
    align: "start",
    collisionAvoidance: { side: "none", align: "none" },
    collisionPadding: 0,
    collisionBoundary: figure ?? "clipping-ancestors",
  } as const;
}

/**
 * The popup over the active datum. A pointer or touch step to another datum glides it there over
 * `--chart-glide` on a spring that never overshoots, unless the reader prefers reduced motion, and
 * a key step, opening, scrolling, resizing, a data update, a change of side and a route with no way
 * move it at once. Touch passes through the popup to the plot, except on a popup that scrolls,
 * where a drag scrolls it and a tap dismisses it. The popup stays while the pointer is on the plot
 * or inside the popup and while the option has focus. It is hidden from screen readers, which read
 * the same values from the plot's option.
 *
 * @param props - The family's anchor, the Tooltip's props and the popup's content.
 * @returns The tooltip.
 */
export function ChartTooltipBody({
  variant,
  placer,
  className,
  style,
  children,
}: ChartTooltipBodyProps): ReactElement {
  const readout = useChartReadout("Chart.Tooltip");
  // A lane keeps its side inside the Root's figure and moves itself, so it never glides.
  const lane = placer.keeps === "lane";
  const { store, id, root: rootOf } = readout;
  const point = useActivePoint(readout, true);
  // A default item's popup shows only while the surface is in view, so a chart below the fold,
  // under display: none or scrolled out of a panel paints none at the viewport's edge. The store
  // keeps the item active, and a reveal reaches the anchor as an open. The gate ends when a reader
  // takes over: a pointer pick, keyboard focus on the plot, even with the same item still active,
  // or a pin each changes the source.
  const defaulted = useChartStore(store, (snapshot) => snapshot.source === "default" && !snapshot.pinned);
  const inView = useSurfaceInView(id, rootOf, defaulted);
  // Whether the gate, and nothing else, keeps the active item's popup shut.
  const gated = defaulted && !inView && point.index !== null;
  const active = gated ? null : point.index;
  const open = active !== null;
  // Once open, the portal stays mounted. Its node sits after the scope's last child, so mounting
  // and dropping it on each open and close flips that child's :last-child and restyles all of it,
  // the whole chart when the chart is the scope's last child.
  const [kept, setKept] = useState(false);
  if (open && !kept) setKept(true);
  // The point the popup showed last, its index and its near or focused series together, which its
  // content keeps while it fades out, and drops once it has closed.
  const [shown, setShown] = useRenderAdjustedState<HeldPoint | null>(null);
  if (active !== null && (active !== shown?.index || point.near !== shown.near))
    setShown({ index: active, near: point.near });
  const positioner = useRef<HTMLDivElement | null>(null);
  // A count that asks Base UI to place the popup again, after the marks draw something new or a
  // data update's tween lands, so the anchor measures afresh.
  const [measures, setMeasures] = useState(0);
  // The index a reader's pointer or touch step moved to last. Root carries the active index over a
  // data update as a commit, which never lands here, so that move shows at once, as a key step does.
  const stepped = useRef<number | null>(null);
  const glider = useRef<TooltipGlider | null>(null);
  useChartFollower("Chart.Tooltip", (current, cause) => {
    if (cause === "glide-step") stepped.current = current?.slot ?? null;
    // A key step lands the popup at once, the key that takes over the pointer's slot included,
    // which moves nothing the placement effect sees.
    if (cause === "snap-step") {
      stepped.current = null;
      glider.current?.stop();
    }
  });
  const { virtual, side, bridge, revision, forget, watch, freezes, sideOffset, alignOffset } =
    placer.useAnchor({
      active,
      positioner,
      measures,
    });
  const pick = readout.usePick();
  // While the popup shows, the plot reads its anchor's corridor, so a pointer heading for the popup
  // keeps the active part over what it crosses and across the gap.
  const latestFreezes = useRef(freezes);
  useLayoutEffect(() => {
    latestFreezes.current = freezes;
  });
  useEffect(() => {
    if (!open) return undefined;
    shareCorridor(store, (from, to) =>
      latestFreezes.current(from, to, positioner.current?.getAttribute("data-side") ?? null)
    );
    return () => {
      shareCorridor(store, null);
    };
  }, [open, store]);
  const watchPositioner = useCallback(
    (node: HTMLDivElement | null) => {
      positioner.current = node;
      glider.current = node === null || lane ? null : createTooltipGlider(node, rootOf());
      return () => {
        glider.current?.dispose();
        glider.current = null;
        positioner.current = null;
      };
    },
    [rootOf, lane]
  );
  // The anchor Base UI measures last, whose route a glide armed before that measure reads.
  const latestAnchor = useRef(virtual);
  // A step glides the popup to its next place. Opening, a data update and a resize of the plot
  // move it at once, and closing forgets where it rested.
  const before = useRef<{ active: number | null; revision: object }>({ active: null, revision });
  useLayoutEffect(() => {
    latestAnchor.current = virtual;
  }, [virtual]);
  useLayoutEffect(() => {
    const last = before.current;
    before.current = { active, revision };
    // The anchor reads the marks again when the popup opens and after every commit.
    if (active === null) forget("closed");
    else if (last.active === null || last.revision !== revision) forget("moved");
    // Only a reader's step glides. A data update moves the popup at once, the active index Root
    // carries over with it included.
    const steps =
      last.active !== null &&
      active !== null &&
      last.active !== active &&
      stepped.current === active &&
      last.revision === revision;
    stepped.current = null;
    if (steps) glider.current?.arm(() => latestAnchor.current?.placed().route ?? STRAIGHT);
    else glider.current?.stop();
  }, [active, revision, forget]);
  // While the popup shows, the anchor watches the marks and asks for a new place before the browser
  // paints when they draw something it should measure afresh.
  useEffect(() => {
    if (!open) return undefined;
    return watch(() => {
      glider.current?.stop();
      flushSync(() => setMeasures((count) => count + 1));
    });
  }, [open, watch]);
  // Whether the pointer entered the popup by moving straight toward it from the active datum, which
  // holds the active index while the pointer crosses the popup.
  const frozen = useRef(false);
  // The popup's input mark, which follows the reader's pointer whether or not it moves the slot.
  const input = useChartStore(store, (snapshot) => tooltipInput(snapshot.input));
  // A key opens the popup at once, with no entrance, and a pointer opens it with the overlay's fade.
  // The gate closes it with no exit, so a chart that leaves view or goes under display: none never
  // fades a popup at the viewport's edge.
  const source = useChartStore(store, (snapshot) => snapshot.source);
  const openedBy = useTooltipOpenedBy(open, source);
  const motion = openedBy === "keyboard" || gated ? "none" : "overlay";
  return (
    <TooltipPrimitive.Root
      open={open}
      onOpenChange={(next, details) => {
        if (next || chartTakesPress(details, rootOf())) return;
        store.dismiss();
        // The pointer of a press outside has left the slot, so its return opens it.
        if (details.reason === "outside-press") store.set(Point.reopen(store.get()));
      }}
      // Once the fade has run, the shut popup holds no point, so its parts read null again.
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setShown(null);
      }}>
      <OverlayPortal portal={TooltipPrimitive.Portal} keepMounted={kept}>
        <TooltipPrimitive.Positioner
          {...(lane ? laneProps(rootOf()) : TOOLTIP_POSITIONER)}
          anchor={virtual}
          side={side}
          // The family's anchor sets where the popup sits on the side Base UI tries, and how far it
          // moves along it.
          sideOffset={({ side: placed, positioner: size }) => sideOffset(placed, size)}
          alignOffset={({ side: placed }) => {
            const node = positioner.current;
            return node === null ? 0 : alignOffset(placed, node);
          }}
          ref={watchPositioner}>
          <TooltipPrimitive.Popup
            {...chartPart("tooltip")}
            data-variant={variant}
            data-input={input}
            aria-hidden="true"
            ref={watchOverflow}
            className={tooltipPopupClass(variant, motion, className)}
            style={style}
            onMouseDownCapture={() => {
              // The press moves focus off the option, and the pin it holds stays.
              if (store.get().pinned) store.lift.mouseDown();
            }}
            onClick={(event) => {
              // A popup that scrolls takes touch events, so a tap on it that did not scroll
              // dismisses the tooltip, as a tap beside the chart would.
              if (event.currentTarget.dataset.input === "touch") store.dismiss();
            }}
            onPointerEnter={(event) => {
              const from = store.pointer();
              frozen.current =
                from !== null &&
                freezes(
                  from,
                  { x: event.clientX, y: event.clientY },
                  event.currentTarget.getAttribute("data-side")
                );
            }}
            onPointerMove={(event) => {
              const snapshot = store.get();
              if (frozen.current || snapshot.pinned || snapshot.source === "keyboard") return;
              const next = pick(event.clientX, event.clientY);
              if (next !== null && next.slot !== snapshot.active)
                store.set({ active: next.slot, source: "pointer", near: next.near });
            }}
            onPointerLeave={(event) => {
              const surface = chartSurface(rootOf(), id);
              if (
                surface !== null &&
                event.relatedTarget instanceof Node &&
                surface.contains(event.relatedTarget)
              )
                return;
              if (store.get().source === "pointer" && !store.get().pinned)
                store.set({ active: null, source: null, near: null });
            }}>
            <ChartLiveContext value={true}>
              <ChartHeldPointContext value={open ? null : shown}>{children}</ChartHeldPointContext>
            </ChartLiveContext>
            {bridge ? <span data-slot="chart-tooltip-bridge" /> : null}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </OverlayPortal>
    </TooltipPrimitive.Root>
  );
}

Object.assign(ChartTooltipBody, { displayName: "Chart.TooltipBody" });
