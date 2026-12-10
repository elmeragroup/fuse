import {
  GAUGE_RING,
  GAUGE_SOLID,
  needleTurn,
  notchPath,
  notchTurn,
  sectorWedge,
} from "../../components/chart/gauge-marks";
import { bandPath, notchLayout, reached } from "../../components/chart/layout/gauge";
import type { DialPixels, DotRing, RulerTick } from "../../components/chart/layout/gauge";
import type { Sweep } from "../../components/chart/layout/polar-angle";
/**
 * What each gauge part draws on its Root's frame, in every renderer: the notches laid out for the
 * measured dial and lit as the reading passes them, the solid band to the reading, the needle's
 * turn, the ruler's ticks and the dots the reading has reached, the sector's wedge and the progress
 * ring's band. Each drawing reads its nodes from the part's own markup once, and writes attributes
 * and custom properties on them, so the markup stays the renderer's.
 */
import { litMarks } from "../../components/chart/layout/rings";
import { writeAttribute, writeStyle } from "./chart-dom";
import type { StyleNode } from "./chart-dom";

/** A part's drawing on the frame: its layout for a measured dial, its paint for an offset, or both. */
export type GaugeDrawing = {
  /** Lays the part out again for a new measurement, before it paints. */
  readonly layout?: (pixels: DialPixels) => void;
  /** Draws the reading at an offset in degrees from the sweep's start, as the loop shows it now. */
  readonly paint?: (offset: number) => void;
};

/** A mark the reading lights once it reaches it: its node and its offset along the sweep. */
export type ReachedMark = { readonly node: Element; readonly offset: number };

/**
 * Sets an attribute on every mark the reading has reached, and clears it from the rest, as the
 * ruler's ticks and the dots light.
 *
 * @param marks - The marks.
 * @param attribute - The attribute a reached mark carries.
 * @param offset - The offset the dial shows.
 */
export function lightReached(
  marks: readonly ReachedMark[],
  attribute: `data-${string}`,
  offset: number
): void {
  for (const mark of marks) writeAttribute(mark.node, attribute, reached(mark.offset, offset) ? "" : null);
}

/** A dial layer's notches and band, as its group holds them. */
type DialNodes = { readonly notches: readonly Element[]; readonly band: Element | null };

/** The notches and the band in a dial layer's group. */
function dialNodes(group: Element): DialNodes {
  return {
    notches: [...group.querySelectorAll(":scope > [data-part='notches'] > path")],
    band: group.querySelector(":scope > [data-part='solid']"),
  };
}

/** Lays the notches out for a measured dial, every gap the same whole number of device pixels. */
function layNotches(notches: readonly Element[], sweep: Sweep, pixels: DialPixels): void {
  const layout = notchLayout(sweep, notches.length, pixels);
  const path = notchPath(layout);
  notches.forEach((notch, index) => {
    writeAttribute(notch, "d", path);
    writeAttribute(notch, "transform", notchTurn(sweep, layout, index));
  });
}

/**
 * The track's drawing: every notch, and the band over the whole sweep, laid out for the dial.
 *
 * @param group - The layer's dial group.
 * @param sweep - The sweep.
 * @returns The drawing.
 */
export function trackDrawing(group: Element, sweep: Sweep): GaugeDrawing {
  const { notches, band } = dialNodes(group);
  return {
    layout: (pixels) => {
      layNotches(notches, sweep, pixels);
      if (band !== null) writeAttribute(band, "d", bandPath(sweep.width, GAUGE_SOLID, sweep, pixels));
    },
  };
}

/**
 * A reading layer's drawing, the Fill's or the Glow's: the notches the offset passes lit, and the
 * band up to it.
 *
 * @param group - The layer's dial group.
 * @param sweep - The sweep.
 * @returns The drawing.
 */
export function readingDrawing(group: Element, sweep: Sweep): GaugeDrawing {
  const { notches, band } = dialNodes(group);
  let measured: DialPixels | null = null;
  return {
    layout: (pixels) => {
      measured = pixels;
      layNotches(notches, sweep, pixels);
    },
    paint: (offset) => {
      const lit = litMarks(offset, sweep.width, notches.length);
      notches.forEach((notch, index) => {
        writeAttribute(notch, "data-lit", index < lit ? "" : null);
      });
      if (band !== null) writeAttribute(band, "d", bandPath(offset, GAUGE_SOLID, sweep, measured));
    },
  };
}

/**
 * The needle's drawing: the hand turned to the offset.
 *
 * @param hand - The needle's hand group.
 * @param sweep - The sweep.
 * @returns The drawing.
 */
export function needleDrawing(hand: Element, sweep: Sweep): GaugeDrawing {
  return {
    paint: (offset) => {
      writeAttribute(hand, "transform", needleTurn(sweep, offset));
    },
  };
}

/**
 * The ruler's drawing: every tick and label the offset has passed brightened.
 *
 * @param layer - The ruler's layer, whose ticks and labels carry `data-tick`.
 * @param marks - The ruler's ticks.
 * @returns The drawing.
 */
export function rulerDrawing(layer: Element, marks: readonly RulerTick[]): GaugeDrawing {
  const reachable = [...layer.querySelectorAll("[data-tick]")].map((node) => ({
    node,
    offset: marks[Number(node.getAttribute("data-tick"))]?.offset ?? Number.POSITIVE_INFINITY,
  }));
  return {
    paint: (offset) => {
      lightReached(reachable, "data-passed", offset);
    },
  };
}

/**
 * The dots' drawing: every dot the offset reaches lit.
 *
 * @param layer - The dots' dial group.
 * @param rings - The rings, in the order the dots are drawn.
 * @returns The drawing.
 */
export function dotsDrawing(layer: Element, rings: readonly DotRing[]): GaugeDrawing {
  const offsets = rings.flatMap((ring) => ring.offsets);
  const marks = [...layer.querySelectorAll("circle")].map((node, index) => ({
    node,
    offset: offsets[index] ?? Number.POSITIVE_INFINITY,
  }));
  return {
    paint: (offset) => {
      lightReached(marks, "data-lit", offset);
    },
  };
}

/**
 * The sector's drawing: the wedge to the offset, as custom properties the stylesheet reads.
 *
 * @param layer - The sector's layer.
 * @param sweep - The sweep.
 * @returns The drawing.
 */
export function sectorDrawing(layer: Element & StyleNode, sweep: Sweep): GaugeDrawing {
  return {
    paint: (offset) => {
      const { from, span } = sectorWedge(sweep, offset);
      writeStyle(layer, "--_sector-from", from);
      writeStyle(layer, "--_sector-span", span);
    },
  };
}

/**
 * The ring's drawing: the whole band laid out for the dial, and the value's band to the offset.
 *
 * @param group - The ring's dial group.
 * @param sweep - The sweep.
 * @returns The drawing.
 */
export function ringDrawing(group: Element, sweep: Sweep): GaugeDrawing {
  const whole = group.querySelector(":scope > [data-part='rest']");
  const value = group.querySelector(":scope > [data-part='value']");
  let measured: DialPixels | null = null;
  return {
    layout: (pixels) => {
      measured = pixels;
      if (whole !== null) writeAttribute(whole, "d", bandPath(sweep.width, GAUGE_RING, sweep, pixels));
    },
    paint: (offset) => {
      if (value !== null) writeAttribute(value, "d", bandPath(offset, GAUGE_RING, sweep, measured));
    },
  };
}
