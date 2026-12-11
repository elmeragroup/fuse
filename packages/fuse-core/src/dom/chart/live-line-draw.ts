/**
 * What a live line chart writes in each frame: the paths, the live dot, the badge's height, the
 * crosshair, the tooltip's place, the plot option's place and count, the grid lines and both axes'
 * labels. Each writer takes its part's elements and the frame, and writes the DOM directly, so a
 * frame renders nothing in either renderer. Both renderers' parts call them on every frame the clock
 * shows.
 */
import type { ValueFormat } from "../../components/chart/chart-types";
import { offsetAt } from "../../components/chart/format/time-format";
import { formatValue } from "../../components/chart/format/value-format";
import { labelBound } from "../../components/chart/layout/label-bound";
import { labelWidth } from "../../components/chart/layout/label-width";
import type { LiveFrame, LiveMode } from "../../components/chart/layout/live-clock";
import {
  edgeFade,
  finerTickSteps,
  liveAreaPath,
  liveLinePath,
  livePixel,
  liveValueTicks,
  liveY,
  tickStep,
  timeShare,
  timeTicks,
  walkRange,
} from "../../components/chart/layout/live-window";
import type { LiveGeometry, LiveLineChartCurve, LiveWindow } from "../../components/chart/layout/live-window";
import type { ChartPlot } from "../../components/chart/layout/plot-frame";
import { domainShare } from "../../components/chart/layout/tick-fit";
import { liveTimeText } from "../../components/chart/live-line-chart-text";
import type { LiveLineChartTimeFormat, LiveText } from "../../components/chart/live-line-chart-text";
import { LIVE_VALUE_TICKS } from "../../components/chart/live-line-sizer";
import { liveNamedIndex, livePlaceOf, liveReadoutOf } from "../../components/chart/live-line-store";
import type { LiveActive, LiveStore } from "../../components/chart/live-line-store";
import type { SupportedLocale } from "../../intl/supported-locale";
import { createTickList, writeAttribute, writeStyle } from "./chart-dom";
import type { AttributeNode, StyleNode, TickList } from "./chart-dom";

/**
 * A frame in the plot's pixels.
 *
 * @param frame - The frame.
 * @param plot - The measured plot.
 * @returns The frame's geometry.
 */
export function liveGeometryOf(frame: LiveFrame, plot: ChartPlot): LiveGeometry {
  return { width: plot.box.width, height: plot.box.height, window: frame.window, domain: frame.domain };
}

/** How far, in CSS pixels, a time tick fades in at the right edge and out at the left. */
const TICK_FADE_PX = 40;

/** The font size, in px, of the labels whose widths `labelWidth` estimates and `labelBound` bounds. */
export const LIVE_ESTIMATE_PX = 12;

/** How far, in CSS pixels, a value tick or grid line fades out at the plot's top and bottom edges. */
const VALUE_FADE_PX = 16;

/** The least room, in CSS pixels, between two time labels. */
const TICK_GAP_PX = 32;

/** The share of the plot's height a value tick's edge fade spans. */
function valueFade(geometry: LiveGeometry): number {
  return geometry.height <= 0 ? 1 : VALUE_FADE_PX / geometry.height;
}

/**
 * How opaque a value tick at a height draws. It fades over `VALUE_FADE_PX` at either edge, as a time
 * tick fades at the sides, so a tick the gliding domain carries past an edge leaves without a pop.
 */
function valueTickOpacity(geometry: LiveGeometry, y: number): number {
  return edgeFade(1 - y / geometry.height, valueFade(geometry));
}

/**
 * The value ticks a frame shows, at the step of the domain they come to rest in: the domain where
 * the glide ends under a live clock, and the shown domain under a paused or still one, which draws
 * no glide. A muted label falls under 4.5:1 below about 0.95 opacity, so a tick inside the resting
 * domain shows only if it rests opaque there. A tick beyond the resting domain leaves as the domain
 * contracts, and fades as it reaches the shown domain's edge. It joins only while it draws opaque,
 * so a tick left out at rest does not come back to leave, and once shown it stays. A tick left out
 * fades out as it leaves its list, while the frame still places it.
 *
 * @param shown - The ticks the part showed in the last frame.
 */
