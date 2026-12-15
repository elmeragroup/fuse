"use client";

import { use, useLayoutEffect, useMemo, useRef } from "react";
import type { ReactElement } from "react";

import { slotTickLabel } from "@elmeragroup/fuse-core/components/chart/chart-axis-ticks";
import { ROLLING_LABELS, rollingOf } from "@elmeragroup/fuse-core/components/chart/chart-slot-label-roll";
import { CHART_SPRINGS } from "@elmeragroup/fuse-core/components/chart/layout/motion";
import { afterNextPaint } from "@elmeragroup/fuse-core/dom/chart/chart-after-paint";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import {
  measureLabel,
  placeLabel,
  STACK_VALUES,
  writeParts,
} from "@elmeragroup/fuse-core/dom/chart/chart-slot-label";
import type { MeasuredLabel } from "@elmeragroup/fuse-core/dom/chart/chart-slot-label";
import { springTiming } from "@elmeragroup/fuse-core/dom/chart/chart-spring";
import { paintStep } from "@elmeragroup/fuse-core/dom/chart/chart-step-snap";

import { useAxisFormat, useAxisTicks } from "./chart-axis-format";
import { useChartRoot, usePlotLayout } from "./chart-context";
import { useChartFollower } from "./chart-followers";
import { useChartFrame } from "./chart-plot";
import { ChartCrosshairContext } from "./chart-scope-contexts";
import { sameShallow, useSteady } from "./chart-steady";
import type { ChartLayerProps, XFormat } from "./chart-types";

/**
 * Props for `Chart.SlotLabel`, a closed part.
 *
 * @public
 */
export type ChartSlotLabelProps = ChartLayerProps & {
  /**
   * The label format. Defaults to the `format` of the chart's `Chart.XAxis`, so the pill prints
   * what the ticks print, and without one the interval's tick preset or the category itself. Write
   * the part inside a `Chart.Crosshair`. The tick labels under the pill fade out, and each part of
   * the label, such as the day, rolls to its new value while a part that keeps its value, such as
   * the month, stays still. A horizontal chart renders no pill.
   */
  format?: XFormat;
};

/**
 * The active slot's label as a pill on the x axis. Write it inside a `Chart.Crosshair`. It moves
 * along the axis to the active slot and prints the slot in the axis's format, and the tick labels
 * under it fade out until it moves on. Each part of the label, such as a day or a month, rolls to
 * its new value on a stack of its values, so a part that keeps its value stays still, and the pill
 * glides and resizes on a spring. A key step moves and resizes the pill and swaps its parts at
 * once. Above 60 labels it prints one label, written at once. Root moves it by writing styles, so a
 * pointer move renders nothing in React. It is plot output that screen readers skip, and they hear
 * the slot from the focused option. The server renders none of it, and neither does a horizontal
 * chart, whose axis prints every category.
 *
 * @public
 */
