// What every cartesian mark part reads while one render builds it: the view helper, the core's
// parts, the chart's derivation and the composition rules React Fuse checks as its marks mount.
// The chart's view builds one scope per render, so a series claimed twice in that render throws.
import type * as Html from "effect/ui/html/Html";

import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { PlotFrame } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";

import type { Derived } from "./chart-derive";
import type { Core } from "./chart-legend";
import { ROOT_OWNER } from "./chart-parts";
import { frameOf, layoutOf } from "./chart-place";

/** One render's mark scope. */
export type MarkScope<Msg> = {
  readonly h: Html.H<Msg>;
  readonly core: Core;
  readonly derived: Derived;
  /**
   * Claims one series for one kind of mark, throwing `series-drawn-twice` for a second claim, as
   * React Fuse's paths registry does.
   */
  readonly claim: (part: string, kind: string, dataKey: string) => void;
  /**
   * Throws `part-outside-panel` for a plot part directly under a chart that has Panels, as React
   * Fuse's `usePlotLayout` does, and the chart's color rule for a part drawn at its root.
   */
  readonly plotLayout: (part: string, owner: string) => void;
  /** Throws `series-not-in-panel` for a key a Panel's series do not list. */
  readonly inLayout: (part: string, owner: string, key: string) => void;
  /** The layout's measured frame, or null before the plot is measured. */
  readonly frame: (owner: string) => PlotFrame | null;
};

const assertLayoutKey = (part: string, keys: readonly string[], key: string): void => {
  if (keys.includes(key)) return;
  const listed = keys.map((name) => JSON.stringify(name)).join(", ");
  throw new ChartCompositionError(
    part,
    "series-not-in-panel",
    `draws ${JSON.stringify(key)}, which its Chart.Panel's series does not list. Add it to the Panel's series, or move the part to the Panel that lists it: ${listed}.`
  );
};

/**
 * One render's mark scope over the core's parts.
 *
 * @param h - The view helper.
 * @param core - The chart core's parts for this render.
 * @returns The scope the mark parts read.
 */
export const markScope = <Msg>(h: Html.H<Msg>, core: Core): MarkScope<Msg> => {
  const { derived, model } = core;
  const claims = new Set<string>();
  return {
    h,
    core,
    derived,
    claim: (part, kind, dataKey) => {
      const name = `${kind} ${dataKey}`;
      if (claims.has(name))
        throw new ChartCompositionError(
          part,
          "series-drawn-twice",
          `draws ${JSON.stringify(dataKey)}, which another ${part} in this Chart.Root draws too, so two marks would move one series and its followers could join either. Draw each series with one ${part}.`
        );
      claims.add(name);
    },
    plotLayout: (part, owner) => {
      if (owner !== ROOT_OWNER) return;
      if (derived.panels.length > 0)
        throw new ChartCompositionError(
          part,
          "part-outside-panel",
          "sits directly under a Chart.Root that has Panels, so it has no y domain. Move it into the Chart.Panel whose series it draws."
        );
      if (derived.colorRule !== null) throw derived.colorRule;
    },
    inLayout: (part, owner, key) => {
      if (owner === ROOT_OWNER) return;
      assertLayoutKey(part, layoutOf(derived, owner)?.keys ?? [], key);
    },
    frame: (owner) => frameOf(derived, model.plots, owner),
  };
};
