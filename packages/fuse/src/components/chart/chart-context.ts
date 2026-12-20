"use client";

/**
 * The contexts a cartesian Root provides. The root context changes with data, config and the
 * effective window, never with the pointer, so marks that read it render only on a data change.
 * The layout context is the seam Panels plug into. Root provides the default layout, and a Panel
 * provides its own, so a mark reads the nearest layout without knowing which: its value domain,
 * the frame its motion maps under on a resize, and the registry its reference labels stack in.
 */
import type { ReactElement } from "react";
import { use, useLayoutEffect } from "react";

import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { ChartMotion, FrameOwner } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { ChartPaths } from "@elmeragroup/fuse-core/components/chart/chart-paths";
import type { EmphasisEntry } from "@elmeragroup/fuse-core/components/chart/chart-store";
import type { TextContext } from "@elmeragroup/fuse-core/components/chart/chart-text";
import { assertKnownKey, ChartCompositionError } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { WarnOnce } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { SlotScale } from "@elmeragroup/fuse-core/components/chart/layout/slot-scale";
import type { ChartFollowers } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import type { ChartLabels } from "@elmeragroup/fuse-core/dom/chart/chart-labels";
import type { PanelEntry } from "@elmeragroup/fuse-core/dom/chart/chart-pick";
import type { ChartRiders } from "@elmeragroup/fuse-core/dom/chart/chart-riders";

import type { AxisRecord } from "./chart-axis-format";
import type { RegisterAxisStep } from "./chart-axis-steps";
import { ChartLayoutContext, ChartRootContext } from "./chart-scope-contexts";
import type { ChartStore } from "./chart-store";
import type { ChartIntro, ChartRow, ChartSelectionChangeReason } from "./chart-types";

export { assertKnownKey } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { ValueDomain } from "@elmeragroup/fuse-core/components/chart/layout/value-domain";

/** What every cartesian part reads from Root. */
export type ChartRootContextValue = TextContext<ReactElement> & {
  /**
   * Root's `xScale`, where the window's slots sit along the slot axis. A linear axis carries each
   * window slot's share of the x domain.
   */
  readonly xScale: SlotScale;
  readonly orientation: "vertical" | "horizontal";
  readonly stackOffset: "diverging" | "expand";
  readonly baseline: "zero" | "none";
  readonly store: ChartStore;
  /**
   * The slot `defaultActiveX` names inside the current window, or null while the window holds
   * none. The listbox's option follows it in the render for a new model while the default is
   * pending.
   */
  readonly defaultSlot: number | null;
  /** The id prefix every generated id of this Root starts with. */
  readonly id: string;
  /** Root's `aria-label`, or undefined when `aria-labelledby` names the chart. */
  readonly name: string | undefined;
  /** Selects a key, or clears the selection with `null`, and announces it. */
  readonly select: (key: string | null, reason: ChartSelectionChangeReason, event: Event | undefined) => void;
  /** A LegendToggleGroup registers while it is mounted, and the returned function unregisters it. */
  readonly registerToggleGroup: () => () => void;
  /** Whether a LegendToggleGroup is mounted, so Enter and a plot click select. */
  readonly hasToggles: () => boolean;
  /** Root's figure once it has mounted, which bounds the tooltip. */
  readonly root: () => HTMLElement | null;
  /** Highlights a series through Root's attributes with no React render, or clears it with null. */
  readonly highlight: (key: string | null) => void;
  /**
   * Warns once per Root for each rule and subject, such as a column, a stack or a pair of Bars: a
   * data rule's production fallback, or a development hint.
   */
  readonly warnOnce: WarnOnce;
  /** Root's `data`, which the Table's extra columns read. */
  readonly rows: readonly ChartRow[];
  /** Root's `data-intro`, the entrance wipe origin. */
  readonly intro: ChartIntro | undefined;
  /**
   * Whether Root has an entrance: `data-intro` is not "none" and the reader allows motion. A mark
   * that draws while the entrance waits joins it, as `usePhase` tells.
   */
  readonly entrance: boolean;
  /** Root's `data-fade`, which dims the marks of past slots. */
  readonly fade: "past" | undefined;
  /** The change that produced the current model. */
  readonly update: ChartUpdate;
  /** Root's animation loop, which every moving mark draws through. */
  readonly motion: ChartMotion;
  /** The marks that follow the active slot. */
  readonly followers: ChartFollowers;
  /** The routes the series paths tween, which their dots, markers and active dots join. */
  readonly paths: ChartPaths;
  /** The bar tracks the active dots ride, which the tooltip's roof holds. */
  readonly riders: ChartRiders;
  /**
   * The x axis's `format` and tick generation, which Chart.XAxis records and Chart.SlotLabel reads:
   * it prints in the format by default and measures the ticks again when they change.
   */
  readonly axis: AxisRecord;
  /**
   * A Bar registers after it mounts, with its layout's frame, so Root can warn `bars-overlap` for
   * two loose Bars in one layout. The result unregisters it.
   */
  readonly registerBar: (key: string, grouped: boolean, layout: FrameOwner) => () => void;
  /** Whether a mounted Bar draws a config key, which a value follower marks before a line. */
  readonly drawsBar: (key: string) => boolean;
  /** A Bar registers its emphasized slots after it mounts, so the option speaks the word. */
  readonly registerEmphasis: (key: string, entry: EmphasisEntry) => () => void;
  /** A Panel registers after it mounts, in Panel order. The result unregisters it. */
  readonly registerPanel: (panel: PanelEntry) => () => void;
  /**
   * A plot part that draws in the default layout registers after it mounts, so Root's check of the
   * current tree finds one beside Panels. The result unregisters it.
   */
  readonly registerRootPart: (part: string) => () => void;
  /**
   * Places the span of the Panels' plots that Root's surface covers, from their current positions,
   * unless Root's commit placed it in this task. A Panel calls it after each of its commits, which
   * can move the plots without rendering Root.
   */
  readonly placeSpan: () => void;
  /**
   * The mounted Panels in Panel order, empty until they register. The server and a hydrating render
   * see none, and the render their registration triggers checks the Panel rules.
   */
  readonly panels: readonly PanelEntry[];
  /** The value domain each config key draws in, its Panel's or the default layout's. */
  readonly domains: ReadonlyMap<string, readonly [number, number]>;
  /**
   * The default layout's color rule over every config key, or null when it holds. A plot part
   * that draws in the default layout throws it, so a config whose Panels each keep one color
   * family renders.
   */
  readonly colorRule: ChartCompositionError | null;
};