function frameValueTicks(
  frame: LiveFrame,
  geometry: LiveGeometry,
  mode: LiveMode,
  shown: readonly number[]
): number[] {
  const rest = mode === "live" ? frame.rest : frame.domain;
  const [low, high] = rest;
  const fade = valueFade(geometry);
  return liveValueTicks(rest, frame.domain, LIVE_VALUE_TICKS).filter((value) =>
    value < low || value > high
      ? shown.includes(value) || valueTickOpacity(geometry, liveY(geometry, value)) === 1
      : edgeFade(domainShare(rest, value), fade) === 1
  );
}

/**
 * The tick nearest the window's middle whose label fits, of the first step that has one. It tries
 * `step`, then each finer round step down to `finest`.
 *
 * @param step - The step to try first, in milliseconds.
 * @param finest - The finest step to try, in milliseconds.
 * @param fits - Whether a tick's label at a step, centered on it, fits inside the plot.
 */
function centerTick(
  window: LiveWindow,
  offset: number,
  step: number,
  finest: number,
  fits: (step: number) => (time: number) => boolean
): { readonly step: number; readonly time: number } | undefined {
  const off = (time: number) => Math.abs(timeShare(window, time) - 0.5);
  for (const candidate of [step, ...finerTickSteps(step).filter((finer) => finer >= finest)]) {
    const fitting = timeTicks(window, candidate, offset).filter(fits(candidate));
    if (fitting.length > 0) {
      return { step: candidate, time: fitting.reduce((best, time) => (off(time) < off(best) ? time : best)) };
    }
  }
  return undefined;
}

/** An estimate of the widest label a time tick of each format prints at 12 px. */
export type LiveTimeLabelWidths = { readonly seconds: number; readonly minutes: number };

/**
 * An estimate of the widest label a time tick of each format prints at 12 px, which, scaled to the
 * axis's font size, sets how many ticks fit.
 *
 * @param text - Root's words.
 * @param format - The axis's own format, or undefined for the presets.
 * @returns The widths.
 */
export function liveTimeLabelWidths(
  text: LiveText,
  format: LiveLineChartTimeFormat | undefined
): LiveTimeLabelWidths {
  const sample = Date.UTC(2026, 9, 16, 22, 58, 58);
  const width = (preset: LiveLineChartTimeFormat) =>
    labelWidth(liveTimeText(text, sample, "tick", format ?? preset).text);
  return { seconds: width("time-seconds"), minutes: width("time") };
}

/**
 * The finest round step whose labels, each estimate scaled from 12 px, fit a time axis with 32 px
 * between them. Under a minute it is the seconds labels' step, and otherwise the minute labels'
 * step, no finer than `floor`.
 *
 * @param scale - The axis's font size over 12 px.
 * @param floor - The finest step the minute labels may take, in milliseconds.
 */
function labelStep(
  duration: number,
  width: number,
  widths: LiveTimeLabelWidths,
  scale: number,
  floor: number
): number {
  const room = (label: number) => Math.floor(width / (label * scale + TICK_GAP_PX));
  const seconds = tickStep(duration, room(widths.seconds));
  return seconds < 60_000 ? seconds : Math.max(floor, tickStep(duration, room(widths.minutes)));
}

/** An axis's labels and what they print in, so a change of either makes every label again. */
type Labels<TFormat> = {
  readonly list: TickList;
  readonly locale: SupportedLocale;
  readonly timeZone: string;
  readonly format: TFormat;
};

/**
 * An axis's labels under a parent for a locale, a zone and a format. It keeps the labels it has
 * while they print the same, and otherwise makes a new list and drops the old one's labels.
 */