export function ChartSlotLabel({ format, className, style }: ChartSlotLabelProps): ReactElement {
  const context = useChartRoot("Chart.SlotLabel");
  const layout = usePlotLayout("Chart.SlotLabel");
  const drawn = useChartFrame("Chart.SlotLabel", layout);
  const inside = use(ChartCrosshairContext);
  // Its own format wins, and the x axis's is the default.
  const axisFormat = useAxisFormat(context.axis);
  // A change of the axis's tick nodes renders the label again, so it measures the new ones.
  useAxisTicks(context.axis);
  const steadyFormat = useSteady(format, sameShallow) ?? axisFormat;
  const { locale, orientation, xValue } = context;
  const { domain, window } = context.model;
  const first = window?.first;
  const last = window?.last;
  const shows = inside && drawn !== null && orientation === "vertical";
  // The window's size picks the mode before anything formats. Only a rolling label formats its
  // window, and only once it shows, so the server and a compact label format nothing up front.
  const compact = first !== undefined && last !== undefined && last - first + 1 > ROLLING_LABELS;
  const labels = useMemo(
    () =>
      !shows || compact || first === undefined || last === undefined
        ? []
        : Array.from({ length: last - first + 1 }, (_, index) =>
            slotTickLabel({ domain, locale, xValue }, first + index, steadyFormat)
          ),
    [shows, compact, domain, first, last, locale, xValue, steadyFormat]
  );
  const rolling = useMemo(() => (compact ? null : rollingOf(labels)), [compact, labels]);
  // A compact label formats the active slot alone, and again only when the slot or what it
  // formats with changes.
  const labelInputs = useMemo(
    () => ({ domain, locale, xValue, format: steadyFormat }),
    [domain, locale, xValue, steadyFormat]
  );
  const lastLabel = useRef<{ readonly inputs: object; readonly slot: number; readonly text: string } | null>(
    null
  );
  const root = useRef<HTMLDivElement>(null);
  const measured = useRef<MeasuredLabel | null>(null);
  // The compact pill's text width in layout pixels, which its resize observer reports.
  const compactWidth = useRef(0);
  // Where the pill shows, so a compact pill that resizes places itself again; null while hidden.
  const placedAt = useRef<number | null>(null);
  // A compact pill's pending key step, whose resize lands the ticks it covers or leaves at once. It
  // holds the cancel of the step's expiry, and null when no step is pending. A key step that writes
  // new text arms it, the compact observer consumes it, and any other new text clears it. A key step
  // that keeps the pill's width gets no resize, so it expires in the task after the step's frame,
  // once that frame's resize report has run, and a later width change, such as a loaded font, fades.
  const snapStep = useRef<(() => void) | null>(null);
  const clearSnap = (): void => {
    snapStep.current?.();
    snapStep.current = null;
  };
  // A pill that leaves compact mode or unmounts drops its pending step.
  useLayoutEffect(() => (compact ? clearSnap : undefined), [compact]);
  // Measures again in the task after the next frame, once a measurement found no layout scale.
  const retry = useRef<() => void>(() => undefined);
  const deferred = useRef<() => void>(() => undefined);
  const retrying = useRef(false);
  // Repaints the label as a commit, after a font load or a deferred measurement.
  const repaint = useChartFollower("Chart.SlotLabel", (active, cause) => {
    const node = root.current;
    const known = measured.current;
    if (node !== null && known === null && active !== null && shows) retry.current();
    if (node === null || known === null || drawn === null || window === null || active === null) {
      // Nothing active, or nothing measured yet: the pill hides and every tick it covered fades back.
      placedAt.current = null;
      if (node !== null) writeAttribute(node, "data-shown", null);
      for (const { node: tick } of known?.ticks ?? []) writeAttribute(tick, "data-covered", null);
      return;
    }
    const position = active.slot - window.first;
    // A pill that shows, a key step, a commit and reduced motion place everything at once.
    writeAttribute(node, "data-snap", placedAt.current !== null && cause === "glide-step" ? null : "");
    writeAttribute(node, "data-shown", "");
    placedAt.current = position;
    if (compact) {
      // The pill's text changes here, and its resize observer reports the new width before the
      // frame paints, so this paint places it at the width it had.
      const item = node.querySelector(STACK_VALUES);
      const cached = lastLabel.current;
      const label =
        cached?.inputs === labelInputs && cached.slot === active.slot
          ? cached.text
          : slotTickLabel(labelInputs, active.slot, labelInputs.format);
      lastLabel.current = { inputs: labelInputs, slot: active.slot, text: label };
      // A pointer step or new text replaces any pending step, and a key step's text arms its own. A
      // commit or key step that keeps the text, such as the commit the stack span's resize sends,
      // keeps the pending step for the resize still to come.
      const relabels = item !== null && item.textContent !== label;
      if (relabels || cause === "glide-step") clearSnap();
      if (item !== null && relabels) {
        if (cause === "snap-step")
          snapStep.current = afterNextPaint(() => {
            snapStep.current = null;
          });
        item.textContent = label;
      }
      placeLabel(node, known, drawn.frame, position, compactWidth.current);
      return;
    }
    placeLabel(node, known, drawn.frame, position, writeParts(node, rolling, known, position));
  });
  // Reading boxes in the task after a frame renders forces no layout, so a deferred measurement
  // waits for it. It runs the measurement of the latest render when it comes, so a format or
  // model that changed meanwhile is the one it measures.
  useLayoutEffect(() => {
    deferred.current = () => {
      const node = root.current;
      if (node === null || !node.isConnected) return;
      measured.current = measureLabel(node, rolling);
      if (measured.current !== null) repaint();
    };
    retry.current = () => {
      if (retrying.current) return;
      retrying.current = true;
      afterNextPaint(() => {
        retrying.current = false;
        deferred.current();
      });
    };
  });
  useLayoutEffect(() => {
    const node = root.current;
    if (!shows || node === null) return;
    // A web font that loads later, or any style that resizes a measured value or tick, changes the
    // widths and boxes, and the active label draws again with them.
    const remeasure = (): void => {
      measured.current = measureLabel(node, rolling);
      repaint();
    };
    measured.current = measureLabel(node, rolling);
    const fonts = node.ownerDocument.fonts;
    fonts.addEventListener("loadingdone", remeasure);
    // The observer reports sizes after layout and before paint, so it reads nothing on a step. Its
    // first report only confirms the sizes just measured.
    let confirmed = false;
    const resized = new ResizeObserver(() => {
      if (confirmed) remeasure();
      confirmed = true;
    });
    for (const item of node.querySelectorAll(STACK_VALUES)) resized.observe(item);
    for (const { node: tick } of measured.current?.ticks ?? []) resized.observe(tick);
    return () => {
      resized.disconnect();
      fonts.removeEventListener("loadingdone", remeasure);
      for (const { node: tick } of measured.current?.ticks ?? []) writeAttribute(tick, "data-covered", null);
      measured.current = null;
    };
  });
  // A compact pill takes its text's width in its own typography. Its observer reads that width in
  // layout pixels after layout, never on a step, and places the pill again at the active slot.
  useLayoutEffect(() => {
    const pill = compact && shows ? root.current?.querySelector('[data-part="part"]') : null;
    if (pill === null || pill === undefined) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentBoxSize[0]?.inlineSize;
      // A report that repeats the width already applied, such as the first one from an observer a
      // later render attached again, leaves the pill in place and any pending step for the resize
      // still to come.
      if (width === undefined || width === compactWidth.current) return;
      compactWidth.current = width;
      const node = root.current;
      const known = measured.current;
      const position = placedAt.current;
      if (node === null || known === null || drawn === null || position === null) return;
      // A key step's new text resizes the pill after the step painted, and the ticks it then covers
      // or leaves land at once with it.
      const snap = snapStep.current === null ? "glide" : "snap";
      clearSnap();
      paintStep(context.root(), snap, () => {
        placeLabel(node, known, drawn.frame, position, width);
      });
    });
    observer.observe(pill);
    return () => observer.disconnect();
  });
  if (!shows) return <></>;
  const { duration, easing } = springTiming(CHART_SPRINGS.ticker);
  const stacks = rolling?.stacks ?? [[""]];
  return (
    <div
      ref={root}
      data-slot="chart-slot-label"
      data-compact={compact ? "" : undefined}
      aria-hidden="true"
      className={className}
      style={{ "--_spring-duration": `${String(duration)}ms`, "--_spring-easing": easing, ...style }}>
      <span data-part="rider">
        {compact ? null : <span data-part="pill" />}
        {stacks.map((stack, part) => (
          <span key={part} data-part="part">
            <span data-part="stack">
              {stack.map((value, place) => (
                <span key={place}>{value}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}

Object.assign(ChartSlotLabel, { displayName: "Chart.SlotLabel" });
