// A radar's marks on the polar Root's loop, as React Fuse's `RadarChart.Area`, `Line`, `Dots`,
// `ActiveDot` and the Grid's hand bind them. Each series layer is a mark of its own whose numbers
// are the series' radius on every spoke: the entrance grows it from the center on its series'
// stagger, new data moves each spoke's radius, and a change of spoke count crossfades the old
// drawing out over the new. The active dots and the Grid's hand turn on the Root's angle follower.
import type { MarkValues } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { RadarDrawing, RadarSeries } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { dotsPath, edgePoint } from "@elmeragroup/fuse-core/components/chart/layout/radar";
import {
  areaPaths,
  dotPaths,
  linePaths,
  radiiOf,
  spokeStatesOf,
  verticesAt,
} from "@elmeragroup/fuse-core/components/chart/radar-chart-part";
import type { SeriesPaths, SpokeStates } from "@elmeragroup/fuse-core/components/chart/radar-chart-part";
import { crossfade } from "@elmeragroup/fuse-core/dom/chart/chart-crossfade";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { STRETCH_SPAN } from "@elmeragroup/fuse-core/dom/chart/chart-polar-follow";
import { isElement, isSVGElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { ownedBy } from "./chart-own";
import type { PolarHost, PolarMarks } from "./polar-draw";
import { POLAR_SERIES_KEY } from "./polar-model";

/** A series layer's paths by its slot: the Area's, the Line's and the Dots'. */
const PATHS = new Map<string, (spokes: SpokeStates, radii: MarkValues) => SeriesPaths>([
  ["radar-chart-area", areaPaths],
  ["radar-chart-line", linePaths],
  ["radar-chart-dots", dotPaths],
]);

const LAYER = "[data-radar-series]";
const HAND = '[data-slot="radar-chart-grid"] [data-slot="radar-chart-spoke"][data-part="hand"]';

/** The series a layer draws, by the key it names, or none for a key the drawing leaves out. */
const seriesOf = (layer: Element, radar: RadarDrawing): RadarSeries | undefined => {
  const key = layer.getAttribute(POLAR_SERIES_KEY);
  return radar.series.find((series) => series.key === key);
};

/** The dot where the ray at an angle meets a series' polygon, or null where it shows none. */
const dotAt = (spokes: SpokeStates, radii: MarkValues, angle: number | null, spoke: number | null) => {
  const vertices = verticesAt(spokes, radii);
  return angle !== null && spoke !== null && vertices[spoke] != null ? edgePoint(vertices, angle) : null;
};

/** One series layer the marks track: its live group, its spokes and the radii it last drew. */
type Layer = {
  readonly id: string;
  readonly live: Element;
  readonly outgoing: Element | null;
  readonly kind: "series" | "dot";
  spokes: SpokeStates;
  radii: MarkValues;
  drawnCount: number;
  forgetStretch: () => void;
};

/**
 * Binds a Root's radar marks: every series layer the parts draw, its active dots and its Grid's hand.
 *
 * @param host - The Root's loop, figure, frame and follower.
 * @returns The marks.
 */
export const radarMarks = (host: PolarHost): PolarMarks => {
  const { motion, figure, frame, follow } = host;
  const layers = new Map<Element, Layer>();
  let active: number | null = null;
  let count = 0;

  const owned = (node: Element) => ownedBy(figure, node);

  /** Places the dot on its series' edge at the follower's angle in these radii. */
  const placeDot = (layer: Layer, radii: MarkValues) => {
    const point = dotAt(layer.spokes, radii, follow.shown(), active);
    writeAttribute(layer.live, "data-value", point === null ? null : "");
    if (point === null) return;
    for (const path of layer.live.children) writeAttribute(path, "d", dotsPath([point]));
  };

  /** Writes a frame's paths onto a series layer's group, each onto the path of its part. */
  const writeSeries = (layer: Layer, slot: string, radii: MarkValues) => {
    const paths = PATHS.get(slot)?.(layer.spokes, radii);
    if (paths === undefined) return;
    for (const path of layer.live.children) {
      const part = path.getAttribute("data-part");
      const d = part === null ? undefined : paths.get(part);
      if (d !== undefined) writeAttribute(path, "d", d);
    }
  };

  /** Shows the hand on the active spoke and turns it to the follower's angle. */
  const paintHand = () => {
    const shown = follow.shown();
    for (const hand of frame.querySelectorAll(HAND)) {
      if (!owned(hand)) continue;
      writeAttribute(hand, "data-shown", active === null || count === 0 ? null : "");
      if (shown !== null && isSVGElement(hand)) writeStyle(hand, "rotate", `${String(shown)}deg`);
    }
  };

  const unfollow = follow.subscribe(() => {
    paintHand();
    for (const layer of layers.values()) if (layer.kind === "dot") placeDot(layer, layer.radii);
  });

  /** The dot's travel per radian of turn at an angle along its series' edge, as React Fuse's ActiveDot. */
  const stretchOf = (layer: Layer, angle: number): number | null => {
    if (active === null) return null;
    const vertices = verticesAt(layer.spokes, layer.radii);
    const before = edgePoint(vertices, angle - STRETCH_SPAN);
    const after = edgePoint(vertices, angle + STRETCH_SPAN);
    if (before === null || after === null) return null;
    return Math.hypot(after.x - before.x, after.y - before.y) / ((2 * STRETCH_SPAN * Math.PI) / 180);
  };

  return {
    place: (commit) => {
      const { polar } = commit;
      const radar = polar.drawing.kind === "radar" ? polar.drawing.radar : null;
      count = radar?.count ?? 0;
      const seen = new Set<Element>();
      if (radar !== null) {
        for (const node of frame.querySelectorAll(LAYER)) {
          if (!owned(node)) continue;
          const live = node.querySelector(":scope > g");
          if (live === null) continue;
          const slot = node.getAttribute("data-slot") ?? "";
          const series = seriesOf(node, radar);
          const spokes = spokeStatesOf(radar, series);
          const radii = radiiOf(radar, series);
          seen.add(live);
          let layer = layers.get(live);
          const before = layer?.drawnCount ?? null;
          if (layer === undefined) {
            const outgoing = live.nextElementSibling;
            const made: Layer = {
              id: host.idOf(live),
              live,
              outgoing: isElement(outgoing) && outgoing.localName === "g" ? outgoing : null,
              kind: slot === "radar-chart-active-dot" ? "dot" : "series",
              spokes,
              radii,
              drawnCount: radar.count,
              forgetStretch: () => undefined,
            };
            // The follower turns no faster than the pointer's pace carries the dot along its edge.
            if (made.kind === "dot") made.forgetStretch = follow.stretch((angle) => stretchOf(made, angle));
            layers.set(live, made);
            layer = made;
          }
          const tracked = layer;
          tracked.spokes = spokes;
          tracked.drawnCount = radar.count;
          const write = (values: MarkValues) => {
            tracked.radii = values;
            if (tracked.kind === "dot") placeDot(tracked, values);
            else writeSeries(tracked, slot, values);
          };
          const placement = commit.placement(
            live,
            series?.index ?? 0,
            radii.map(() => 0)
          );
          // A change of spoke count pairs no radius with another, so the old drawing fades out over
          // the new and the marks snap.
          if (before !== null && before !== radar.count) {
            if (tracked.kind === "series" && tracked.outgoing !== null && !motion.snaps())
              crossfade(live, tracked.outgoing, () => undefined);
            motion.place(tracked.id, radii, write, { kind: "snap" });
          } else motion.place(tracked.id, radii, write, placement);
        }
      }
      for (const [live, layer] of layers)
        if (!seen.has(live)) {
          motion.forget(layer.id);
          layer.forgetStretch();
          layers.delete(live);
        }
      paintHand();
    },
    paint: (next) => {
      active = next;
      paintHand();
      for (const layer of layers.values()) if (layer.kind === "dot") placeDot(layer, layer.radii);
    },
    dispose: () => {
      unfollow();
      for (const layer of layers.values()) {
        motion.forget(layer.id);
        layer.forgetStretch();
      }
      layers.clear();
    },
  };
};