function labelsFor<TFormat>(
  held: Labels<TFormat> | null,
  parent: Element,
  locale: SupportedLocale,
  timeZone: string,
  format: TFormat,
  text: (key: number) => string,
  slot: string
): Labels<TFormat> {
  if (held?.locale === locale && held.timeZone === timeZone && held.format === format) return held;
  held?.list.clear();
  const list = createTickList(parent, (key) => {
    const label = parent.ownerDocument.createElement("span");
    label.setAttribute("data-slot", slot);
    label.textContent = text(key);
    return label;
  });
  return { list, locale, timeZone, format };
}

/** Draws one frame of a part that keeps its own state between frames. */
export type LiveFrameWriter<TOptions> = (frame: LiveFrame, geometry: LiveGeometry, options: TOptions) => void;

/**
 * The grid's frame writer: a horizontal hairline at each value tick, made and dropped under the
 * layer as the ticks change, each faded at the plot's top and bottom edges.
 *
 * @param layer - The grid's `svg`.
 * @returns The writer, which takes Root's clock mode.
 */
export function createLiveGrid(layer: Element): LiveFrameWriter<LiveMode> {
  const lines = createTickList(layer, () => {
    const line = layer.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("data-slot", "chart-grid-line");
    line.setAttribute("data-axis", "value");
    return line;
  });
  let shown: readonly number[] = [];
  return (frame, geometry, mode) => {
    shown = frameValueTicks(frame, geometry, mode, shown);
    // Every mounted line, a leaving one included, takes its place in this frame from its value.
    for (const [value, line] of lines.sync(shown)) {
      const y = liveY(geometry, value);
      writeAttribute(line, "x1", 0);
      writeAttribute(line, "x2", geometry.width);
      writeAttribute(line, "y1", y);
      writeAttribute(line, "y2", y);
      writeStyle(line, "opacity", String(valueTickOpacity(geometry, y)));
    }
  };
}

/** What the value axis prints its labels in. */
export type LiveValueAxisOptions = {
  readonly mode: LiveMode;
  readonly locale: SupportedLocale;
  readonly timeZone: string;
  readonly format: ValueFormat;
};

/**
 * The value axis's frame writer: a label at each value tick, centered on its height by a
 * translation and faded at the plot's top and bottom edges.
 *
 * @param node - The element that holds the labels.
 * @returns The writer.
 */
export function createLiveValueAxis(node: Element): LiveFrameWriter<LiveValueAxisOptions> {
  let labels: Labels<ValueFormat> | null = null;
  let shown: readonly number[] = [];
  return (frame, geometry, { mode, locale, timeZone, format }) => {
    labels = labelsFor(
      labels,
      node,
      locale,
      timeZone,
      format,
      (value) => formatValue(locale, value, format, "tick").text,
      "chart-y-tick"
    );
    shown = frameValueTicks(frame, geometry, mode, shown);
    // Every mounted label, a leaving one included, takes its place in this frame from its value,
    // centered on its height by a translation, so a frame lays nothing out.
    for (const [value, label] of labels.list.sync(shown)) {
      const y = liveY(geometry, value);
      writeStyle(label, "translate", `0 calc(${livePixel(y)}px - 50%)`);
      writeStyle(label, "opacity", String(valueTickOpacity(geometry, y)));
    }
  };
}

/** What the time axis prints its labels in, and how large. */
export type LiveTimeAxisOptions = {
  readonly mode: LiveMode;
  readonly text: LiveText;
  /** The axis's own format, or undefined for the presets its step picks. */
  readonly format: LiveLineChartTimeFormat | undefined;
  readonly widths: LiveTimeLabelWidths;
  /** The axis's font size over 12 px. */
  readonly scale: number;
};

/**
 * The time axis's frame writer: a label at each round time of the finest step whose labels fit,
 * placed by its share of the window and faded at either side. While the window holds still it leaves
 * out a tick inside either fade or whose label would cross the plot's edge, and when that leaves
 * none it keeps the one nearest the middle whose label fits, of the step or a finer one.
 *
 * @param node - The axis element, which holds the labels.
 * @returns The writer.
 */
