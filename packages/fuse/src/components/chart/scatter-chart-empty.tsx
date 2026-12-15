"use client";

import type { ReactElement } from "react";

import { SCATTER_SKELETON_DOTS } from "@elmeragroup/fuse-core/components/chart/scatter-chart-marks";

import { Skeleton } from "../skeleton/skeleton";
import { ChartEmptyBody } from "./chart-empty-body";
import { ChartSkeletonBody } from "./chart-skeleton-body";
import type { ChartDomProps } from "./chart-types";
import { useScatterRoot } from "./scatter-chart-context";

/**
 * Props for `ScatterChart.Empty`, a `div` with Base UI's `render`.
 *
 * @public
 */
export type ScatterChartEmptyProps = ChartDomProps<"div">;

/**
 * Props for `ScatterChart.Skeleton`, a `div` without `render` or children.
 *
 * @public
 */
export type ScatterChartSkeletonProps = Omit<ChartDomProps<"div">, "children" | "render"> & {
  /** The loader's name. The dictionary's "Laster diagram" is the default. */
  label?: string;
};

/**
 * Fuse Empty in the plot cell, shown when the chart has no point. Its default children are the
 * dictionary's "Ingen data for perioden". While any point draws it renders nothing.
 *
 * @public
 */
export function ScatterChartEmpty(props: ScatterChartEmptyProps): ReactElement {
  const { locale, model } = useScatterRoot("ScatterChart.Empty");
  return <ChartEmptyBody locale={locale} empty={model.empty} {...props} />;
}

/**
 * A loading placeholder that renders in place of Root, such as a Suspense fallback. Its dots
 * are Fuse Skeleton shapes that readers skip, and one Fuse Loader names the wait.
 *
 * @public
 */
export function ScatterChartSkeleton({ label, ...props }: ScatterChartSkeletonProps): ReactElement {
  return (
    <ChartSkeletonBody
      variant="points"
      label={label}
      marks={SCATTER_SKELETON_DOTS.map(([left, top], index) => (
        <Skeleton
          // The dots never reorder, so the position is their identity.
          key={index}
          data-slot="chart-skeleton-mark"
          style={{ "--chart-skeleton-x": left, "--chart-skeleton-y": top }}
        />
      ))}
      {...props}
    />
  );
}

Object.assign(ScatterChartEmpty, { displayName: "ScatterChart.Empty" });
Object.assign(ScatterChartSkeleton, { displayName: "ScatterChart.Skeleton" });
