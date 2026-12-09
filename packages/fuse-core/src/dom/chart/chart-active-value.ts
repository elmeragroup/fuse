/**
 * How ActiveValue and ActiveValueLine follow the active slot: what each joins, the bar at its
 * series and slot or the line where no Bar draws it, and how each writer draws the loop's numbers.
 * Both renderers place the followers through their loop and draw each frame here.
 */
import type { JoinLead, MarkValues } from "../../components/chart/chart-motion";
import { barCellAt } from "../../components/chart/layout/bar-geometry";
import type { BarCell } from "../../components/chart/layout/bar-geometry";
import type { CartesianModel, SeriesModel } from "../../components/chart/layout/cartesian-model";
import {
  hairline,
  ruleAcross,
  slotShare,
  snapAcross,
  valueShare,
} from "../../components/chart/layout/plot-frame";
import type { PlotFrame } from "../../components/chart/layout/plot-frame";
import { seriesOf } from "../../components/chart/layout/series-of";
import { attachJoin, copyBefore } from "./chart-attach";
import type { AttachContext, AttachedCopy, FollowerJoin } from "./chart-attach";
import { partsCache, writeAttributes, writeStyle } from "./chart-dom";
import { partSelector } from "./chart-part-marker";

/**
 * The bar a series draws at a slot, whose end the value followers sit at.
 *
 * @param model - Root's model.
 * @param dataKey - The series.
 * @param slot - The slot, or null.
 * @returns The bar, or null where it draws none.
 */
export function cellAt(model: CartesianModel, dataKey: string, slot: number | null): BarCell | null {
  const series = seriesOf(model, dataKey);
  return series === undefined || slot === null ? null : barCellAt(model, series, slot);
}

/**
 * How a value follower joins what it marks: the bar at its series and slot, or a Bar's columns in
 * the path form, and the series' line where no Bar draws it, so every coordinate it draws is the
 * bar's or the vertex's, at rest and in a tween. Inside a BarGroup it centers over its own bar, as
 * a Marker does.
 *
 * @param context - What attaching reads from Root.
 * @param series - The series, or undefined for a key Root does not draw.
 * @param slot - The slot it marks, or null.
 * @param fromPoint - The follower's numbers from a joined point.
 * @param rest - The follower's numbers at rest.
 * @returns The join, or undefined when it joins nothing.
 */
export function joinValue(
  context: AttachContext,
  series: SeriesModel | undefined,
  slot: number | null,
  fromPoint: (point: MarkValues) => MarkValues,
  rest: MarkValues
): FollowerJoin | undefined {
  if (series === undefined || slot === null) return undefined;
  const join = attachJoin(context, series, [slot], rest, "bar");
  return join === undefined
    ? undefined
    : {
        leads: join.leads.map((lead): JoinLead => {
          // Each lead reads or moves as many of the follower's numbers as one point gives it.
          const size = fromPoint([0, 0]).length;
          if ("clock" in lead) return { anchor: lead.anchor, clock: size };
          const { anchor, pick, rest: resting } = lead;
          const picked = { anchor, size, pick: (values: MarkValues) => fromPoint(pick(values)) };
          return resting === undefined
            ? picked
            : { ...picked, rest: (values: MarkValues) => fromPoint(resting(values)) };
        }),
        crossfade: join.crossfade,
      };
}

/** What a value follower's writer reads: the frame it draws in, or null before Root measures it. */
export type FollowerLook = { readonly frame: PlotFrame | null };

/**
 * Draws ActiveValue at the loop's numbers, its center along the slot axis and its tip.
 *
 * @param span - The value's element.
 * @param look - The frame it draws in.
 * @param values - Its center and its tip.
 */
export function drawValue(span: HTMLElement, look: FollowerLook, values: MarkValues): void {
  const { frame } = look;
  if (frame === null) return;
  const [center = 0, end = 0] = values;
  writeStyle(span, "--chart-value-at", String(slotShare(frame, center) / 100));
  // The tip tweens unsnapped, as the bar's does, and draws on the pixel the bar's edge takes.
  writeStyle(span, "--chart-value-top", `${String(valueShare(frame, snapAcross(frame, end)))}%`);
}

/** The active value line's rule, found once per commit of its mark. */
const valueRule = partsCache((box) =>
  box.querySelector(`:scope > svg > ${partSelector("active-value-rule")}`)
);

/**
 * Draws the active value line at the loop's number, the tip, across the whole plot.
 *
 * @param box - The line's element.
 * @param look - The frame it draws in.
 * @param values - Its tip.
 */
export function drawValueLine(box: HTMLElement, look: FollowerLook, values: MarkValues): void {
  const { frame } = look;
  if (frame === null) return;
  const [end = 0] = values;
  // The pill reads the drawn end as its share of the plot from the value axis's maximum. The tip
  // tweens unsnapped, as the bar's does, and draws on the pixel the bar's edge takes.
  writeStyle(box, "--chart-line-top", `${String(valueShare(frame, snapAcross(frame, end)))}%`);
  // The rule's width, which its stroke and the pill's centering read.
  writeStyle(box, "--_rule-width", `${String(hairline(frame.box))}px`);
  const direction = frame.orientation === "vertical" ? "horizontal" : "vertical";
  writeAttributes(valueRule(box), ruleAcross(frame.box, direction, end));
}

/**
 * The value line's pill text follows the active slot, which a pointer step changes, so the line
 * keeps no copy of its own. A crossfade copies the live line and gives its pill the text it showed
 * before the update.
 */
export const PILL_COPY: AttachedCopy = {
  keep: (live) => live,
  outgoing: (live, _before, update) => copyBefore(live, update),
};
