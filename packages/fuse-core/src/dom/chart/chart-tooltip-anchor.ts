/**
 * Where a cartesian tooltip rests. On a vertical chart the popup centers on the active slot, held
 * inside the chart Root's box, and rests 8 px above the highest mark under its own width: bars,
 * stack tops, line and area strokes between readings, and dots. A step that raises it raises it over
 * the whole span it travels, and a step that would lower it by 16 px or less keeps its height. Under
 * `anchor="top"` and with Panels it keeps the plot's top lane, and on a horizontal chart it sits
 * above or below the active row. A step's glide follows the roof, so it clears every mark on the way.
 * A renderer owns when it measures and how it hands the measure to its positioner.
 */
import type { ChartMotion, MotionHost } from "../../components/chart/chart-motion";
import { WHOLE_BAND, barSpan, centerOf, optionBand } from "../../components/chart/layout/plot-frame";
import type { BarMetrics, PlotFrame } from "../../components/chart/layout/plot-frame";
import { TOOLTIP_EDGE, glidePath, roofRest } from "../../components/chart/layout/tooltip-place";
import type { PopupPlace } from "../../components/chart/layout/tooltip-place";
import { roofOver } from "../../components/chart/layout/tooltip-roof";
import { clientScale, writeStyle } from "./chart-dom";
import type { ChartRiders } from "./chart-riders";
import type { GlideRoute } from "./chart-tooltip-glide";
import { viewportSize } from "./chart-tooltip-popup";
import type { ChartRoof } from "./chart-tooltip-roof";

/** One measure of a tooltip anchor, in client pixels. */
export type AnchorMeasure = {
  /** The box the popup touches. */
  readonly box: DOMRect;
  /** How far the popup moves along its side from the box's center to stay inside the Root's box. */
  readonly shift: number;
  /** How a step's glide travels to this place. */
  readonly route: GlideRoute;
};

/** A point in client pixels. */
export type ClientPoint = { readonly x: number; readonly y: number };

const STRAIGHT: GlideRoute = { kind: "straight" };

/** Whether a scale from plot pixels to client pixels is above zero and finite. */
function onScreen(scale: number): boolean {
  return scale > 0 && Number.isFinite(scale);
}

/**
 * Where a mounted tooltip's popup rested. Every measure at one slot starts from the place the popup
 * rested before the step to that slot, and the step to the next slot starts from the place last
 * measured.
 */
export type RestMemory = {
  /** Computes the popup's resting place at a slot and keeps it as the next step's start. */
  readonly rest: (slot: number, place: (from: PopupPlace | null) => PopupPlace) => PopupPlace;
  /** Forgets every place, as the popup closes, so the next opening starts afresh. */
  readonly clear: () => void;
};

/**
 * Creates the memory of where one tooltip's popup rested.
 *
 * @returns An empty memory.
 */
export function createRestMemory(): RestMemory {
  let shown: number | null = null;
  let from: PopupPlace | null = null;
  let last: PopupPlace | null = null;
  return {
    rest: (slot, place) => {
      if (shown !== slot) {
        from = last;
        shown = slot;
      }
      last = place(from);
      return last;
    },
    clear: () => {
      shown = null;
      from = null;
      last = null;
    },
  };
}

/** What one measure of the cartesian anchor reads. */
export type CartesianAnchorInput = {
  /** The active index. */
  readonly slot: number;
  /** The active index inside the effective window. */
  readonly position: number;
  /** The frame the marks draw in, and the bar spacing. */
  readonly frame: PlotFrame;
  readonly metrics: BarMetrics;
  readonly orientation: "vertical" | "horizontal";
  /** The plot surface, or null before it mounts. */
  readonly surface: HTMLElement | null;
  /**
   * The chart Root's element when the popup rests on the marks' roof, or null when it keeps the
   * plot's top lane, as under `anchor="top"`, with Panels, or on a horizontal chart.
   */
  readonly roofed: Element | null;
  /** The tooltip's positioner, whose size the anchor reads and on which it writes `--_bridge`. */
  readonly positioner: HTMLElement | null;
  readonly memory: RestMemory;
  readonly roofs: ChartRoof;
  readonly motion: ChartMotion;
  readonly riders: ChartRiders;
};

/**
 * Measures the cartesian tooltip's anchor over the active slot, from the plot surface at position
 * time. A popup that rests above the plot gets a bridge down to the plot's top on its positioner.
 *
 * @param input - The active slot, the drawn frame and the elements the measure reads.
 * @returns The box the popup touches, its shift along its side and its glide route.
 */
