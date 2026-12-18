/**
 * A pie's labels on the client. It places the labels again from their measured boxes whenever the
 * pie, the cell or a label's box changes, with no render. As the slices tween, each label follows
 * the angles its slice draws in that frame, which the pie's frame reports, from the boxes measured
 * last, so a frame reads no layout. A label keeps the side, inside or outside, its slice takes at
 * rest, and hides while its slice draws no arc. An outside label wraps to the room past its place
 * at rest, `--_edge-rest`, its distance from the dial's edge on its side at rest, so a tween that
 * moves it, or turns it to the other side, never resizes it. The client places by each label's
 * unwrapped width and its wrapped height, and asks the frame for the gutter the widest label needs.
 */
import type { PieDrawing } from "../../components/chart/chart-polar-model";
import type { SliceAngles } from "../../components/chart/layout/pie";
import { boxPercent } from "../../components/chart/layout/polar-angle";
import type { SweepBox } from "../../components/chart/layout/polar-angle";
import type { LabelSize } from "../../components/chart/layout/polar-labels";
import { placedPieLabelRoom, placePieLabels } from "../../components/chart/pie-chart-labels";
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
  const view = node.ownerDocument.defaultView;
  let sizes: readonly LabelSize[] = [];
  let scale = 0;
  // The angles the pie's last frame drew, so a pass while the slices tween hides what that frame
  // hid. It still places at rest, since the frame's angles floor thin slices and move the other
  // slices.
  let drawn: readonly (SliceAngles | null)[] = [];
  const undrawn = (index: number): boolean => drawn[index] === null;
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
      if (rest) {
        const edge = at.placement !== "outside" ? null : at.side === "end" ? `calc(100% - ${left})` : left;
        writeStyle(label, "--_edge-rest", edge);
      }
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
    const all = [...node.querySelectorAll<HTMLElement>(partSelector("pie-label"))];
    const labels = pie.slices.map((_, index) =>
      all.find((element) => element.dataset.index === String(index))
    );
    // Each label's unwrapped box decides whether it fits its slice and how far it reaches, so a
    // label its wrap narrows never flips inside.
    for (const label of all) writeStyle(label, "max-width", "none");
    const unwrapped = labels.map((label) =>
      label === undefined ? { width: 0, height: 0 } : { width: label.offsetWidth, height: label.offsetHeight }
    );
    for (const label of all) writeStyle(label, "max-width", null);
    const placed = placePieLabels(pie, unwrapped, scale, position);
    write(placed, undrawn, true);
    const rem = Number.parseFloat(view?.getComputedStyle(node.ownerDocument.documentElement).fontSize ?? "");
    const pop = Number.parseFloat(view?.getComputedStyle(node).getPropertyValue("--chart-slice-pop") ?? "");
    const room = placedPieLabelRoom(pie, placed, unwrapped, rem > 0 ? rem : 16, pop > 0 ? pop : 0);
    writeAttribute(node, "data-room", room ?? null);
    // Then each outside label wraps to the room beside its place, which moves only along y, and its
    // wrapped height spaces it from its neighbors.
    sizes = labels.map((label, index) => ({
      width: unwrapped[index]?.width ?? 0,
      height: label?.offsetHeight ?? 0,
    }));
    write(placePieLabels(pie, sizes, scale, position), undrawn, true);
  };
  place();
  // Each label's own box refits them too, as a template prints longer text or a web font swaps in
  // after the first paint. A wrapped label's box changes with its place, so a second pass that
  // places them as they already sit changes no box and ends the loop.
  const observer = view === null ? null : new view.ResizeObserver(place);
  observer?.observe(node);
  for (const label of node.querySelectorAll(partSelector("pie-label"))) observer?.observe(label);
  const leave = frame.listen((angles) => {
    if (!(scale > 0)) return;
    const now = pie.slices.map((slice) =>
      angles.has(slice.key) ? (angles.get(slice.key) ?? null) : slice.angles
    );
    drawn = now;
    write(placePieLabels(pie, sizes, scale, position, now), (index) => now[index] === null, false);
  });
  return () => {
    observer?.disconnect();
    leave();
  };
}
