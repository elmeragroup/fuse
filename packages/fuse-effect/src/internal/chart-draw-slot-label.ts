// SlotLabel, as `DrawPlot` paints it: a follower of the active slot that places the pill, rolls each
// part's stack and fades the tick labels under it, as React Fuse's `ChartSlotLabel` paints. It
// measures the pill's widths and the tick boxes once per labels and layout, never on a step.
import { slotTickLabel } from "@elmeragroup/fuse-core/components/chart/chart-axis-ticks";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { afterNextPaint } from "@elmeragroup/fuse-core/dom/chart/chart-after-paint";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot, Follower, FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import {
  measureLabel,
  placeLabel,
  STACK_VALUES,
  writeParts,
} from "@elmeragroup/fuse-core/dom/chart/chart-slot-label";
import type { MeasuredLabel } from "@elmeragroup/fuse-core/dom/chart/chart-slot-label";
import { paintStep } from "@elmeragroup/fuse-core/dom/chart/chart-step-snap";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import type { DrawContext, MarkDrawer } from "./chart-draw-context";
import { KEY, markId, OWNER, PART, ROOT_OWNER } from "./chart-parts";
import { frameOf } from "./chart-place";
import type { SlotLabels } from "./chart-slot-labels";
import { SLOT_FORMAT, slotLabelsById } from "./chart-slot-labels";

/** What one SlotLabel keeps between paints. */
type Label = {
  readonly owner: string;
  readonly node: HTMLElement;
  labels: SlotLabels;
  /** The plot box's size it measured at, which a resize changes. */
  size: string;
  readonly follower: Follower;
  remove: () => void;
  measured: MeasuredLabel | null;
  /** The compact pill's text width in layout pixels, which its resize observer reports. */
  compactWidth: number;
  /** Where the pill shows, so a compact pill that resizes places itself again; null while hidden. */
  placedAt: number | null;
  /**
   * A compact pill's pending key step, whose resize lands the ticks it covers or leaves at once: the
   * cancel of the step's expiry, or null when no step is pending.
   */
  snapStep: (() => void) | null;
  /** The compact label of the slot it last formatted. */
  last: { readonly slot: number; readonly text: string } | null;
  retrying: boolean;
  /** Disconnects the observers of its last measurement. */
  unwatch: () => void;
};

/** A plot box's size, whose change measures a SlotLabel again; its place on the page does not. */
const sizeOf = (frame: PlotFrame | null) =>
  frame === null ? "" : `${String(frame.box.width)} ${String(frame.box.height)} ${String(frame.box.dpr)}`;

/**
 * Creates the SlotLabels' drawer.
 *
 * @param context - The frame's runtime.
 * @returns The drawer, with `sync`, which follows the SlotLabels the view draws.
 */
