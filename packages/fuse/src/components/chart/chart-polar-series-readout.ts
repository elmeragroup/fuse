"use client";

/**
 * The readout of a radar and a clock, which their Roots attach to the series model: the shared
 * cartesian series readout over the family's slots.
 */
import type { ReactElement } from "react";

import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { TextContext } from "@elmeragroup/fuse-core/components/chart/chart-text";

import type { PolarKernel, PolarModel } from "./chart-polar-context";
import type { ChartReadout } from "./chart-readout-port";
import { seriesReadoutOf } from "./chart-series-readout";
import type { ChartConfig } from "./chart-types";

/**
 * A series model with its readout over the Root's kernel.
 *
 * @param model - A radar's or a clock's model.
 * @returns The model the Root takes.
 */
export function withSeriesReadout(model: SeriesModel<ReactElement>): PolarModel {
  const { context, known } = model.reader;
  return { ...model, readout: (kernel) => seriesReadout(context, kernel, known) };
}

/**
 * A series family's readout, a radar's or a clock's: the shared series readout over the family's
 * slots, through the polar Root's kernel.
 *
 * @param context - The family's series model and words.
 * @param kernel - The polar Root's kernel.
 * @param known - The config a part's dataKey must name.
 * @returns The readout.
 */
function seriesReadout(
  context: TextContext<ReactElement>,
  kernel: PolarKernel,
  known: ChartConfig
): ChartReadout {
  return seriesReadoutOf(
    context,
    {
      id: kernel.id,
      root: kernel.root,
      store: kernel.store,
      followers: kernel.followers,
      select: kernel.select,
      registerToggleGroup: kernel.registerToggleGroup,
      highlight: kernel.highlight,
      warnOnce: kernel.warnOnce,
      usePick: kernel.usePick,
    },
    { known }
  );
}
