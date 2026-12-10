// Each ReferenceLine and ReferenceArea, as `DrawPlot` places it: React Fuse's `useReferenceMark`
// on the shared loop, and each layout's label registry, which stacks the value labels clear of each
// other from the guides their writers draw.
import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { ValueAxis } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { commitOf, placementOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { barForm } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { isChartDevelopment } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { snapY } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { createChartLabels } from "@elmeragroup/fuse-core/dom/chart/chart-labels";
import type { ChartLabels } from "@elmeragroup/fuse-core/dom/chart/chart-labels";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { drawReference, labelSize } from "@elmeragroup/fuse-core/dom/chart/chart-reference-draw";
import type { ReferenceLook } from "@elmeragroup/fuse-core/dom/chart/chart-reference-draw";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import type { DrawContext, MarkDrawer } from "./chart-draw-context";
import { seriesElement } from "./chart-draw-context";
import type { ReferencePart } from "./chart-parts";
import { markId } from "./chart-parts";
import { frameOf, plotOf, valueDomainOf } from "./chart-place";
import { decodeSubject, referenceNumbers, referenceTarget } from "./chart-reference-place";
import type { ReferenceTarget } from "./chart-reference-place";

/** What one reference keeps between placements: its label's registrations. */
type ReferenceMemory = {
  /** The label node registered in the stack, and how to take it out. */
  stacked: { readonly node: HTMLElement; readonly drop: () => void } | null;
  /** How to take the label out of the row of slot labels, while it has a place there. */
  row: (() => void) | null;
};

/** One reference this placement draws. */
type Drawn = {
  readonly id: string;
  readonly part: ReferencePart;
  readonly frame: PlotFrame;
  readonly target: ReferenceTarget;
  readonly look: ReferenceLook;
};

const partName = (kind: "line" | "area") => (kind === "line" ? "Chart.ReferenceLine" : "Chart.ReferenceArea");

/**
 * Creates the references' drawer.
 *
 * @param context - The frame's runtime.
 * @returns The drawer.
 */
export const createReferenceDrawer = (context: DrawContext): MarkDrawer => {
  const { figure, motion, state, ownerToken, memory, writer } = context;
  const references = new Map<string, ReferenceMemory>();
  const registries = new Map<string, ChartLabels>();
  const warned = new Set<string>();
  const labelsOf = (owner: string): ChartLabels => {
    const found = registries.get(owner);
    if (found !== undefined) return found;
    const made = createChartLabels();
    registries.set(owner, made);
    return made;
  };
  const release = (own: ReferenceMemory) => {
    own.stacked?.drop();
    own.stacked = null;
    own.row?.();
    own.row = null;
  };

  /** Warns once per chart in development when a value reference sits outside its domain. */
  const warnOutside = (
    kind: "line" | "area",
    values: readonly number[],
    domain: readonly [number, number]
  ) => {
    if (!isChartDevelopment() || values.length === 0) return;
    if (values.every((value) => value >= domain[0] && value <= domain[1])) return;
    const part = partName(kind);
    const subject = `${part} ${values.join(" ")}`;
    if (warned.has(subject)) return;
    warned.add(subject);
    console.warn(
      `${part} sits outside the value domain, so it renders clipped. Pass its value to yInclude on Chart.Root or the Panel, because Root never reads its children.`
    );
  };

  /**
   * Registers each reference's label with its layout's registry, reading every label's size before
   * any reference writes, as React Fuse reads it in the plot's probe phase.
   */
  const register = (id: string, part: ReferencePart, element: Element, target: ReferenceTarget) => {
    const own = references.get(id) ?? { stacked: null, row: null };
    references.set(id, own);
    const labels = labelsOf(part.owner);
    const placed = part.labelled && state().derived.orientation === "vertical";
    const stacks = placed && target.axis === "value";
    const row = placed && target.axis === "slot";
    const label = element.querySelector(partSelector("reference-label"));
    const node = stacks && isHTMLElement(label) ? label : null;
    if (own.stacked !== null && own.stacked.node !== node) {
      own.stacked.drop();
      own.stacked = null;
    }
    if (node !== null) {
      const size = labelSize(node);
      if (own.stacked === null) own.stacked = { node, drop: labels.add(id, node, target.kind, size) };
      else labels.resize(id, size);
    }
    if (row && own.row === null) own.row = labels.addSlot(id);
    if (!row && own.row !== null) {
      own.row();
      own.row = null;
    }
    return {
      move: (span: readonly [number, number] | null) => {
        if (own.stacked !== null) labels.move(id, span);
      },
      show: (shown: boolean) => {
        if (row) labels.showSlot(id, shown);
      },
    };
  };

  /**
   * Places each reference with the marks, as React Fuse's `useReferenceMark` does: its two numbers
   * tween through the loop on the bars' clock, and an update that crossfades the window's slots
   * snaps it with the paths.
   */
  const place = (update: ChartUpdate, placed: Set<string>) => {
    const { derived, parts, plots } = state();
    const drawn: Drawn[] = [];
    for (const part of parts.references) {
      const subject = decodeSubject(part.subject);
      const frame = frameOf(derived, plots, part.owner);
      const element = seriesElement(figure, "reference", part.owner, part.id);
      if (subject === null || frame === null || element === null) continue;
      const id = markId("reference", part.owner, part.id);
      placed.add(id);
      const target = referenceTarget(derived, part.owner, partName(subject.kind), subject);
      warnOutside(subject.kind, target.values, valueDomainOf(derived, part.owner).domain);
      const label = register(id, part, element, target);
      drawn.push({ id, part, frame, target, look: { kind: target.kind, frame, axis: target.axis, label } });
    }
    // The plot can change with any commit, so each registry takes its bounds before a writer moves
    // a guide.
    for (const [owner, labels] of registries) {
      const frame = frameOf(derived, plots, owner);
      if (frame === null) continue;
      const { box } = frame;
      labels.measure({ end: snapY(box, box.height), pixel: 1 / box.dpr });
    }
    // An update that crossfades the window's slots crossfades every path and the path form's
    // columns, so a guide snaps with them. Element-form bars move to their new slots, and a guide
    // glides with them.
    const glides =
      barForm(derived.model, derived.orientation) === "bars" &&
      Object.keys(derived.config).some((key) => parts.bars.some((bar) => bar.key === key));
    for (const { id, part, frame, target, look } of drawn) {
      const mark = memory(id);
      // The view drew the rest of this placement and its own style, so the next write must not be
      // skipped.
      mark.node = null;
      const next = {
        update,
        plot: plotOf(plots, part.owner),
        frame,
        space: `${frame.orientation} ${target.axis}`,
      };
      const asked = commitOf(mark.drawn, next);
      mark.drawn = next;
      const crossfades = asked.kind === "move" && update.window.mode === "crossfade" && !glides;
      // The numbers run along the axis's own direction, x or y; a line's second is its width.
      const direction: ValueAxis =
        (frame.orientation === "vertical") === (target.axis === "slot") ? "x" : "y";
      const axes: readonly ValueAxis[] = [direction, target.kind === "line" ? "size" : direction];
      const write = writer(
        id,
        () => {
          const found = seriesElement(figure, "reference", part.owner, part.id);
          return isHTMLElement(found) ? found : null;
        },
        drawReference,
        () => look
      );
      motion.place(
        id,
        referenceNumbers(frame, target),
        write,
        crossfades ? { kind: "snap" } : placementOf(asked),
        {
          axes,
          owner: ownerToken(part.owner),
        }
      );
    }
  };

  return {
    place,
    forget: (id) => {
      const own = references.get(id);
      if (own === undefined) return;
      release(own);
      references.delete(id);
    },
    dispose: () => {
      for (const own of references.values()) release(own);
      references.clear();
    },
  };
};
