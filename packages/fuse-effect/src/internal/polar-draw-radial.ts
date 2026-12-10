// A radial chart's marks on the polar Root's loop, as React Fuse's `RadialChart.Bar` and the rings'
// `RadialChart.Track` bind them: each ring is a mark of its own, so it sweeps in on its own stagger
// and tweens to new data, and the radial frame paints every ring of a frame together, each with the
// device-pixel floor, its round caps inside its angle and its track behind it.
import { radialDrawingOf } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { RadialDrawing, RadialRing } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { sweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { ringFrameOf } from "@elmeragroup/fuse-core/dom/chart/chart-ring-frame";
import type { RingFrame, RingPlace } from "@elmeragroup/fuse-core/dom/chart/chart-ring-frame";

import { ownedBy } from "./chart-own";
import type { PolarHost, PolarMarks } from "./polar-draw";
import { POLAR_SERIES_KEY } from "./polar-model";

const BAR = '[data-slot="radial-chart-bar"]';
const RING = ":scope > g[data-chart-ring]";
/** The path a ring's dash draws on: the ring itself, or the mask that reveals its segments or dots. */
const VALUE =
  '[data-slot="radial-chart-ring"]:not([data-part]), [data-slot="radial-chart-ring"][data-part="mask"]';
const TRACK = '[data-slot="pie-chart-track"][data-chart-ring-track]';
const GLOW = '[data-slot="pie-chart-glow"][data-chart-ring]';

/** A ring's place on the dial, as its Bar draws it, dash or dots. */
const placeOf = (ring: RadialRing, mode: RingPlace["mode"]): RingPlace => ({
  radius: ring.band.radius,
  band: ring.band.outer - ring.band.inner,
  mode,
});

/**
 * Binds a Root's radial marks: its Bar's rings and its Track's ring tracks, through the one radial
 * frame the Root's loop holds.
 *
 * @param host - The Root's loop, figure and frame.
 * @returns The marks.
 */
export const radialMarks = (host: PolarHost): PolarMarks => {
  const { motion, figure, frame: frameElement } = host;
  let frame: RingFrame | null = null;
  let detach: () => void = () => undefined;
  let placed = new Map<Element, string>();
  const tracks = new Map<Element, { readonly release: () => void; readonly place: RingPlace }>();
  // Each Glow's halo, which the frame paints with its ring's dash, and the key it mirrors.
  const glows = new Map<Element, { readonly key: string; readonly release: () => void }>();
  let sizes: ResizeObserver | null = null;
  let measured: Element | null = null;
  let radial: RadialDrawing | null = null;
  const view = figure.ownerDocument.defaultView;

  const owned = (node: Element) => ownedBy(figure, node);

  /** Measures the dial's CSS pixels per unit, the device pixel ratio and `--chart-ring-fill`. */
  const measure = () => {
    const node = measured;
    if (frame === null || radial === null || node === null) return;
    const box = sweepBox(radial.sweep);
    const width = box.right - box.left;
    const fill = Number.parseFloat(getComputedStyle(node).getPropertyValue("--chart-ring-fill"));
    const ratio = view?.devicePixelRatio ?? 0;
    frame.update(radial.sweep, {
      scale: width > 0 ? node.getBoundingClientRect().width / width : 0,
      dpr: ratio > 0 ? ratio : 1,
      fill: Number.isFinite(fill) ? fill : 0.7,
    });
  };

  const frameFor = (drawing: RadialDrawing): RingFrame => {
    const known = frame;
    if (known !== null) return known;
    const made = ringFrameOf(motion, drawing.sweep);
    frame = made;
    detach = made.attach();
    return made;
  };

  return {
    place: (commit) => {
      const drawing = radialDrawingOf(commit.polar);
      const next = new Map<Element, string>();
      if (drawing !== null) {
        radial = drawing;
        const barNode = [...frameElement.querySelectorAll(BAR)].find(owned) ?? null;
        const trackNodes = [...frameElement.querySelectorAll(TRACK)].filter(owned);
        if (barNode !== null || trackNodes.length > 0) {
          const ringFrame = frameFor(drawing);
          // A track keeps its ring's place, by its place among the rings.
          const keep = new Set<Element>();
          trackNodes.forEach((node, index) => {
            const ring = drawing.rings[index];
            if (ring === undefined) return;
            const place = placeOf(ring, "dash");
            keep.add(node);
            const known = tracks.get(node);
            if (known !== undefined && known.place.radius === place.radius && known.place.band === place.band)
              return;
            known?.release();
            tracks.set(node, { release: ringFrame.track(node, place), place });
          });
          for (const [node, { release }] of tracks)
            if (!keep.has(node)) {
              release();
              tracks.delete(node);
            }
          const sized = barNode ?? trackNodes[0] ?? null;
          if (sized !== measured) {
            sizes?.disconnect();
            measured = sized;
            sizes = view === null || sized === null ? null : new view.ResizeObserver(measure);
            if (sized !== null) sizes?.observe(sized);
          }
          measure();
        }
        const glowNodes = [...frameElement.querySelectorAll(GLOW)].filter(owned);
        for (const node of glowNodes) {
          const key = node.getAttribute(POLAR_SERIES_KEY) ?? "";
          const known = glows.get(node);
          if (known?.key === key) continue;
          known?.release();
          glows.set(node, { key, release: frameFor(drawing).mirror(key, node) });
        }
        for (const [node, { release }] of glows)
          if (!glowNodes.includes(node)) {
            release();
            glows.delete(node);
          }
        if (barNode !== null) {
          const ringFrame = frameFor(drawing);
          const dotted = barNode.getAttribute("data-variant") === "dotted";
          const groups = [...barNode.querySelectorAll(RING)];
          drawing.rings.forEach((ring, index) => {
            const node = groups[index]?.querySelector(VALUE) ?? null;
            if (node === null) return;
            const id = host.idOf(node);
            next.set(node, id);
            const place = placeOf(ring, dotted ? "dots" : "dash");
            motion.place(
              id,
              [ring.angle],
              (values) => {
                ringFrame.record(ring.key, node, values, place);
              },
              commit.placement(node, index, [0])
            );
          });
        }
      }
      for (const [node, id] of placed) if (!next.has(node)) motion.forget(id);
      placed = next;
    },
    dispose: () => {
      for (const id of placed.values()) motion.forget(id);
      for (const { release } of tracks.values()) release();
      tracks.clear();
      for (const { release } of glows.values()) release();
      glows.clear();
      sizes?.disconnect();
      detach();
    },
  };
};
