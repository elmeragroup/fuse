/**
 * Where a pie's labels sit. An inside label sits at d3's centroid when its slice's role has an
 * on-color role and its box fits the slice, and every other label sits outside with a leader from
 * the rim, its elbow 8 % past it and a run sideways. Outside labels on one side move apart by their
 * own heights. The server sizes each box from the label width table at the cell's nominal size.
 */
import type { PieDrawing } from "./chart-polar-model";
import { arcCentroid } from "./layout/arc-path";
import type { SliceAngles } from "./layout/pie";
import { insideLabel, outsideLabels } from "./layout/polar-labels";
import type { LabelSize } from "./layout/polar-labels";

/** A label's line, 12 px on a 16 px line at both densities. */
export const PIE_LABEL_LINE = 16;

/** The leader's run sideways from its elbow, in CSS pixels. */
const RUN = 8;

/** The cell's nominal width before the client measures it: `--chart-polar-size` less the pop's room. */
export const PIE_NOMINAL_CELL = 184;

/** The color roles with an on-color role, which an inside label reads its text color from. */
const ON_COLOR = /^chart-(?:[1-8]|other)$/u;

/** Where the labels ask to sit. */
export type PieLabelPosition = "inside" | "outside";

/** Where one slice's label sits, in units of the outer radius from the center. */
export type PlacedLabel =
  | { readonly placement: "inside"; readonly x: number; readonly y: number }
  | {
      readonly placement: "outside";
      readonly side: "start" | "end";
      readonly x: number;
      readonly y: number;
      readonly leader: string;
    }
  | null;

/**
 * Places every label, inside where it fits and outside with a leader otherwise.
 *
 * @param pie - The drawing.
 * @param sizes - Each label's box in CSS pixels.
 * @param scale - CSS pixels per unit of the outer radius.
 * @param position - Where the labels ask to sit.
 * @param drawn - Each slice's angles in this frame, where they differ from its rest, as a tween
 *   draws them. A label keeps the side its slice's rest takes and sits where the slice draws.
 * @returns Each slice's placement, null for one that draws no arc.
 */
export function placePieLabels(
  pie: PieDrawing,
  sizes: readonly LabelSize[],
  scale: number,
  position: PieLabelPosition,
  drawn: readonly (SliceAngles | null)[] = pie.slices.map(({ angles }) => angles)
): readonly PlacedLabel[] {
  const unit = (size: LabelSize | undefined): LabelSize =>
    size === undefined ? { width: 0, height: 0 } : { width: size.width / scale, height: size.height / scale };
  const inside = pie.slices.map((slice, index) => {
    const angles = slice.angles;
    if (angles === null || position === "outside") return null;
    return insideLabel(
      {
        innerRadius: pie.innerRadius,
        outerRadius: 1,
        startAngle: angles.start,
        endAngle: angles.end,
        padAngle: angles.pad,
      },
      unit(sizes[index]),
      ON_COLOR.test(slice.role)
    );
  });
  const outside = pie.slices.flatMap((_, index) => {
    const angles = drawn[index] ?? null;
    if (angles === null || inside[index]?.placement === "inside") return [];
    return [{ index, bisector: (angles.start + angles.end) / 2 }];
  });
  const leaders = outsideLabels(
    outside.map(({ bisector }) => bisector),
    outside.map(({ index }) => unit(sizes[index])),
    { radius: 1, reach: 0.08, run: RUN / scale }
  );
  const placed: PlacedLabel[] = pie.slices.map(() => null);
  inside.forEach((label, index) => {
    const angles = drawn[index] ?? null;
    if (label?.placement !== "inside" || angles === null) return;
    const [x, y] = arcCentroid({
      innerRadius: pie.innerRadius,
      outerRadius: 1,
      startAngle: angles.start,
      endAngle: angles.end,
      padAngle: angles.pad,
    });
    placed[index] = { placement: "inside", x, y };
  });
  outside.forEach(({ index }, place) => {
    const leader = leaders[place];
    if (leader === undefined) return;
    const { anchor, elbow, end } = leader;
    placed[index] = {
      placement: "outside",
      side: leader.side,
      x: end.x,
      y: end.y,
      leader: [anchor, elbow, end].map(({ x, y }) => `${x.toFixed(4)},${y.toFixed(4)}`).join(" "),
    };
  });
  return placed;
}

/**
 * The text a default label prints, which the server sizes its box from.
 *
 * @param pie - The drawing.
 * @param index - The slice.
 * @returns The slice's label and its whole share.
 */
export function nominalPieLabel(pie: PieDrawing, index: number): string {
  const slice = pie.slices[index];
  const share = pie.share(index, 0);
  return `${slice?.label.text ?? ""} ${share === null ? "" : `${String(share)} %`}`;
}
