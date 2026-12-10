// A pie's marks on the polar Root's loop, as React Fuse's `PieChart.Pie` and `PieChart.Track` bind
// them: each slice is a mark of its own, so it sweeps in on its own stagger, tweens to new data and
// pops on its own, and the pie's frame paints every slice of a frame together through the rim floor.
// A slice that leaves collapses as a ghost onto the seam `collapseAngle` picks.
import { pieDrawingOf } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { PieDrawing } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { sweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { collapseAngle, lookOf, targetsOf } from "@elmeragroup/fuse-core/components/chart/pie-chart-marks";
import type { PieLook, SliceTarget } from "@elmeragroup/fuse-core/components/chart/pie-chart-marks";
import { pieFrameOf } from "@elmeragroup/fuse-core/dom/chart/chart-pie-frame";
import type { PieFrame } from "@elmeragroup/fuse-core/dom/chart/chart-pie-frame";
import { placeExit } from "@elmeragroup/fuse-core/dom/chart/chart-polar-exit";
import { bindPieLabels } from "@elmeragroup/fuse-core/dom/chart/pie-chart-labels";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { ownedBy } from "./chart-own";
import type { PolarHost, PolarMarks } from "./polar-draw";
import { POLAR_SERIES_KEY } from "./polar-model";

/** The private attribute that carries a Pie's corner radius, which its look reads. */
export const PIE_CORNER = "data-chart-corner";

/** The private attribute that carries where a pie's Labels ask to sit. */
export const PIE_LABELS_POSITION = "data-chart-position";

const PIE = '[data-slot="pie-chart-pie"]';
const SECTOR = ':scope > [data-slot="pie-chart-sector"]';
const TRACK = '[data-slot="pie-chart-track"]:not([data-chart-ring])';
const GLOW = '[data-slot="pie-chart-glow"][data-chart-sector]';
const LABELS = '[data-slot="pie-chart-labels"]';

/** The pie's look, as its Pie part names the corner. */
const lookIn = (pie: PieDrawing, node: Element | null): PieLook =>
  lookOf(pie, Number(node?.getAttribute(PIE_CORNER) ?? 0) || 0);

/**
 * Binds a Root's pie marks: its Pie's slices and ghosts and its Track's path, through the one pie
 * frame the Root's loop holds.
 *
 * @param host - The Root's loop, figure and frame.
 * @returns The marks.
 */
export const pieMarks = (host: PolarHost): PolarMarks => {
  const { motion, figure, frame: frameElement } = host;
  let frame: PieFrame | null = null;
  let detach: () => void = () => undefined;
  // The marks placed last, by node, which a commit that no longer draws them forgets.
  let placed = new Map<Element, string>();
  const tracks = new Map<Element, () => void>();
  // Each Glow's halo, which the frame paints with its slice, and the key it mirrors.
  const glows = new Map<Element, { readonly key: string; readonly release: () => void }>();
  // Each Labels layer, bound to the drawing and the position it places by.
  const labels = new Map<
    Element,
    { readonly pie: PieDrawing; readonly position: string; readonly release: () => void }
  >();
  let sizes: ResizeObserver | null = null;
  let measured: Element | null = null;
  let look: PieLook | null = null;
  let drawn: { readonly pie: PieDrawing; readonly targets: readonly SliceTarget[] } | null = null;
  let exits = 0;
  const view = figure.ownerDocument.defaultView;

  const owned = (node: Element) => ownedBy(figure, node);

  /** Measures the pie's CSS pixels per unit, its pop, its seam and the device pixel ratio. */
  const measure = () => {
    const node = measured;
    if (frame === null || look === null || node === null) return;
    const box = sweepBox(look.track);
    const width = box.right - box.left;
    const tokens = getComputedStyle(node);
    const ratio = view?.devicePixelRatio ?? 0;
    frame.update(look, {
      scale: width > 0 ? node.getBoundingClientRect().width / width : 0,
      pop: Number.parseFloat(tokens.getPropertyValue("--chart-slice-pop")) || 0,
      seam: Number.parseFloat(tokens.getPropertyValue("--chart-slice-seam")) || 0,
      dpr: ratio > 0 ? ratio : 1,
    });
  };

  const frameFor = (pie: PieDrawing, node: Element | null): PieFrame => {
    const known = frame;
    if (known !== null) return known;
    const made = pieFrameOf(motion, lookIn(pie, node));
    frame = made;
    detach = made.attach();
    return made;
  };

  return {
    place: (commit) => {
      const pie = pieDrawingOf(commit.polar);
      const next = new Map<Element, string>();
      if (pie !== null) {
        const pieNode = [...frameElement.querySelectorAll(PIE)].find(owned) ?? null;
        const trackNodes = [...frameElement.querySelectorAll(TRACK)].filter(owned);
        if (pieNode !== null || trackNodes.length > 0) {
          const pieFrame = frameFor(pie, pieNode);
          look = lookIn(pie, pieNode);
          for (const [node, release] of tracks)
            if (!trackNodes.includes(node)) {
              release();
              tracks.delete(node);
            }
          for (const node of trackNodes) if (!tracks.has(node)) tracks.set(node, pieFrame.track(node));
          const sized = pieNode ?? trackNodes[0] ?? null;
          if (sized !== measured) {
            sizes?.disconnect();
            measured = sized;
            sizes = view === null || sized === null ? null : new view.ResizeObserver(measure);
            if (sized !== null) sizes?.observe(sized);
          }
          measure();
        }
        const glowNodes = [...frameElement.querySelectorAll(GLOW)].filter(owned);
        const labelNodes = [...frameElement.querySelectorAll(LABELS)].filter(owned).filter(isHTMLElement);
        if (glowNodes.length > 0 || labelNodes.length > 0) {
          const pieFrame = frameFor(pie, pieNode);
          for (const node of glowNodes) {
            const key = node.getAttribute(POLAR_SERIES_KEY) ?? "";
            const known = glows.get(node);
            if (known?.key === key) continue;
            known?.release();
            glows.set(node, { key, release: pieFrame.mirror(key, node) });
          }
          for (const node of labelNodes) {
            const position = node.getAttribute(PIE_LABELS_POSITION) === "outside" ? "outside" : "inside";
            const known = labels.get(node);
            if (known?.pie === pie && known.position === position) continue;
            known?.release();
            labels.set(node, {
              pie,
              position,
              release: bindPieLabels(node, { pie, box: sweepBox(pie.track), position, frame: pieFrame }),
            });
          }
        }
        for (const [node, { release }] of glows)
          if (!glowNodes.includes(node)) {
            release();
            glows.delete(node);
          }
        const kept = new Set<Element>(labelNodes);
        for (const [node, { release }] of labels)
          if (!kept.has(node)) {
            release();
            labels.delete(node);
          }
        if (pieNode !== null) {
          const pieFrame = frameFor(pie, pieNode);
          const targets = targetsOf(pie);
          const sectors = [...pieNode.querySelectorAll(SECTOR)];
          pie.slices.forEach((slice, index) => {
            const node = sectors[index];
            const target = targets[index];
            if (node === undefined || target === undefined) return;
            const id = host.idOf(node);
            next.set(node, id);
            const [start, end] = target;
            const pad = slice.angles?.pad ?? 0;
            motion.place(
              id,
              [start, end],
              (values) => {
                pieFrame.record(slice.key, node, values, { pad, order: index, kind: "slice" });
              },
              commit.placement(node, index, [start, start])
            );
          });
          // A slice that leaves collapses into a ghost on new data.
          const before = drawn;
          drawn = { pie, targets };
          const layer = pieNode.querySelector(":scope > g:last-child");
          if (before !== null && before.pie !== pie && layer !== null && commit.update.kind === "data") {
            const kept = new Set(pie.slices.map(({ key }) => key));
            before.pie.slices.forEach((slice, order) => {
              if (kept.has(slice.key)) return;
              const from = pieFrame.last(slice.key) ?? before.targets[order];
              if (from === undefined) return;
              const seam = collapseAngle(before.pie, pie, targets, order);
              exits += 1;
              const ghost = `${host.idOf(pieNode)}-ghost-${String(exits)}`;
              placeExit(
                motion,
                layer,
                ghost,
                from,
                [seam, seam],
                (path, values) => {
                  pieFrame.record(ghost, path, values, {
                    pad: slice.angles?.pad ?? 0,
                    order: order - 0.5,
                    kind: "ghost",
                  });
                },
                { "data-slot": "pie-chart-ghost", style: `fill: ${slice.paint}` }
              );
            });
          }
        }
      }
      for (const [node, id] of placed) if (!next.has(node)) motion.forget(id);
      placed = next;
    },
    dispose: () => {
      for (const id of placed.values()) motion.forget(id);
      for (const release of tracks.values()) release();
      tracks.clear();
      for (const { release } of [...glows.values(), ...labels.values()]) release();
      glows.clear();
      labels.clear();
      sizes?.disconnect();
      detach();
    },
  };
};