export function createLiveTimeAxis(node: Element): LiveFrameWriter<LiveTimeAxisOptions> {
  let labels: Labels<LiveLineChartTimeFormat> | null = null;
  return (frame, geometry, { mode, text, format, widths, scale }) => {
    if (geometry.width <= 0) return;
    // The minute labels are shorter, so they may fit a finer step, but never one under a minute,
    // which prints seconds labels the minute estimate did not size.
    const step = labelStep(frame.feed.duration, geometry.width, widths, scale, 60_000);
    // A step that crosses a minute changes the labels' format, which makes every label again.
    const formatOf = (spacing: number): LiveLineChartTimeFormat =>
      format ?? (spacing < 60_000 ? "time-seconds" : "time");
    const tickText = (preset: LiveLineChartTimeFormat) => (time: number) =>
      liveTimeText(text, time, "tick", preset).text;
    // Whether a tick's label in a step's format, centered on it at the axis's font size in any
    // common sans, stays inside the plot.
    const fits = (spacing: number) => {
      const label = tickText(formatOf(spacing));
      return (time: number) => {
        const share = timeShare(frame.window, time);
        return (labelBound(label(time)) * scale) / 2 <= geometry.width * Math.min(share, 1 - share);
      };
    };
    const fade = TICK_FADE_PX / geometry.width;
    const offset = offsetAt(frame.window.end, text.timeZone);
    const all = timeTicks(frame.window, step, offset);
    // A tick in a window that stays put rests where it is, so the axis leaves out one that would
    // rest partly faded or whose label would cross the plot's edge. When that leaves no tick, it
    // keeps the one nearest the middle whose label fits, opaque: of the step's ticks first, then
    // of the finer steps down to the one 12 px labels would take, each in its own format, so a
    // larger font size leaves no still axis blank that 12 px labels would mark.
    const stays = mode !== "live" || frame.holds;
    const resting = stays
      ? all.filter((time) => edgeFade(timeShare(frame.window, time), fade) === 1).filter(fits(step))
      : all;
    const kept =
      stays && resting.length === 0
        ? centerTick(
            frame.window,
            offset,
            step,
            // The step 12 px labels take, before the minute floor, as the axis picked it before it
            // read the font size.
            labelStep(frame.feed.duration, geometry.width, widths, 1, 0),
            fits
          )
        : undefined;
    const preset = formatOf(kept?.step ?? step);
    const ticks = kept === undefined ? resting : [kept.time];
    labels = labelsFor(labels, node, text.locale, text.timeZone, preset, tickText(preset), "chart-x-tick");
    for (const [time, label] of labels.list.sync(ticks)) {
      const share = timeShare(frame.window, time);
      writeStyle(label, "--chart-at", String(share));
      writeStyle(label, "opacity", String(time === kept?.time ? 1 : edgeFade(share, fade)));
    }
  };
}

/**
 * Marks a layer `data-intro="fade"` while it draws something, so its first drawing after none fades
 * in on the update tokens rather than replacing the loader in one frame. Reduced motion draws it at
 * once.
 */
function markDrawn(layer: AttributeNode | null, drawn: boolean): void {
  if (layer !== null) writeAttribute(layer, "data-intro", drawn ? "fade" : null);
}

/**
 * Writes the Line's or the Area's path through a frame's vertices.
 *
 * @param layer - The part's `svg`, which takes `data-intro` while it draws.
 * @param path - The path element.
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 * @param curve - The part's curve.
 * @param kind - `"line"` for the Line's stroke, `"area"` for the fill down to the plot's bottom edge.
 */
export function drawLivePath(
  layer: AttributeNode | null,
  path: AttributeNode,
  frame: LiveFrame,
  geometry: LiveGeometry,
  curve: LiveLineChartCurve,
  kind: "line" | "area"
): void {
  const d = (kind === "line" ? liveLinePath : liveAreaPath)(geometry, frame.vertices, curve);
  writeAttribute(path, "d", d);
  markDrawn(layer, d !== "");
}

