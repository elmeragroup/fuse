import { bandScale, nearestIndex, pointScale } from "../../components/chart/layout/band-scale";
/**
 * The cartesian pick: the slot and the nearest series under a client point, by arithmetic over the
 * plot box. A renderer's surface picks with it, and its tooltip hands it on, so a pointer over the
 * popup picks as the plot does.
 */
import type { CartesianModel, LayoutInput } from "../../components/chart/layout/cartesian-model";
import { invertValue, linearScale } from "../../components/chart/layout/linear-scale";
import { nearestSeries } from "../../components/chart/layout/nearest-series";
import { slotRun } from "../../components/chart/layout/plot-frame";
import type { PlotFrame } from "../../components/chart/layout/plot-frame";
import { nearestLinear } from "../../components/chart/layout/slot-scale";
import type { SlotScale } from "../../components/chart/layout/slot-scale";

/** The index under a pointer and the series nearest to it, or null when none draws there. */
export type PointerSlot = { readonly slot: number; readonly near: number | null };

/** What a mounted Panel tells Root: the layout it draws, and its plot for the pointer's pick. */
export type PanelEntry = {
  /** The Panel's series, baseline and `yInclude`, from which Root computes its domain as the Panel does. */
  readonly layout: LayoutInput;
  /** The Panel's plot element, whose box the pointer's y picks the Panel by. */
  readonly plot: () => HTMLElement | null;
};

/** What the pick reads of Root. */
export type PickContext = {
  readonly model: CartesianModel;
  readonly orientation: "vertical" | "horizontal";
  /** Root's `xScale`, where the window's slots sit along the slot axis. */
  readonly xScale: SlotScale;
  /** The mounted Panels in Panel order, empty without Panels. */
  readonly panels: readonly PanelEntry[];
  /** The value domain each config key draws in, its Panel's or the default layout's. */
  readonly domains: ReadonlyMap<string, readonly [number, number]>;
};

/** The layout under the pointer: its config keys, its value domain and its plot's client span. */
type PickedLayout = {
  readonly keys: readonly string[];
  readonly domain: readonly [number, number];
  /** The plot's client span across the value axis, its top or left edge and its length. */
  readonly start: number;
  readonly length: number;
};

/**
 * The layout a pointer's value-axis position falls in: the Panel whose plot holds it, or the
 * nearest Panel when it lies in a gap or an axis row, and the default layout without Panels.
 */
function layoutUnder(context: PickContext, box: DOMRect, clientY: number): PickedLayout {
  const { model, orientation, panels, domains } = context;
  const first = model.series[0]?.key;
  const whole: PickedLayout = {
    keys: model.series.map(({ key }) => key),
    // The default layout's domain, which a YAxis that prints coarser than the series widens.
    domain: (first === undefined ? undefined : domains.get(first)) ?? model.y.domain,
    start: orientation === "vertical" ? box.top : box.left,
    length: orientation === "vertical" ? box.height : box.width,
  };
  let best: PickedLayout | null = null;
  let distance = Number.POSITIVE_INFINITY;
  for (const { layout, plot } of panels) {
    const rect = plot()?.getBoundingClientRect();
    if (rect === undefined) continue;
    const gap = clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0;
    if (gap >= distance) continue;
    distance = gap;
    const lead = layout.keys[0];
    best = {
      keys: layout.keys,
      domain: (lead === undefined ? undefined : domains.get(lead)) ?? [0, 1],
      start: rect.top,
      length: rect.height,
    };
  }
  return best ?? whole;
}

/**
 * The slot and the nearest series under a client point, picked by arithmetic over the plot box.
 * The surface and the tooltip popup both read it, so a pointer over the popup picks as the plot
 * does. With Panels the pointer's y picks the Panel under it, and the nearest series comes from
 * that Panel's series alone.
 *
 * @param context - The Root.
 * @param frame - Root's measured frame, whose slot bands a band slot is picked from, or null before
 *   Root measures, when the bands divide the whole plot.
 * @param box - The plot surface's client box.
 * @param clientX - The pointer's client x.
 * @param clientY - The pointer's client y.
 * @returns The slot and the nearest series.
 */
export function pointerSlot(
  context: PickContext,
  frame: PlotFrame | null,
  box: DOMRect,
  clientX: number,
  clientY: number
): PointerSlot {
  const { model, orientation } = context;
  const window = model.window ?? { first: 0, last: 0 };
  const count = window.last - window.first + 1;
  const along =
    orientation === "vertical"
      ? (clientX - box.left) / Math.max(1, box.width)
      : (clientY - box.top) / Math.max(1, box.height);
  const share = Math.min(Math.max(along, 0), 1);
  const { xScale } = context;
  // Band slots lie in the run the frame's slot bands take, which leaves its leftover at both ends,
  // and a linear slot owns the cell from halfway to each neighbor, so its nearest slot wins.
  let position: number;
  if (xScale === "point") position = nearestIndex(pointScale({ count, range: [0, 1] }), share);
  else if (xScale === "band")
    position = nearestIndex(bandScale({ count, range: frame === null ? [0, 1] : slotRun(frame) }), share);
  else position = nearestLinear(xScale, share);
  const slot = window.first + position;
  const layout = layoutUnder(context, box, clientY);
  const across =
    orientation === "vertical"
      ? 1 - (clientY - layout.start) / Math.max(1, layout.length)
      : (clientX - layout.start) / Math.max(1, layout.length);
  const value = invertValue(linearScale(layout.domain, [0, 1]), across);
  const members = model.series.filter(({ key }) => layout.keys.includes(key));
  const drawn = members.map(({ extents, readings }) => {
    const extent = extents[slot];
    if (!extent || readings[slot]?.kind !== "reading") return null;
    return extent[0] < 0 && extent[1] <= 0 ? extent[0] : extent[1];
  });
  const near = members[nearestSeries(drawn, value)]?.seriesIndex;
  return { slot, near: near ?? null };
}