export function measureCartesianAnchor(input: CartesianAnchorInput): AnchorMeasure {
  const { slot, position, frame, metrics, orientation, roofed, positioner, memory, roofs } = input;
  const surface = input.surface?.getBoundingClientRect();
  if (surface === undefined) return { box: new DOMRect(), shift: 0, route: STRAIGHT };
  const { box } = frame;
  // Plot coordinates are layout pixels, and the surface's client box carries every transform
  // above the plot, so a coordinate scales by the client box's share of the layout box.
  const scaleX = box.width === 0 ? 1 : surface.width / box.width;
  const scaleY = box.height === 0 ? 1 : surface.height / box.height;
  const client = (x: number, y: number, width: number, height: number) =>
    new DOMRect(surface.left + x * scaleX, surface.top + y * scaleY, width * scaleX, height * scaleY);
  // The anchor's span along the slot axis, resolved before the orientation: the point itself
  // under a point or a linear scale, the drawn bar row on a horizontal band chart, so the popup's edge
  // meets the bars, and the focused option's and the crosshair's columns on a vertical one.
  const along = (): readonly [number, number] => {
    if (frame.scale !== "band") {
      const center = centerOf(frame, position);
      return [center, center];
    }
    if (orientation === "vertical") return optionBand(frame, position);
    return barSpan(frame, position, metrics, WHOLE_BAND);
  };
  const [start, end] = along();
  // A horizontal anchor spans the plot's width. The popup sits beside it, so it never covers it.
  if (orientation === "horizontal") {
    return { box: client(0, start, box.width, end - start), shift: 0, route: STRAIGHT };
  }
  // Under anchor="top" and with Panels, a vertical anchor runs the plot's whole height.
  // Otherwise it runs from the popup's resting edge down to the plot's bottom, so the popup
  // touches it there.
  // A plot whose client box has no width or height, as under a transform that collapses it, maps
  // no client pixel back to a plot pixel, so it has no roof to rest on. Until it shows again, the
  // popup keeps the top lane with no bridge, and the measure skips the roof and the rest memory.
  const shown = onScreen(scaleX) && onScreen(scaleY);
  if (!shown && positioner !== null) writeStyle(positioner, "--_bridge", "0px");
  if (roofed === null || !shown) {
    return { box: client(start, 0, end - start, box.height), shift: 0, route: STRAIGHT };
  }
  const outer = roofed.getBoundingClientRect();
  const popup = positioner?.getBoundingClientRect() ?? new DOMRect();
  const width = popup.width / scaleX;
  const center = (start + end) / 2;
  const plotX = (x: number) => (x - surface.left) / scaleX;
  const within = [plotX(outer.left), plotX(outer.right)] as const;
  const viewport = viewportSize();
  const profile = roofs.read({
    root: roofed,
    surface,
    scale: { x: scaleX, y: scaleY },
    // The Root's box holds the popup, and no series mark draws outside it.
    stretch: [Math.min(0, within[0]), Math.max(box.width, within[1])],
    frame,
    motion: input.motion,
    riders: input.riders,
  });
  const roof = (spanStart: number, spanEnd: number) => roofOver(profile, spanStart, spanEnd);
  const rest = memory.rest(slot, (from) =>
    roofRest({
      center,
      width,
      within,
      viewport: [plotX(TOOLTIP_EDGE), plotX(viewport.width - TOOLTIP_EDGE)],
      roof,
      floor: box.height,
      from,
    })
  );
  const column = client(start, rest.bottom, end - start, box.height - rest.bottom);
  // The bridge under a popup that rests above the plot reaches down to the plot's top, past the
  // gap over the roof, so a pointer moving straight up never leaves both the surface and the
  // popup. Over the plot the surface already holds the slot, and keeps its clicks.
  if (positioner !== null) {
    const bridge = (Math.max(0, -rest.bottom) * scaleY) / clientScale(positioner).x;
    writeStyle(positioner, "--_bridge", `${String(bridge)}px`);
  }
  // A popup on the top side rests on the roof and glides over it, and on any other side it
  // glides straight. When no side of the column holds the popup, it overlays the plot at the
  // viewport's top gap, under the roof, so any path over the roof leaves the viewport and the
  // step jumps.
  const clientRoof = (left: number, right: number) => {
    const top = roof(plotX(left), plotX(right));
    return top === null ? null : surface.top + top * scaleY;
  };
  return {
    box: column,
    shift: (rest.left + width / 2 - center) * scaleX,
    route: {
      kind: "path",
      turns: (from, to, size, side) =>
        side === "top" ? glidePath(from, to, size, clientRoof, TOOLTIP_EDGE) : [from, to],
    },
  };
}

/**
 * Watches the marks under a roofed popup while it shows. Marks that draw something new, such as a
 * new curve, style or transform, place it again before the browser paints. A tween's frames change
 * the marks too, and its commit already read where they land, so they place the popup again only
 * once the tween ends.
 *
 * @param root - The chart Root's element.
 * @param roofs - The marks' roof, which every new measure reads afresh.
 * @param motion - Root's loop, which tells a tween's frames from a new drawing.
 * @param frames - Where the landing check's frames come from.
 * @param again - Places the popup again.
 * @returns The watch's teardown.
 */
export function watchRoof(
  root: Element,
  roofs: ChartRoof,
  motion: Pick<ChartMotion, "running">,
  frames: Pick<MotionHost, "requestFrame" | "cancelFrame">,
  again: () => void
): () => void {
  const measureAgain = () => {
    roofs.forget();
    again();
  };
  const unwatch = roofs.watch(root, measureAgain, () => motion.running());
  let frame = 0;
  if (motion.running()) {
    frame = frames.requestFrame(function landing() {
      if (motion.running()) frame = frames.requestFrame(landing);
      else measureAgain();
    });
  }
  return () => {
    unwatch();
    frames.cancelFrame(frame);
  };
}

/**
 * Whether a pointer that entered the popup at `to`, from `from` on the plot, moved straight toward
 * it from the active slot. Only that entry freezes the slot, so a scrub that crosses the popup keeps
 * following x.
 *
 * @param fromSlot - The slot under `from`, or null when none draws there.
 * @param active - The active slot.
 * @param from - The last plot position.
 * @param to - Where the pointer entered the popup.
 * @param side - The side the popup sits on.
 * @returns Whether the entry holds the active slot.
 */
export function entersToward(
  fromSlot: number | null,
  active: number | null,
  from: ClientPoint,
  to: ClientPoint,
  side: string | null
): boolean {
  // The pointer must come from the active slot and move along the axis that leads to the popup,
  // up or down to a popup above or below and across to one beside a row.
  const dx = Math.abs(to.x - from.x);
  const dy = Math.abs(to.y - from.y);
  const toward = side === "top" || side === "bottom" ? dy > dx : dx > dy;
  return fromSlot !== null && fromSlot === active && toward;
}