/** One layout: the y domain, the config keys it covers, its frame and its reference labels. */
export type ChartLayoutContextValue = {
  /** "root" for Root's default layout, "panel" for a Panel's. */
  readonly kind: "root" | "panel";
  readonly keys: readonly string[];
  readonly y: ValueDomain;
  readonly baseline: "zero" | "none";
  /**
   * A token that names the layout's measured frame for its life. Every motion registration takes
   * it, so a resize of one Panel maps the running tweens of that Panel alone.
   */
  readonly owner: FrameOwner;
  /** The layout's reference labels, which stack against its own plot and no other. */
  readonly labels: ChartLabels;
  /** Registers the step a YAxis's own format prints, which the layout's domain leaves room for. */
  readonly registerAxisStep: RegisterAxisStep;
};

/**
 * Reads the enclosing cartesian Root.
 *
 * @param part - The calling part's display name, which the error names.
 * @returns The Root's context.
 * @throws {ChartCompositionError} `part-outside-root` when no `Chart.Root` encloses the part.
 */
export function useChartRoot(part: string): ChartRootContextValue {
  const value = use(ChartRootContext);
  if (value === null) {
    throw new ChartCompositionError(
      part,
      "part-outside-root",
      "must be used within Chart.Root. Wrap the chart's parts in Chart.Root, or in BarChart.Root, AreaChart.Root or LineChart.Root."
    );
  }
  return value;
}

/**
 * Reads the nearest layout, a Panel's or Root's default one.
 *
 * @param part - The calling part's display name.
 * @returns The layout.
 * @throws {ChartCompositionError} `part-outside-root` when no `Chart.Root` encloses the part.
 */
export function useChartLayout(part: string): ChartLayoutContextValue {
  useChartRoot(part);
  const layout = use(ChartLayoutContext);
  // Root provides the default layout around every part, so a part that found Root finds one.
  if (layout === null) throw new Error(`${part} found Chart.Root but no layout, which Root always provides.`);
  return layout;
}

/**
 * The error of a plot part directly under a Root with Panels.
 *
 * @param part - The part's display name.
 * @returns The `part-outside-panel` error.
 */
export function partOutsidePanel(part: string): ChartCompositionError {
  return new ChartCompositionError(
    part,
    "part-outside-panel",
    "sits directly under a Chart.Root that has Panels, so it has no y domain. Move it into the Chart.Panel whose series it draws."
  );
}

/**
 * Reads the layout a plot part draws in. A part in the default layout registers with Root, whose
 * check of the current tree throws `part-outside-panel` when Panels have registered beside it.
 *
 * @param part - The calling part's display name.
 * @returns The layout.
 * @throws {ChartCompositionError} `mixed-sentiment-categorical` when the default layout mixes
 *   color families.
 */
export function usePlotLayout(part: string): ChartLayoutContextValue {
  const { registerRootPart, colorRule } = useChartRoot(part);
  const layout = useChartLayout(part);
  const inRoot = layout.kind === "root";
  useLayoutEffect(() => (inRoot ? registerRootPart(part) : undefined), [inRoot, part, registerRootPart]);
  if (inRoot && colorRule !== null) throw colorRule;
  return layout;
}

/** What a part that draws one series reads: Root's context and its layout. */
export type SeriesPart = {
  readonly context: ChartRootContextValue;
  readonly layout: ChartLayoutContextValue;
};

/**
 * Opens a part that draws one series in the nearest layout. It reads Root, checks the key against
 * its config, reads the layout and checks the key against it.
 *
 * @param part - The calling part's display name.
 * @param dataKey - The config key the part draws.
 * @returns Root's context and the part's layout.
 * @throws {ChartCompositionError} `part-outside-root`, `unknown-key`, `series-not-in-panel`, or the
 *   default layout's color rule.
 */
export function useSeriesPart(part: string, dataKey: string): SeriesPart {
  const context = useChartRoot(part);
  assertKnownKey(part, context.config, dataKey);
  const layout = usePlotLayout(part);
  assertLayoutKey(part, layout, dataKey);
  return { context, layout };
}

/**
 * Checks that a mark inside a Panel draws one of the Panel's series.
 *
 * @param part - The calling part's display name.
 * @param layout - The mark's layout.
 * @param key - The config key the mark draws.
 * @throws {ChartCompositionError} `series-not-in-panel`, listing the Panel's series.
 */
export function assertLayoutKey(part: string, layout: ChartLayoutContextValue, key: string): void {
  if (layout.kind === "root" || layout.keys.includes(key)) return;
  const keys = layout.keys.map((name) => JSON.stringify(name)).join(", ");
  throw new ChartCompositionError(
    part,
    "series-not-in-panel",
    `draws ${JSON.stringify(key)}, which its Chart.Panel's series does not list. Add it to the Panel's series, or move the part to the Panel that lists it: ${keys}.`
  );
}
