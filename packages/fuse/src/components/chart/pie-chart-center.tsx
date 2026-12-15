"use client";

/**
 * The text in a pie's or radial chart's hole. The Center lays its parts in the square inscribed in
 * the hole, and a CenterLabel is a text line among them. The numbers are parts of their own, in
 * `pie-chart-center-value`, so a route that names none ships no digit roll. The Center is plot
 * output, hidden from readers, who read the same numbers from the options. Every part that follows
 * the active item reads it here, through `useActiveIndex`, so it renders when the active item
 * changes and never on a pointer move within one, and inside a closing tooltip it keeps the item
 * the popup held.
 */
import type { ReactElement, ReactNode } from "react";

import {
  centerOf,
  pieDrawingOf,
  radialDrawingOf,
} from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { CenterModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { ActiveSource } from "@elmeragroup/fuse-core/components/chart/chart-store";

import { useActiveIndex } from "./chart-active-point";
import { useCenterFit } from "./chart-center-fit";
import { usePolarContext } from "./chart-polar-context";
import { useChartStore } from "./chart-store";
import type { ChartLayerProps } from "./chart-types";

/**
 * Props for `PieChart.Center`, a closed part.
 *
 * @public
 */
export type PieChartCenterProps = ChartLayerProps & {
  /**
   * The center's content, such as `CenterValue` over a `CenterLabel`, in the square inscribed in the
   * hole. Its text never shrinks below 12 px. When the lines overflow the square it drops every line
   * but the value, and then the value.
   */
  children?: ReactNode;
};

/**
 * Props for `PieChart.CenterLabel`, a closed part.
 *
 * @public
 */
export type PieChartCenterLabelProps = ChartLayerProps & {
  /**
   * The label text, such as "av" between the value and the maximum. It stays the same whatever is
   * active, and it may hold the center's numbers, as in "av" before a `CenterMax`.
   */
  children?: ReactNode;
};

/**
 * Props for `PieChart.CenterName`, a closed part.
 *
 * @public
 */
export type PieChartCenterNameProps = ChartLayerProps & {
  /**
   * The text with nothing active, such as "Total" under the total. With a slice or ring active the
   * line prints that item's config label instead. A hole narrower than 4rem leaves the line out.
   */
  children?: ReactNode;
};

/**
 * The center's numbers, null under a family with no center, the active item, the store's count of
 * key moves, and the source of the last step.
 */
type CenterItem = {
  readonly center: CenterModel | null;
  readonly active: number | null;
  readonly keySteps: number;
  readonly source: ActiveSource | null;
};

/**
 * The center's numbers and the active slice's or ring's index, or null while nothing is active. Inside
 * a closing tooltip the index is the one the popup held. A key move changes the count of key moves
 * with the index, so the numbers it changes swap at once.
 *
 * @param part - The part, which a misplaced use names.
 * @returns The center, the active index, the count of key moves and the step's source.
 */
export function useCenterItem(part: string): CenterItem {
  const { model, kernel } = usePolarContext(part, ["pie", "radial"]);
  const center = centerOf(model);
  // The center follows the store wherever it sits, over every item, and a closing tooltip's held one.
  const active = useActiveIndex(
    { store: kernel.store, window: model.count > 0 ? { first: 0, last: model.count - 1 } : null },
    true
  );
  const keySteps = useChartStore(kernel.store, (snapshot) => snapshot.keySteps);
  const source = useChartStore(kernel.store, (snapshot) => snapshot.source);
  return { center, active, keySteps, source };
}

/**
 * The text in the hole of a donut or a gauge. Its parts sit in the square inscribed in the hole,
 * centered on the dial and kept to the sweep's box, so a semicircle's sits above its flat edge.
 * Every part prints the active slice, or with nothing active the pie's own number. Its text never
 * shrinks below 12 px. When the lines overflow the square it drops every line but the value, and
 * then the value.
 *
 * @public
 */
export function PieChartCenter({ children, className, style }: PieChartCenterProps): ReactElement {
  const { model, box } = usePolarContext("PieChart.Center", ["pie", "radial"]);
  const fitted = useCenterFit();
  const hole = pieDrawingOf(model)?.innerRadius ?? radialDrawingOf(model)?.innerRadius;
  if (hole === undefined) return <></>;
  // A pie with no hole lays its center in the square inscribed in half the radius. The square
  // keeps to the sweep's box, so a semicircle's center sits above its flat edge.
  const half = (Math.SQRT2 * (hole > 0 ? hole : 0.5)) / 2;
  const left = Math.max(-half, box.left);
  const right = Math.min(half, box.right);
  const top = Math.max(-half, box.top);
  const bottom = Math.min(half, box.bottom);
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const percent = (value: number, of: number): string => `${((value / of) * 100).toFixed(3)}%`;
  return (
    <div
      data-slot="pie-chart-center"
      data-polar-layer=""
      aria-hidden="true"
      className={className}
      style={style}>
      <div
        ref={fitted}
        data-part="hole"
        style={{
          "--_left": percent(left - box.left, width),
          "--_top": percent(top - box.top, height),
          "--_width": percent(right - left, width),
          "--_height": percent(bottom - top, height),
        }}>
        {children}
      </div>
    </div>
  );
}

/**
 * A text line in the center, such as the word between the value and the maximum. Its text stays
 * the same whatever is active, and it may hold the center's numbers, as in "av" before a
 * `CenterMax`. A line that names the active item is a `CenterName`.
 *
 * @public
 */
export function PieChartCenterLabel({ children, className, style }: PieChartCenterLabelProps): ReactElement {
  usePolarContext("PieChart.CenterLabel", ["pie", "radial"]);
  return (
    <span data-slot="pie-chart-center-label" className={className} style={style}>
      {children}
    </span>
  );
}

/**
 * A text line in the center that names the active slice or ring by its config label, and prints its
 * children with nothing active, as `CenterValue` prints the active item's value and, with nothing
 * active, the total. So "Total" under the total reads "Grid rent" under that slice's value. It
 * renders when the active item changes, never on a pointer move within one. Like a `CenterLabel`, it
 * has the same size and color, and it is left out of a hole narrower than 4rem or one whose fit keeps
 * only the value.
 *
 * @public
 */
export function PieChartCenterName({ children, className, style }: PieChartCenterNameProps): ReactElement {
  const { center, active } = useCenterItem("PieChart.CenterName");
  const name = center === null || active === null ? null : center.label(active);
  return (
    <span data-slot="pie-chart-center-name" className={className} style={style}>
      {name ?? children}
    </span>
  );
}

Object.assign(PieChartCenter, { displayName: "PieChart.Center" });
Object.assign(PieChartCenterLabel, { displayName: "PieChart.CenterLabel" });
Object.assign(PieChartCenterName, { displayName: "PieChart.CenterName" });
