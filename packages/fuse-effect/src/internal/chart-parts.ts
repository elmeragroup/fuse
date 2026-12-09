import type { ChartCurve } from "@elmeragroup/fuse-core/components/chart/chart-types";
// The parts snapshot: what React Fuse's Root learns from its parts' registrations, read here from
// the descriptor attributes each part writes on its own element. `TrackFigure` scans the figure
// and reports the snapshot as data, the view reads it to draw, and `DrawPlot` reads it to move the
// marks. Each descriptor comes from its part's own options, so the scan reads what the view drew.
import type { BarMetrics } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { sameItems } from "@elmeragroup/fuse-core/components/chart/layout/same-items";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { readBarMetrics, sameMetrics } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import { isElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { ownedBy, ownPositioner } from "./chart-own";

/** The owner of a plot part outside every Panel. */
export const ROOT_OWNER = "root";

/**
 * The owner of the plot parts in one Panel. Its prefix keeps it apart from `ROOT_OWNER`, so a Panel
 * keyed `root` still owns its own parts.
 *
 * @param key - The Panel's key in `props.panels`.
 * @returns The Panel's owner.
 */
export const panelOwner = (key: string): string => `panel:${key}`;

/** The attribute that names a descriptor element's part. */
export const PART = "data-chart-desc";
/** The series key a part draws. */
export const KEY = "data-chart-key";
/** The owner a part draws in: `ROOT_OWNER`, or a Panel's `panelOwner`. */
export const OWNER = "data-chart-owner";
/** A grouped Bar's sub-band: its place and the group's count, space-separated. */
export const SUB = "data-chart-sub";
/** The slots a Bar emphasizes, space-separated. */
export const EMPHASIS = "data-chart-emphasis";
/** The word a Bar's emphasized option appends. */
export const EMPHASIS_LABEL = "data-chart-emphasis-label";
/** The curve a Line draws through its readings. */
export const CURVE = "data-chart-curve";

/** One Bar, as React Fuse's `registerBar` and `registerEmphasis` record it, with its spacing. */
export type BarPart = {
  readonly key: string;
  readonly owner: string;
  /** Its sub-band in its BarGroup, or null outside one. */
  readonly sub: { readonly index: number; readonly count: number } | null;
  /** The spacing it lays out with: its BarGroup's, or its own outside one. */
  readonly metrics: BarMetrics;
  readonly emphasis: readonly number[];
  readonly emphasisLabel: string | null;
};

/**
 * One Line, as React Fuse's `useSeriesPath` reads it: its series, its Panel, its curve and its
 * variant, whose look sets the width it strokes.
 */
export type LinePart = {
  readonly key: string;
  readonly owner: string;
  readonly curve: ChartCurve;
  readonly variant: string | null;
};

/** One Crosshair: its Panel and its look, which its descriptor key names. */
export type CrosshairPart = { readonly owner: string; readonly look: "line" | "band" };

/** What the figure holds. */
export type ChartParts = {
  /** Whether the scan has run, so the view tells a first render from a chart with no parts. */
  readonly scanned: boolean;
  readonly bars: readonly BarPart[];
  readonly lines: readonly LinePart[];
  /** Each Crosshair's Panel and look, in page order. */
  readonly crosshairs: readonly CrosshairPart[];
  /** How many LegendToggleGroups the figure holds. */
  readonly toggleGroups: number;
  /** The plot parts drawn outside every Panel, by name, for `part-outside-panel`. */
  readonly rootParts: readonly string[];
  /** The Panels drawn, by key, in page order. */
  readonly panels: readonly string[];
  /**
   * The number of the figure's own tooltip popup node, or null while the view draws none, so a
   * popup that comes, goes or is drawn as a new node draws again and the placement holds it.
   */
  readonly tooltip: number | null;
};

/** The snapshot before the first scan. */
export const NO_PARTS: ChartParts = {
  scanned: false,
  bars: [],
  lines: [],
  crosshairs: [],
  toggleGroups: 0,
  rootParts: [],
  panels: [],
  tooltip: null,
};

/** A number for each tooltip popup node a scan meets, the same for as long as the node lives. */
const nodeNumbers = new WeakMap<Element, number>();
let nodeCount = 0;

const nodeNumber = (element: Element) => {
  const known = nodeNumbers.get(element);
  if (known !== undefined) return known;
  nodeCount += 1;
  nodeNumbers.set(element, nodeCount);
  return nodeCount;
};

const sameBar = (a: BarPart, b: BarPart): boolean =>
  a.key === b.key &&
  a.owner === b.owner &&
  a.sub?.index === b.sub?.index &&
  a.sub?.count === b.sub?.count &&
  sameMetrics(a.metrics, b.metrics) &&
  sameItems(a.emphasis, b.emphasis) &&
  a.emphasisLabel === b.emphasisLabel;

/**
 * Whether two snapshots hold the same parts, so `TrackFigure` sends only a new one.
 *
 * @param a - One snapshot.
 * @param b - The other.
 * @returns Whether they are the same by value.
 */
export const sameParts = (a: ChartParts, b: ChartParts): boolean =>
  a === b ||
  (a.scanned === b.scanned &&
    a.tooltip === b.tooltip &&
    a.toggleGroups === b.toggleGroups &&
    sameItems(a.rootParts, b.rootParts) &&
    sameItems(a.panels, b.panels) &&
    a.crosshairs.length === b.crosshairs.length &&
    a.crosshairs.every((cross, index) => {
      const other = b.crosshairs[index];
      return other !== undefined && cross.owner === other.owner && cross.look === other.look;
    }) &&
    a.bars.length === b.bars.length &&
    a.bars.every((bar, index) => {
      const other = b.bars[index];
      return other !== undefined && sameBar(bar, other);
    }) &&
    a.lines.length === b.lines.length &&
    a.lines.every((line, index) => {
      const other = b.lines[index];
      return (
        other !== undefined &&
        line.key === other.key &&
        line.owner === other.owner &&
        line.curve === other.curve &&
        line.variant === other.variant
      );
    }));

/** Every curve a cartesian Line or Area draws. The other families take some of them. */
export const CHART_CURVES: readonly ChartCurve[] = [
  "linear",
  "monotone",
  "monotone-y",
  "natural",
  "step",
  "step-before",
  "step-after",
  "bump",
  "basis",
];

/**
 * A drawn mark's id, a JSON tuple of its kind, its owner and the keys that tell it apart from its
 * kind's other marks, such as its series. Keys that hold a `:` stay apart.
 *
 * @param parts - The kind, the owner, then the keys.
 * @returns The id.
 */
export const markId = (...parts: readonly string[]): string => JSON.stringify(parts);

/**
 * The curve a part's attribute names among the curves the part takes.
 *
 * @param curves - The curves the part takes.
 * @param text - The attribute's value.
 * @param fallback - The curve for a value that names none of them.
 * @returns The curve.
 */
export const curveIn = <C extends ChartCurve>(curves: readonly C[], text: string | null, fallback: C): C =>
  curves.find((curve) => curve === text) ?? fallback;

/** A Line's curve from its descriptor, `monotone` when it names none Fuse knows. */
const curveOf = (text: string | null): ChartCurve => curveIn(CHART_CURVES, text, "monotone");

/** The slots in a descriptor, or none. */
const slotsOf = (text: string | null): number[] =>
  text === null || text === "" ? [] : text.split(" ").map(Number).filter(Number.isFinite);

/**
 * Whether an element belongs to this figure's own chart: not a crossfade copy, and not inside a
 * nested chart's figure.
 */
const ownPart = (figure: Element, element: Element): boolean =>
  element.closest("[data-outgoing]") === null && ownedBy(figure, element);

/**
 * The figure's descriptor elements, in page order, without a nested chart's or a crossfade copy's.
 *
 * @param figure - The chart's figure.
 * @returns The elements.
 */
export const describedElements = (figure: Element): Element[] =>
  Array.from(figure.querySelectorAll(`[${PART}]`))
    .filter(isElement)
    .filter((element) => ownPart(figure, element));

/**
 * Reads the snapshot from the figure's descriptors, and each Bar's spacing from its BarGroup's
 * element, or from its own outside one, as React Fuse's Bar and BarGroup read it.
 *
 * @param figure - The chart's figure.
 * @returns The snapshot.
 */
export const scanParts = (figure: Element): ChartParts => {
  const bars: BarPart[] = [];
  const lines: LinePart[] = [];
  const crosshairs: CrosshairPart[] = [];
  const rootParts: string[] = [];
  const panels: string[] = [];
  let toggleGroups = 0;
  for (const element of describedElements(figure)) {
    const part = element.getAttribute(PART);
    const owner = element.getAttribute(OWNER) ?? ROOT_OWNER;
    const key = element.getAttribute(KEY) ?? "";
    if (part === "panel") panels.push(key);
    else if (part === "crosshair") crosshairs.push({ owner, look: key === "band" ? "band" : "line" });
    else if (part === "legend-toggle-group") toggleGroups += 1;
    else if (part === "line") {
      lines.push({
        key,
        owner,
        curve: curveOf(element.getAttribute(CURVE)),
        variant: element.getAttribute("data-variant"),
      });
      if (owner === ROOT_OWNER) rootParts.push("Chart.Line");
    } else if (part === "plot-part" && owner === ROOT_OWNER) rootParts.push(key);
    else if (part === "bar") {
      const [index, count] = slotsOf(element.getAttribute(SUB));
      const group = index === undefined ? null : element.parentElement?.closest(`[${PART}="bar-group"]`);
      bars.push({
        key,
        owner,
        sub: index === undefined || count === undefined ? null : { index, count },
        metrics: readBarMetrics(group ?? element),
        emphasis: slotsOf(element.getAttribute(EMPHASIS)),
        emphasisLabel: element.getAttribute(EMPHASIS_LABEL),
      });
      if (owner === ROOT_OWNER) rootParts.push("Chart.Bar");
    }
  }
  const popup = ownPositioner(figure)?.querySelector(partSelector("tooltip")) ?? null;
  return {
    scanned: true,
    bars,
    lines,
    crosshairs,
    toggleGroups,
    rootParts,
    panels,
    tooltip: popup === null ? null : nodeNumber(popup),
  };
};
