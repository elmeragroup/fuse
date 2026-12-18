// The two axes' ticks. Each list, and the nodes that draw it, is kept by the chart's derivation and
// the axis's format, so a render that changes neither, such as a slot step, builds no tick. The
// nodes are the axis's own children, as `chart.css` positions each tick against the axis and
// selects it as the axis's child, so no plain component can hold them: a view returns one node.
import type * as View from "effect/ui/View";

import { xTicks, yTicks } from "@elmeragroup/fuse-core/components/chart/chart-axis-ticks";
import type { XTick, YTicks } from "@elmeragroup/fuse-core/components/chart/chart-axis-ticks";
import type { ValueFormat, XFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { slotIds } from "@elmeragroup/fuse-core/components/chart/layout/slot-keys";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";

import type { Derived } from "./chart-derive";
import { layoutOf, valueDomainOf } from "./chart-place";
import { decorativeElement } from "./styled";

/** One x axis's ticks and the key each tick's node keeps. */
export type XAxisTicks = {
  readonly ticks: readonly XTick[];
  readonly keys: readonly string[];
  readonly horizontal: boolean;
};

const xTickLists = new WeakMap<Derived, Map<string, XAxisTicks>>();

/**
 * The x axis's ticks for one chart and format, the same object while neither changes.
 *
 * A tick keeps its node while its slot stays, so a shifted window moves its labels rather than
 * replacing them: its key is the slot's own id. The first tick, which always shows, keeps one node
 * across every window, and a linear tick's key is its number.
 *
 * @param derived - The chart.
 * @param format - The axis's `format`.
 * @returns The ticks.
 */
export const xTicksOf = (derived: Derived, format: XFormat | undefined): XAxisTicks => {
  const byFormat = xTickLists.get(derived) ?? new Map<string, XAxisTicks>();
  xTickLists.set(derived, byFormat);
  const id = JSON.stringify(format ?? null);
  const found = byFormat.get(id);
  if (found !== undefined) return found;
  const { model, text } = derived;
  const ticks = xTicks(
    {
      domain: model.domain,
      window: model.window,
      locale: text.locale,
      xScale: derived.xScale,
      orientation: derived.orientation,
      xValue: text.xValue,
      x: model.x,
    },
    format
  );
  const ids = slotIds(model.domain);
  const keys = ticks.map(({ slot, value }, index) => {
    if (value !== undefined) return `value:${String(value)}`;
    return index === 0 ? "first" : `slot:${ids[slot] ?? String(slot)}`;
  });
  const made: XAxisTicks = { ticks, keys, horizontal: derived.orientation === "horizontal" };
  byFormat.set(id, made);
  return made;
};

const yTickLists = new WeakMap<Derived, Map<string, YTicks>>();

/**
 * The value axis's labels and ticks for one chart, layout and format, the same object while none
 * changes.
 *
 * @param derived - The chart.
 * @param owner - `ROOT_OWNER` or a Panel's `panelOwner`.
 * @param format - The axis's `format`.
 * @returns The labels and ticks.
 */
export const yTicksOf = (derived: Derived, owner: string, format: ValueFormat | undefined): YTicks => {
  const byId = yTickLists.get(derived) ?? new Map<string, YTicks>();
  yTickLists.set(derived, byId);
  const id = JSON.stringify([owner, format ?? null]);
  const found = byId.get(id);
  if (found !== undefined) return found;
  const keys = layoutOf(derived, owner)?.keys ?? [];
  const made = yTicks(
    {
      locale: derived.text.locale,
      orientation: derived.orientation,
      stackOffset: derived.stackOffset,
      config: derived.config,
      keys,
      y: valueDomainOf(derived, owner),
    },
    format
  );
  byId.set(id, made);
  return made;
};

const xNodes = new WeakMap<XAxisTicks, readonly View.Content<never>[]>();

/**
 * An x axis's tick labels: under `orientation="horizontal"` a hidden sizer that widens the axis
 * column to the widest label, up to 40% of the frame, then each tick at its place, with the
 * narrowest width it shows at.
 *
 * @param axis - The ticks.
 * @returns The axis's children, the same list for one tick list.
 */
export const xTickNodes = (axis: XAxisTicks): readonly View.Content<never>[] => {
  const found = xNodes.get(axis);
  if (found !== undefined) return found;
  const { ticks, keys, horizontal } = axis;
  const span = () => decorativeElement("span");
  const made = [
    ...(horizontal
      ? [
          span()
            .attr("data-slot", "chart-axis-sizer")
            .children(
              ticks.map((entry, index) =>
                span()
                  .key(keys[index] ?? "")
                  .children(entry.text)
              )
            ),
        ]
      : []),
    ...ticks.map((entry, index) =>
      span()
        .key(keys[index] ?? "")
        .attrs({
          ...chartPart("x-tick"),
          "data-min": entry.visibility === "always" ? undefined : String(entry.visibility),
          style: `--chart-at:${String(entry.at)}`,
        })
        .children(entry.text)
    ),
  ];
  xNodes.set(axis, made);
  return made;
};

const yNodes = new WeakMap<YTicks, readonly View.Content<never>[]>();

/**
 * A value axis's hidden sizer, which holds every label, then each tick that shows at its place.
 *
 * @param axis - The labels and ticks.
 * @returns The axis's children, the same list for one tick list.
 */
export const yTickNodes = (axis: YTicks): readonly View.Content<never>[] => {
  const found = yNodes.get(axis);
  if (found !== undefined) return found;
  const span = () => decorativeElement("span");
  const made = [
    span()
      .attr("data-slot", "chart-axis-sizer")
      .children(axis.labels.map(({ value, text }) => span().key(String(value)).children(text))),
    ...axis.ticks.map(({ value, text, at, edge, min }) =>
      span()
        .key(String(value))
        .attrs({
          "data-slot": "chart-y-tick",
          "data-edge": edge,
          "data-min": min,
          style: `--chart-at:${String(at)}%`,
        })
        .children(text)
    ),
  ];
  yNodes.set(axis, made);
  return made;
};