/**
 * Moves the live dot to the right edge at the latest value, or hides it with no value.
 *
 * @param layer - The part's `svg`.
 * @param group - The dot's group.
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 */
export function drawLiveDot(
  layer: AttributeNode | null,
  group: AttributeNode,
  frame: LiveFrame,
  geometry: LiveGeometry
): void {
  const { tip } = frame;
  writeAttribute(group, "data-hidden", tip === null ? "" : null);
  markDrawn(layer, tip !== null);
  if (tip !== null) {
    writeAttribute(
      group,
      "transform",
      `translate(${livePixel(geometry.width)} ${livePixel(liveY(geometry, tip))})`
    );
  }
}

/**
 * Centers the badge's pill on the live dot's height by a translation, so a frame lays nothing out.
 *
 * @param pill - The pill.
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 */
export function drawLiveBadge(pill: StyleNode, frame: LiveFrame, geometry: LiveGeometry): void {
  if (frame.tip === null) return;
  writeStyle(pill, "translate", `0 calc(${livePixel(liveY(geometry, frame.tip))}px - 50%)`);
}

/** The crosshair's elements. */
export type LiveCrosshairNodes = {
  readonly group: AttributeNode;
  readonly rule: AttributeNode;
  readonly ring: AttributeNode;
};

/**
 * Moves the crosshair's rule and ring to the readout's place, or hides them with none. The rule
 * moves along x only and always spans the plot, and the ring hides past either end of the line.
 *
 * @param nodes - The crosshair's group, rule and ring.
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 * @param store - Root's store.
 */
export function drawLiveCrosshair(
  { group, rule, ring }: LiveCrosshairNodes,
  frame: LiveFrame,
  geometry: LiveGeometry,
  store: LiveStore
): void {
  const at = liveReadoutOf(frame, geometry, store);
  writeAttribute(group, "data-hidden", at === null ? "" : null);
  if (at === null) return;
  writeAttribute(rule, "transform", `translate(${livePixel(at.x)} 0)`);
  writeAttribute(rule, "y2", geometry.height);
  // Where the pointer stands past either end of the line, the ring has no line to sit on.
  writeAttribute(ring, "data-hidden", at.y === null ? "" : null);
  if (at.y !== null) writeAttribute(ring, "transform", `translate(${livePixel(at.x)} ${livePixel(at.y)})`);
}

/**
 * Centers the tooltip's popup on the crosshair inside the plot, its container, and zooms it from the
 * crosshair's x at its bottom edge. Both are its own properties, so no descendant restyles as it
 * moves.
 *
 * @param popup - The popup.
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 * @param store - Root's store.
 */
export function drawLiveTooltip(
  popup: StyleNode,
  frame: LiveFrame,
  geometry: LiveGeometry,
  store: LiveStore
): void {
  const at = liveReadoutOf(frame, geometry, store);
  if (at === null) return;
  const x = `${livePixel(at.x)}px`;
  const left = `clamp(0px, calc(${x} - 50%), calc(100cqw - 100%))`;
  writeStyle(popup, "translate", `${left} 0`);
  writeStyle(popup, "transform-origin", `calc(${x} - ${left}) 100%`);
}

/**
 * Writes the plot option's place and count: it sits over the reading it names, a 24 px target where
 * a touch reader's double tap lands, moved from the plot's middle by a translation so a frame lays
 * nothing out, and counts the readings the walk can reach.
 *
 * @param option - The current option.
 * @param frame - The frame.
 * @param geometry - The frame in the plot's pixels.
 * @param active - The active reading.
 */
export function drawLiveOption(
  option: AttributeNode & StyleNode,
  frame: LiveFrame,
  geometry: LiveGeometry,
  active: LiveActive | null
): void {
  const { points } = frame.feed;
  const named = liveNamedIndex(points, active);
  // The option counts the readings the keys can reach, as the walk does.
  const { first, end } = walkRange(points, frame.span);
  writeAttribute(option, "aria-posinset", named - first + 1);
  writeAttribute(option, "aria-setsize", end - first);
  const place = livePlaceOf(frame, geometry, points[named]?.time ?? Number.NaN);
  const offset =
    place === null
      ? null
      : `${livePixel(place.x - geometry.width / 2)}px ${livePixel(place.y - geometry.height / 2)}px`;
  writeStyle(option, "translate", offset);
}