export const createSlotLabelDrawer = (context: DrawContext) => {
  const { figure, followers, state } = context;
  const labels = new Map<string, Label>();
  const clearSnap = (label: Label) => {
    label.snapStep?.();
    label.snapStep = null;
  };

  const paint = (label: Label, active: ActiveSlot, cause: FollowerCause) => {
    const { node, labels: known } = label;
    const { derived, plots } = state();
    const frame = frameOf(derived, plots, label.owner);
    const window = derived.model.window;
    const measured = label.measured;
    if (measured === null && active !== null) retry(label);
    if (measured === null || frame === null || window === null || active === null) {
      // Nothing active, or nothing measured yet: the pill hides and every tick it covered fades back.
      label.placedAt = null;
      writeAttribute(node, "data-shown", null);
      for (const { node: tick } of measured?.ticks ?? []) writeAttribute(tick, "data-covered", null);
      return;
    }
    const position = active.slot - window.first;
    // A pill that shows, a key step, a commit and reduced motion place everything at once.
    writeAttribute(node, "data-snap", label.placedAt !== null && cause === "glide-step" ? null : "");
    writeAttribute(node, "data-shown", "");
    label.placedAt = position;
    if (!known.compact) {
      placeLabel(node, measured, frame, position, writeParts(node, known.rolling, measured, position));
      return;
    }
    // The pill's text changes here, and its resize observer reports the new width before the frame
    // paints, so this paint places it at the width it had.
    const item = node.querySelector(STACK_VALUES);
    const text =
      label.last?.slot === active.slot
        ? label.last.text
        : slotTickLabel(
            { domain: derived.model.domain, locale: derived.text.locale, xValue: derived.text.xValue },
            active.slot,
            known.format
          );
    label.last = { slot: active.slot, text };
    // A pointer step or new text replaces any pending step, and a key step's text arms its own. A
    // commit or key step that keeps the text keeps the pending step for the resize still to come.
    const relabels = item !== null && item.textContent !== text;
    if (relabels || cause === "glide-step") clearSnap(label);
    if (item !== null && relabels) {
      if (cause === "snap-step")
        label.snapStep = afterNextPaint(() => {
          label.snapStep = null;
        });
      item.textContent = text;
    }
    placeLabel(node, measured, frame, position, label.compactWidth);
  };

  const remeasure = (label: Label) => {
    label.measured = measureLabel(label.node, label.labels.rolling);
    followers.invalidate(label.follower);
  };

  /** Measures again in the task after the next frame, once a measurement found no layout scale. */
  const retry = (label: Label) => {
    if (label.retrying) return;
    label.retrying = true;
    afterNextPaint(() => {
      label.retrying = false;
      if (!label.node.isConnected || labels.get(idOf(label)) !== label) return;
      label.measured = measureLabel(label.node, label.labels.rolling);
      if (label.measured !== null) followers.invalidate(label.follower);
    });
  };

  const idOf = (label: Label) => markId("slot-label", label.owner, label.node.getAttribute(KEY) ?? "");

  /**
   * Measures a SlotLabel and watches what resizes its widths and ticks, after dropping what its last
   * measurement watched and the ticks it covered, as React Fuse measures on each render.
   */
  const measure = (label: Label) => {
    const { node } = label;
    label.unwatch();
    for (const { node: tick } of label.measured?.ticks ?? []) writeAttribute(tick, "data-covered", null);
    label.measured = measureLabel(node, label.labels.rolling);
    // A web font that loads later, or any style that resizes a measured value or tick, changes the
    // widths and boxes, and the active label draws again with them.
    const fonts = node.ownerDocument.fonts;
    const onFonts = () => {
      remeasure(label);
    };
    fonts.addEventListener("loadingdone", onFonts);
    // The observer reports sizes after layout and before paint, so it reads nothing on a step. Its
    // first report only confirms the sizes just measured.
    let confirmed = false;
    const resized = new ResizeObserver(() => {
      if (confirmed) remeasure(label);
      confirmed = true;
    });
    for (const item of node.querySelectorAll(STACK_VALUES)) resized.observe(item);
    for (const { node: tick } of label.measured?.ticks ?? []) resized.observe(tick);
    // A compact pill takes its text's width in its own typography, which its observer reads after
    // layout, never on a step, and places the pill again at the active slot.
    const pill = label.labels.compact ? node.querySelector('[data-part="part"]') : null;
    const compact =
      pill === null
        ? null
        : new ResizeObserver(([entry]) => {
            const width = entry?.contentBoxSize[0]?.inlineSize;
            // A report that repeats the width already applied leaves the pill in place.
            if (width === undefined || width === label.compactWidth) return;
            label.compactWidth = width;
            const measured = label.measured;
            const position = label.placedAt;
            const { derived, plots } = state();
            const frame = frameOf(derived, plots, label.owner);
            if (measured === null || frame === null || position === null) return;
            // A key step's new text resizes the pill after the step painted, and the ticks it then
            // covers or leaves land at once with it.
            const snap = label.snapStep === null ? "glide" : "snap";
            clearSnap(label);
            paintStep(figure, snap, () => {
              placeLabel(node, measured, frame, position, width);
            });
          });
    if (pill !== null) compact?.observe(pill);
    label.unwatch = () => {
      resized.disconnect();
      compact?.disconnect();
      fonts.removeEventListener("loadingdone", onFonts);
    };
  };

  /** Starts following a SlotLabel. */
  const start = (owner: string, node: HTMLElement, known: SlotLabels, size: string): Label => {
    const label: Label = {
      owner,
      node,
      labels: known,
      size,
      follower: { paint: () => undefined, stale: false },
      remove: () => undefined,
      measured: null,
      compactWidth: 0,
      placedAt: null,
      snapStep: null,
      last: null,
      retrying: false,
      unwatch: () => undefined,
    };
    label.follower.paint = (next, cause) => {
      paint(label, next, cause);
    };
    measure(label);
    label.remove = followers.add(label.follower);
    return label;
  };

  const drop = (id: string, label: Label) => {
    clearSnap(label);
    label.unwatch();
    for (const { node: tick } of label.measured?.ticks ?? []) writeAttribute(tick, "data-covered", null);
    label.measured = null;
    label.remove();
    labels.delete(id);
  };

  /**
   * Follows each SlotLabel the view draws. New labels, such as a shifted window's, or a resized plot
   * measures again and paints at the active slot at once; anything else keeps the measurement.
   */
  const sync = (active: ActiveSlot, described: readonly Element[]) => {
    const { derived, plots } = state();
    const keep = new Set<string>();
    for (const element of described) {
      if (element.getAttribute(PART) !== "slot-label" || !isHTMLElement(element)) continue;
      const owner = element.getAttribute(OWNER) ?? ROOT_OWNER;
      const id = markId("slot-label", owner, element.getAttribute(KEY) ?? "");
      const known = slotLabelsById(derived, element.getAttribute(SLOT_FORMAT) ?? "");
      if (known === undefined) continue;
      keep.add(id);
      const size = sizeOf(frameOf(derived, plots, owner));
      const found = labels.get(id);
      if (found?.node === element) {
        if (found.labels === known && found.size === size) continue;
        // A compact pill's last label was formatted with the old labels' format.
        if (found.labels !== known) found.last = null;
        found.labels = known;
        found.size = size;
        measure(found);
        paint(found, active, "commit");
        continue;
      }
      if (found !== undefined) drop(id, found);
      const label = start(owner, element, known, size);
      labels.set(id, label);
      paint(label, active, "commit");
    }
    for (const [id, label] of [...labels]) {
      if (!keep.has(id)) drop(id, label);
    }
  };

  const drawer: MarkDrawer = {
    place: () => undefined,
    dispose: () => {
      for (const [id, label] of [...labels]) drop(id, label);
    },
  };
  return { ...drawer, sync };
};
