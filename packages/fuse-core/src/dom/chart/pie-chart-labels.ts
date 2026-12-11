/**
 * A pie's labels on the client. It places the labels again from their measured boxes whenever the
 * pie, the cell or a label's box changes, with no render. As the slices tween, each label follows
 * the angles its slice draws in that frame, which the pie's frame reports, from the boxes measured
 * last, so a frame reads no layout. A label keeps the side, inside or outside, its slice takes at
 * rest, and hides while its slice draws no arc.
 */
import type { PieDrawing } from "../../components/chart/chart-polar-model";
import { boxPercent } from "../../components/chart/layout/polar-angle";
import type { SweepBox } from "../../components/chart/layout/polar-angle";
import type { LabelSize } from "../../components/chart/layout/polar-labels";
import { placePieLabels } from "../../components/chart/pie-chart-labels";
import type { PieLabelPosition, PlacedLabel } from "../../components/chart/pie-chart-labels";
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
  let sizes: readonly LabelSize[] = [];
  let scale = 0;
  const write = (
    measured: readonly PlacedLabel[],
    hidden: (index: number) => boolean,
    rest: boolean
  ): void => {
    for (const label of node.querySelectorAll<HTMLElement>(partSelector("pie-label"))) {
      const index = Number(label.dataset.index);
      writeAttribute(label, "data-empty", hidden(index) ? "" : null);
      const at = measured[index];
      if (at === null || at === undefined) continue;
      const [left, top] = boxPercent(box, at.x, at.y);
      writeStyle(label, "--_x", left);
      writeStyle(label, "--_y", top);
      writeAttribute(label, "data-placement", at.placement);
      writeAttribute(label, "data-side", at.placement === "outside" ? at.side : null);
    }
    for (const leader of node.querySelectorAll<SVGPolylineElement>(partSelector("pie-leader"))) {
      const index = Number(leader.dataset.index);
      const at = measured[index];
      leader.setAttribute("points", at?.placement === "outside" && !hidden(index) ? at.leader : "");
    }
    // The room past the rim follows the labels at rest, so it holds while the slices sweep in or
    // wait for the entrance, and the dial never shifts as its first labels show.
    if (rest)
      writeAttribute(node, "data-outside", measured.some((at) => at?.placement === "outside") ? "" : null);
  };
  const place = (): void => {
    scale = node.getBoundingClientRect().width / width;
    if (!(scale > 0)) return;
    const labels = [...node.querySelectorAll<HTMLElement>(partSelector("pie-label"))];
    sizes = pie.slices.map((_, index) => {
      const label = labels.find((element) => element.dataset.index === String(index));
      return label === undefined
        ? { width: 0, height: 0 }
        : { width: label.offsetWidth, height: label.offsetHeight };
    });
    write(placePieLabels(pie, sizes, scale, position), () => false, true);
  };
  place();
  // Each label's own box refits them too, as a template prints longer text or a web font swaps in
  // after the first paint. A label's box never depends on its place, since it never wraps.
  const view = node.ownerDocument.defaultView;
  const observer = view === null ? null : new view.ResizeObserver(place);
  observer?.observe(node);
  for (const label of node.querySelectorAll(partSelector("pie-label"))) observer?.observe(label);
  const leave = frame.listen((angles) => {
    if (!(scale > 0)) return;
    const drawn = pie.slices.map((slice) =>
      angles.has(slice.key) ? (angles.get(slice.key) ?? null) : slice.angles
    );
    write(placePieLabels(pie, sizes, scale, position, drawn), (index) => drawn[index] === null, false);
  });
  return () => {
    observer?.disconnect();
    leave();
  };
}
