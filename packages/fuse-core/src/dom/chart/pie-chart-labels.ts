/**
 * A pie's labels on the client. It places the labels again from their measured boxes whenever the
 * pie, the cell or a label's box changes, with no render. As the slices tween, each label follows
 * the angles its slice draws in that frame, which the pie's frame reports, from the boxes measured
 * last, so a frame reads no layout. At rest it places by the angles the frame draws at rest, with
 * each thin slice widened to a device pixel of rim, so the last frame of a tween puts every label
 * where a placement at rest puts it. A label keeps the side, inside or outside, its slice takes at
 * rest, and hides while its slice draws no arc. An outside label wraps to the room past its place
 * at rest, `--_edge-rest`, its distance from the dial's edge on its side at rest, so a tween that
 * moves it, or turns it to the other side, never resizes it. The client places by each label's
 * unwrapped width, its wrapped height and its widest part that cannot wrap, within the layer and the
 * gutters around it. When labels do not fit,
 * those of the smallest slices hide first, and a label taller than the room beside the dial hides,
 * as does one whose leader or box cannot stay within the gutters beside the layer. It decides which
 * hide at rest and marks them `data-crowded`, and a tween hides those and no others.
 *
 * The gutter beside the dial follows the labels on a dial of the cell's nominal size, which the
 * gutter does not resize, so the room holds and a second pass writes nothing. A label that hides
 * there takes no gutter. A label that hides only on the measured dial, or only once it wraps, still
 * holds its gutter, so the dial can come out smaller than its shown labels need. With one large
 * slice, ten labeled A1 to A10, the lightest labeled with a name of 54 characters, which hides, and
 * no legend, the dial measures 132 px against 140 px when the lightest is labeled A11, in a 300 px
 * frame at a 16 px root; 176 against 200 at 400 px; and at a 32 px root, 246.4 against 256 at
 * 560 px, 264 against 296 at 600 px and 281.6 against 336 at 640 px. A label keeps the tallest
 * height it wraps to, so one that wraps taller as it moves out can hide where a shorter wrap would
 * fit. In a 0° to 30° sweep at 343 px, a 100 % label beside eleven of 0 % wraps to 160 px and hides.
 */
import type { PieDrawing } from "../../components/chart/chart-polar-model";
import type { SliceAngles } from "../../components/chart/layout/pie";
import { boxPercent } from "../../components/chart/layout/polar-angle";
import type { SweepBox } from "../../components/chart/layout/polar-angle";
import type { LabelSize } from "../../components/chart/layout/polar-labels";
import {
  PIE_WRAP_PASSES,
  pieLabelBounds,
  pieLabelCrowded,
  pieLabelGutter,
  pieLabelSides,
  pieLeaderPoints,
  placePieLabels,
} from "../../components/chart/pie-chart-labels";
import type {
  PieLabelBounds,
  PieLabelPosition,
  PieLabelSide,
  PlacedLabel,
} from "../../components/chart/pie-chart-labels";
import { writeAttribute, writeStyle } from "./chart-dom";
import { partSelector } from "./chart-part-marker";
import type { PieFrame } from "./chart-pie-frame";

/** What a pie's labels place by. */
export type PieLabelsInput = {
  readonly pie: PieDrawing;
  readonly box: SweepBox;
  readonly position: PieLabelPosition;
  readonly frame: PieFrame;
};

/**
 * A length in CSS pixels from a computed style, 0 when it does not parse.
 *
 * @param value - The computed value.
 * @returns The length.
 */
function pixels(value: string | undefined): number {
  return Number.parseFloat(value ?? "") || 0;
}

/**
 * Places a pie's labels from their measured boxes, and again as the layer, a label's box or a
 * slice's drawn angles change.
 *
 * @param node - The labels' layer.
 * @param input - The drawing, its box, where the labels ask to sit and the pie's frame.
 * @returns The binding's removal.
 */
