"use client";

/**
 * What a polar Root shares with its parts: the kernel's contract and the context the parts read,
 * over core's model with React's icons. A light leaf, so a part reaches its Root without the Root's
 * module.
 */
import type { ReactElement } from "react";
import { createContext, use } from "react";

import type { ChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type {
  PolarFamily,
  PolarModel as CorePolarModel,
  PolarPickAt,
} from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { WarnOnce } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { SweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import type { ChartFollowers } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import type { PolarFollow } from "@elmeragroup/fuse-core/dom/chart/chart-polar-follow";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { PolarCommitSource } from "./chart-polar-motion";
import type { ChartReadout } from "./chart-readout-port";
import type { ChartStore } from "./chart-store";
import type { ChartSelectionChangeReason } from "./chart-types";

/**
 * A polar family's model, with the icons React Fuse's config takes and the readout its Root builds
 * over the kernel once per model.
 */
export type PolarModel = CorePolarModel<ReactElement> & {
  readonly readout: (kernel: PolarKernel) => ChartReadout;
};

/** What the kernel hands a family's readout: the Root's own state and actions. */
export type PolarKernel = {
  readonly id: string;
  readonly name: string | undefined;
  readonly locale: SupportedLocale;
  readonly root: () => HTMLElement | null;
  /**
   * Whether the Root's effects are torn down, as React Activity leaves them while it hides the
   * chart, so a mark that draws again can tell a show from its own first mount.
   */
  readonly hidden: () => boolean;
  readonly store: ChartStore;
  readonly followers: ChartFollowers;
  /** The angle follower that turns the hand, the active dots and the tooltip's lane offset. */
  readonly follow: PolarFollow;
  readonly select: (key: string | null, reason: ChartSelectionChangeReason, event: Event | undefined) => void;
  readonly registerToggleGroup: () => () => void;
  readonly hasToggles: () => boolean;
  readonly highlight: (key: string | null) => void;
  /**
   * Writes the series focus that a data update leaves the keyboard on, as part of that commit, so
   * the store's subscriber paints no reader step for it.
   */
  readonly reconcileNear: (near: number | null) => void;
  readonly warnOnce: WarnOnce;
  /**
   * The pick a pointer makes over the cell, a hook with the same calls for the Root's life. Given
   * the option and series the pointer holds, it keeps them across a pick's edge.
   */
  readonly usePick: () => PolarPickAt;
};

/** What a polar part reads from its Root. */
export type PolarContextValue = {
  readonly model: PolarModel;
  readonly kernel: PolarKernel;
  readonly motion: ChartMotion;
  /** The sweep's box in units of the outer radius, which the cell's aspect ratio follows. */
  readonly box: SweepBox;
  /** What the marks read to reach each commit, the commit and whether the Root plays an entrance among it. */
  readonly commit: PolarCommitSource;
  /** Root's `aria-labelledby`, which the listbox's name joins. */
  readonly labelledBy: string | undefined;
  /**
   * The option the family's `defaultActive*` prop names in the current model, or null while the
   * model holds none. The listbox's option follows it in the render for a new model, while the
   * default is pending or active.
   */
  readonly defaultActive: number | null;
};

/**
 * The enclosing polar Root, or null outside one. Every Root's own scope resets it, so a polar part
 * under a cartesian or scatter Root nested in a polar chart reaches no Root of its own and throws
 * `part-outside-root`, and each polar Root sets it again inside its scope.
 */
export const PolarContext = createContext<PolarContextValue | null>(null);

/**
 * Reads the enclosing polar Root.
 *
 * @param part - The calling part's display name, which the error names.
 * @param families - The families the part belongs to.
 * @returns The Root's polar context.
 * @throws {ChartCompositionError} `part-outside-root` when no Root of the family encloses the part.
 */
export function usePolarContext(part: string, families: readonly PolarFamily[]): PolarContextValue {
  const value = use(PolarContext);
  if (value === null || !families.includes(value.model.family)) {
    const roots = families.map((name) => `${ROOTS[name]}`).join(" or ");
    throw new ChartCompositionError(
      part,
      "part-outside-root",
      `must be used within ${roots}. Wrap the chart's parts in it.`
    );
  }
  return value;
}

/**
 * Finds a series in the next model by its key, since a new config order gives it another index.
 *
 * @param from - The model the index belongs to.
 * @param to - The model that replaces it.
 * @param index - The series' index in `from`, or null for every series.
 * @returns Its index in `to`, or null for every series, which a series `to` lacks gives way to.
 */
export function carrySeries(from: PolarModel, to: PolarModel, index: number | null): number | null {
  const key = index === null ? undefined : from.selectable[index];
  const next = key === undefined ? -1 : to.selectable.indexOf(key);
  return next === -1 ? null : next;
}

/** Each family's Root, as an error names it. */
const ROOTS = {
  pie: "PieChart.Root",
  radial: "RadialChart.Root",
  radar: "RadarChart.Root",
  clock: "ClockChart.Root",
} as const;