export function bindPieLabels(node: HTMLElement, input: PieLabelsInput): () => void {
  const { pie, box, position, frame } = input;
  const width = box.right - box.left;
  const view = node.ownerDocument.defaultView;
  let sizes: readonly LabelSize[] = [];
  let sides: readonly PieLabelSide[] = [];
  let scale = 0;
  let bounds: PieLabelBounds = { top: box.top, bottom: box.bottom };
  let rem = 16;
  // The labels that hide at rest, which every frame of a tween hides and no others.
  let settled: readonly boolean[] = [];
  // The angles the pie's last frame drew, so a pass while the slices tween hides what that frame
  // hid.
  let drawn: readonly (SliceAngles | null)[] = [];
  const undrawn = (index: number): boolean => drawn[index] === null;
  const labelsOf = (): HTMLElement[] => [...node.querySelectorAll<HTMLElement>(partSelector("pie-label"))];
  // Where each label sits, which its wrap reads: its place, its side and whether it shows.
  const writePlaces = (
    measured: readonly PlacedLabel[],
    hidden: (index: number) => boolean,
    rest: boolean
  ): void => {
    for (const label of labelsOf()) {
      const index = Number(label.dataset.index);
      const at = measured[index];
      writeAttribute(label, "data-empty", hidden(index) ? "" : null);
      if (at === null || at === undefined) continue;
      const [left, top] = boxPercent(box, at.x, at.y);
      writeStyle(label, "--_x", left);
      writeStyle(label, "--_y", top);
      if (rest) {
        const edge = at.placement !== "outside" ? null : at.side === "end" ? `calc(100% - ${left})` : left;
        writeStyle(label, "--_edge-rest", edge);
      }
      writeAttribute(label, "data-placement", at.placement);
      writeAttribute(label, "data-side", at.placement === "outside" ? at.side : null);
    }
  };
  // Which labels hide when their side has no room for them, and each leader, which no wrap reads.
  const writeMarks = (
    measured: readonly PlacedLabel[],
    hidden: (index: number) => boolean,
    rest: boolean
  ): void => {
    if (rest)
      for (const label of labelsOf())
        writeAttribute(
          label,
          "data-crowded",
          pieLabelCrowded(measured[Number(label.dataset.index)]) ? "" : null
        );
    for (const leader of node.querySelectorAll<SVGPolylineElement>(partSelector("pie-leader"))) {
      const index = Number(leader.dataset.index);
      const points = hidden(index) ? "" : pieLeaderPoints(measured[index]);
      writeAttribute(leader, "points", points);
      // A leader with no points hides too, so `checkVisibility` reports it hidden rather than as a
      // point at the dial's center.
      writeAttribute(leader, "visibility", points === "" ? "hidden" : null);
    }
  };
  const place = (): void => {
    scale = node.getBoundingClientRect().width / width;
    if (!(scale > 0) || view === null) return;
    const all = labelsOf();
    const labels = pie.slices.map((_, index) =>
      all.find((element) => element.dataset.index === String(index))
    );
    // Each label's unwrapped box decides whether it fits its slice and how far it reaches, so a
    // label its wrap narrows never flips inside. Its widest part that cannot wrap, such as its
    // share, is the least room it needs across. The stylesheet wraps only an outside label, and
    // breaks a word where one is wider than the room, which a label's least width counts only
    // where any character may break.
    for (const label of all) writeStyle(label, "max-width", "none");
    const widths = labels.map((label) =>
      label === undefined ? { width: 0, height: 0 } : { width: label.offsetWidth, height: label.offsetHeight }
    );
    for (const label of all) {
      writeStyle(label, "max-width", "min-content");
      writeStyle(label, "white-space", "normal");
      writeStyle(label, "overflow-wrap", "anywhere");
    }
    const unwrapped = widths.map((size, index) => ({ ...size, min: labels[index]?.offsetWidth ?? 0 }));
    for (const label of all) {
      writeStyle(label, "max-width", null);
      writeStyle(label, "white-space", null);
      writeStyle(label, "overflow-wrap", null);
    }
    const parsedRem = pixels(view.getComputedStyle(node.ownerDocument.documentElement).fontSize);
    rem = parsedRem > 0 ? parsedRem : 16;
    // The sides at rest decide whether any label sits outside, and so the gutters around the layer.
    sides = pieLabelSides(pie, unwrapped, scale, position);
    writeAttribute(node, "data-outside", sides.includes("outside") ? "" : null);
    const style = view.getComputedStyle(node);
    // The gutter beside the dial follows the labels on a dial of the cell's nominal size, which
    // the gutter does not resize, so the room holds while the slices sweep in.
    const room = pieLabelGutter(pie, box, unwrapped, sides, {
      gutter: { top: pixels(style.marginTop), bottom: pixels(style.marginBottom) },
      rem,
      pop: Math.max(0, pixels(style.getPropertyValue("--chart-slice-pop"))),
    });
    writeAttribute(node, "data-room", room ?? null);
    // The gutters just written resize the layer, so the labels place on it as it now lays out.
    scale = node.getBoundingClientRect().width / width;
    if (!(scale > 0)) return;
    bounds = pieLabelBounds(box, scale, {
      top: pixels(style.marginTop),
      bottom: pixels(style.marginBottom),
      left: pixels(style.marginLeft),
      right: pixels(style.marginRight),
    });
    // The frame widens each thin slice to a device pixel of its rim, past the seam it measures on
    // the Pie, so the placement at rest uses the angles the frame draws at rest, as the tween's
    // last frame does. The labels may lay out before the Pie measures the resized cell, so the
    // floor takes the rim the labels place on. Before the frame's first measure those are the
    // slices' own angles, and its first paint then moves each leader to the slice it draws.
    const rest = frame.floor(
      pie.slices.map(({ angles }) => angles),
      scale
    );
    // Then each outside label wraps to the room beside its place, and its wrapped height spaces it
    // from its neighbors. A label that moves out wraps narrower, so the labels place again while a
    // label grows. Each label keeps the tallest height it has wrapped to, so the labels that hide
    // only grow in number and the passes settle. Only the places that the wrap reads change pass
    // by pass; which labels hide and the leaders follow once the passes end.
    sizes = unwrapped;
    let placed = placePieLabels(pie, sizes, scale, sides, { bounds, drawn: rest, rem });
    writePlaces(placed, undrawn, true);
    for (let pass = 0; pass < PIE_WRAP_PASSES; pass += 1) {
      const wrapped = labels.map((label, index) => ({
        width: unwrapped[index]?.width ?? 0,
        height: Math.max(sizes[index]?.height ?? 0, label?.offsetHeight ?? 0),
        min: unwrapped[index]?.min ?? 0,
      }));
      if (wrapped.every(({ height }, index) => height === sizes[index]?.height)) break;
      sizes = wrapped;
      placed = placePieLabels(pie, sizes, scale, sides, { bounds, drawn: rest, rem });
      writePlaces(placed, undrawn, true);
    }
    writeMarks(placed, undrawn, true);
    settled = placed.map(pieLabelCrowded);
  };
  place();
  // Each label's own box refits them too, as a template prints longer text or a web font swaps in
  // after the first paint. A wrapped label's box changes with its place, so a second pass that
  // places them as they already sit changes no box and ends the loop.
  const observer = view === null ? null : new view.ResizeObserver(place);
  observer?.observe(node);
  for (const label of labelsOf()) observer?.observe(label);
  const leave = frame.listen((angles) => {
    if (!(scale > 0)) return;
    const now = pie.slices.map((slice) =>
      angles.has(slice.key) ? (angles.get(slice.key) ?? null) : slice.angles
    );
    drawn = now;
    const placed = placePieLabels(pie, sizes, scale, sides, { drawn: now, bounds, rem, hidden: settled });
    const undrawnNow = (index: number): boolean => now[index] === null;
    writePlaces(placed, undrawnNow, false);
    writeMarks(placed, undrawnNow, false);
  });
  return () => {
    observer?.disconnect();
    leave();
  };
}
