// A clock's marks on the polar Root's loop, as React Fuse's `ClockChart.Line`, `Area`, `Column`,
// `Dots`, `Marker`, `ActiveDot` and `Scrubber` bind them. Each series layer is a mark of its own
// whose numbers are a progress and each slot's start and end angle, base radius and tip: the
// entrance opens a clockwise wedge and raises each slot from its base, new data moves every number,
// and a change of slot count pairs the slots by their wall clock offsets so the dial turns. The
// ActiveDot and the Scrubber turn on the Root's angle follower.
import { BAR_GLOW, PATH_GLOW } from "@elmeragroup/fuse-core/components/chart/chart-glow";
import type { MarkValues } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { ClockDrawing, ClockSeries } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { ChartCurve } from "@elmeragroup/fuse-core/components/chart/chart-types";
import {
  areaPaths,
  dotGroups,
  linePaths,
  markerMoving,
  pairedFrom,
  rimColumns,
  wedgeFloorSpans,
  wedgeGroups,
} from "@elmeragroup/fuse-core/components/chart/clock-chart-part";
import { entranceFrame, ownerSlot } from "@elmeragroup/fuse-core/components/chart/layout/clock-path";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { stackFloorsOf } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";
import type { StackSeat } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";
import {
  clockDotStretch,
  clockRadiusAt,
  retuneGlow,
  risenFrame,
  writeClockDot,
  writeGroups,
  writeParts,
  writeReveal,
} from "@elmeragroup/fuse-core/dom/chart/clock-chart-marks";
import type { RisenFrame } from "@elmeragroup/fuse-core/dom/chart/clock-chart-marks";
import { isSVGElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { ownedBy } from "./chart-own";
import { CHART_CURVES, curveIn } from "./chart-parts";
import type { PolarHost, PolarMarks } from "./polar-draw";
import { POLAR_SERIES_KEY } from "./polar-model";
import type { PolarEmphasis } from "./polar-model";

/** The private attribute that names the slots a Marker marks, which the runtime reads. */
export const CLOCK_SLOTS = "data-chart-slots";

/** The private attribute that names the curve a Line or an Area draws, which an ActiveDot follows. */
export const CLOCK_CURVE = "data-chart-curve";

/** The private attributes that name the slots a Column emphasizes and the word their options append. */
export const CLOCK_EMPHASIS = "data-chart-emphasis";
export const CLOCK_EMPHASIS_LABEL = "data-chart-emphasis-label";

/** The private attributes whose change draws a clock layer again. */
export const CLOCK_ATTRIBUTES = [CLOCK_SLOTS, CLOCK_CURVE, CLOCK_EMPHASIS, CLOCK_EMPHASIS_LABEL];

/**
 * A list of slots as an attribute's text.
 *
 * @param slots - The slots.
 * @returns The text.
 */
export const slotsText = (slots: readonly number[]): string => slots.join(" ");

/** The slots an attribute's text names. */
const slotsOf = (text: string | null): number[] | null =>
  text === null
    ? null
    : text
        .split(" ")
        .filter((part) => part !== "")
        .map(Number);

/** The curve a layer names, or the default for one that names none. */
const curveOf = (text: string | null): ChartCurve => curveIn(CHART_CURVES, text, "monotone");

const LAYER = "[data-clock-series]";
const SCRUBBER = '[data-slot="clock-chart-scrubber"] > [data-part="hand"]';
const COLUMN = `[data-slot="clock-chart-column"][${CLOCK_EMPHASIS}]`;
const LABELS = '[data-slot="clock-chart-value-labels"]';

/** The kind of mark a layer draws, by its slot. */
const KINDS = new Map<string, Kind>([
  ["clock-chart-line", "line"],
  ["clock-chart-area", "area"],
  ["clock-chart-column", "column"],
  ["clock-chart-dots", "dots"],
  ["clock-chart-marker", "dots"],
  ["clock-chart-active-dot", "dot"],
]);

type Kind = "line" | "area" | "column" | "dots" | "dot";

/**
 * The slots each clock Column in a figure emphasizes, by its series, which the options name.
 *
 * @param frame - The Root's frame.
 * @param figure - The Root's figure.
 * @returns The emphasis.
 */
export const emphasisOf = (frame: Element, figure: Element): PolarEmphasis => {
  const emphasis: Record<string, PolarEmphasis[string]> = {};
  for (const column of frame.querySelectorAll(COLUMN)) {
    const key = column.getAttribute(POLAR_SERIES_KEY);
    if (key === null || !ownedBy(figure, column)) continue;
    emphasis[key] = {
      slots: slotsOf(column.getAttribute(CLOCK_EMPHASIS)) ?? [],
      label: column.getAttribute(CLOCK_EMPHASIS_LABEL) ?? undefined,
    };
  }
  return emphasis;
};

/** One series layer the marks track: its drawing group, what it draws and the numbers it drew last. */
type Layer = {
  readonly id: string;
  readonly svg: SVGElement;
  readonly group: SVGElement;
  readonly kind: Kind;
  series: ClockSeries;
  clock: ClockDrawing;
  curve: ChartCurve;
  /** A Marker's slots, or null for every reading. */
  only: ReadonlySet<number> | null;
  emphasized: ReadonlySet<number>;
  /** The slot pairs it placed last, whose count change turns the dial. */
  pairs: readonly string[] | null;
  drawn: MarkValues | null;
  /** An ActiveDot's risen frame, which the follower reads at several angles a frame. */
  risen: RisenFrame | null;
  seat: StackSeat | null;
  /** Whether an ActiveDot's active slot holds a reading. */
  active: boolean;
  forgetStretch: () => void;
};

/**
 * Binds a Root's clock marks: every series layer the parts draw, its active dots and its Scrubbers.
 *
 * @param host - The Root's loop, figure, frame, follower and dial measure.
 * @returns The marks.
 */
export const clockMarks = (host: PolarHost): PolarMarks => {
  const { motion, figure, frame, follow } = host;
  const layers = new Map<Element, Layer>();
  let active: number | null = null;
  let count = 0;

  const owned = (node: Element) => ownedBy(figure, node);

  /** The curve a series' ActiveDot follows: its Line's, else its Area's top edge, or null. */
  const seriesCurve = (key: string): ChartCurve | null => {
    let area: ChartCurve | null = null;
    for (const layer of layers.values()) {
      if (layer.series.key !== key) continue;
      if (layer.kind === "line") return layer.curve;
      if (layer.kind === "area") area ??= layer.curve;
    }
    return area;
  };

  const frameOf = (layer: Layer, values: MarkValues): RisenFrame => {
    layer.risen = risenFrame(layer.risen, values, seriesCurve(layer.series.key), layer.series.slots);
    return layer.risen;
  };

  /**
   * Whether an ActiveDot shows at the active slot, and the paint of its reading's step there. A slot
   * whose reading is missing draws no dot, though a connected series bridges a curve across it, as
   * the tooltip reports no reading there.
   */
  const showDot = (layer: Layer) => {
    const { series } = layer;
    const { states } = series.slots;
    layer.active = active !== null && states[ownerSlot(states, active)] === "reading";
    if (active !== null)
      writeStyle(layer.group, "--_dot", series.steps?.[series.stepAt[active] ?? 0]?.paint ?? series.paint);
  };

  /** Places an ActiveDot on its series at the follower's angle in these numbers. */
  const placeDot = (layer: Layer, values: MarkValues) => {
    const angle = follow.shown();
    const radius =
      angle === null || !layer.active
        ? null
        : clockRadiusAt(layer.series.slots, frameOf(layer, values), angle);
    writeClockDot(layer.group, angle, radius);
  };

  /** The ValueLabels that name a Marker's series and slots, which hide while its dots move. */
  const labelsOf = (layer: Layer): Element[] =>
    [...frame.querySelectorAll(LABELS)].filter(
      (labels) =>
        owned(labels) &&
        labels.getAttribute(POLAR_SERIES_KEY) === layer.series.key &&
        labels.getAttribute(CLOCK_SLOTS) === layer.svg.getAttribute(CLOCK_SLOTS)
    );

  /** Writes a frame of a layer's numbers. */
  const write = (layer: Layer, values: MarkValues) => {
    layer.drawn = values;
    const { group, series, clock } = layer;
    if (layer.kind === "dot") {
      layer.risen = null;
      placeDot(layer, values);
      return;
    }
    const risen = entranceFrame(values);
    if (layer.kind === "line") writeParts(group, linePaths(risen.values, series.slots, layer.curve));
    else if (layer.kind === "area")
      writeParts(group, areaPaths(risen.values, series.slots, layer.curve, rimColumns(host.measure())));
    else if (layer.kind === "dots") {
      writeGroups(group, dotGroups(series, clock, layer.only, risen.values));
      if (layer.only !== null) {
        const moving = markerMoving(series, layer.only, risen) ? "" : null;
        for (const labels of labelsOf(layer)) writeAttribute(labels, "data-moving", moving);
      }
    } else {
      const measure = host.measure();
      const wedges = (keeps: ReadonlyMap<number, boolean> | null) => {
        writeGroups(group, wedgeGroups(series, clock, risen.values, measure, layer.emphasized, keeps));
        writeReveal(group, risen.reveal);
      };
      const { seat } = layer;
      if (seat === null) wedges(null);
      else {
        const { axis, spans } = wedgeFloorSpans(series, risen.values, measure);
        seat.floors.draw(seat.mark, seat.stack, spans, axis, (kept) => {
          wedges(new Map(spans.map((span, index) => [span.from, kept[index] === 1])));
        });
      }
      return;
    }
    writeReveal(group, risen.reveal);
  };

  /** Shows each Scrubber while a slot is active and turns it to the follower's angle. */
  const paintScrubbers = () => {
    const shown = follow.shown();
    for (const hand of frame.querySelectorAll(SCRUBBER)) {
      if (!owned(hand)) continue;
      writeAttribute(hand, "data-shown", active === null || count === 0 ? null : "");
      if (shown === null || !isSVGElement(hand)) continue;
      // The follower's angle is the slot's middle, so the band, drawn from 0°, turns half a slot less.
      const band = hand.parentElement?.getAttribute("data-variant") === "band" && count > 0;
      writeStyle(hand, "rotate", `${String(shown - (band ? 180 / count : 0))}deg`);
    }
  };

  const unfollow = follow.subscribe(() => {
    paintScrubbers();
    for (const layer of layers.values())
      if (layer.kind === "dot") placeDot(layer, layer.drawn ?? layer.series.rest);
  });

  /** Drops a layer from the loop, its stack and the follower. */
  const forget = (layer: Layer) => {
    motion.forget(layer.id);
    layer.forgetStretch();
    if (layer.seat !== null) layer.seat.floors.forget(layer.seat.mark);
  };

  return {
    place: (commit) => {
      const { polar } = commit;
      const clock = polar.drawing.kind === "clock" ? polar.drawing.clock : null;
      count = clock?.count ?? 0;
      const seen = new Set<Element>();
      if (clock !== null) {
        for (const node of frame.querySelectorAll(LAYER)) {
          if (!owned(node) || !isSVGElement(node)) continue;
          const group = node.querySelector(":scope > g");
          const kind = KINDS.get(node.getAttribute("data-slot") ?? "");
          const series = clock.series.find(({ key }) => key === node.getAttribute(POLAR_SERIES_KEY));
          if (!isSVGElement(group) || kind === undefined || series === undefined) continue;
          seen.add(group);
          let layer = layers.get(group);
          if (layer === undefined) {
            const made: Layer = {
              id: host.idOf(group),
              svg: node,
              group,
              kind,
              series,
              clock,
              curve: "monotone",
              only: null,
              emphasized: new Set(),
              pairs: null,
              drawn: null,
              risen: null,
              seat: null,
              active: false,
              forgetStretch: () => undefined,
            };
            // The follower turns no faster than the pointer's pace carries the dot along its curve.
            if (kind === "dot")
              made.forgetStretch = follow.stretch((angle) =>
                made.active
                  ? clockDotStretch(
                      (at) =>
                        clockRadiusAt(made.series.slots, frameOf(made, made.drawn ?? made.series.rest), at),
                      seriesCurve(made.series.key),
                      angle
                    )
                  : null
              );
            layers.set(group, made);
            layer = made;
          }
          const tracked = layer;
          tracked.series = series;
          tracked.clock = clock;
          // A dot that mounts, or names another series, under a held slot shows there at once.
          if (kind === "dot") showDot(tracked);
          tracked.curve = curveOf(node.getAttribute(CLOCK_CURVE));
          const slots = slotsOf(node.getAttribute(CLOCK_SLOTS));
          tracked.only = slots === null ? null : new Set(slots);
          tracked.emphasized = new Set(slotsOf(node.getAttribute(CLOCK_EMPHASIS)) ?? []);
          const stack = kind === "column" ? series.stack : undefined;
          if (tracked.seat !== null && tracked.seat.stack !== stack) {
            tracked.seat.floors.forget(tracked.seat.mark);
            tracked.seat = null;
          }
          if (stack !== undefined && tracked.seat === null)
            tracked.seat = { floors: stackFloorsOf(motion), mark: tracked.id, stack, series: series.key };
          // A change of slot count pairs the old slots with the new by their wall clock offsets, from
          // what the mark draws, mid-tween too, so its first frame never jumps.
          const previous = tracked.pairs;
          tracked.pairs = clock.pairs;
          const via =
            previous !== null && previous.length !== clock.pairs.length
              ? {
                  from: pairedFrom(
                    { pairs: previous, values: motion.drawn(tracked.id) ?? series.rest },
                    clock.pairs
                  ),
                  to: series.rest,
                }
              : undefined;
          const from = series.rest.slice();
          from[0] = 0;
          motion.place(
            tracked.id,
            series.rest,
            (values) => write(tracked, values),
            commit.placement(group, series.index, from, via)
          );
        }
      }
      for (const [group, layer] of layers)
        if (!seen.has(group)) {
          forget(layer);
          layers.delete(group);
        }
      paintScrubbers();
    },
    paint: (next) => {
      active = next;
      paintScrubbers();
      for (const layer of layers.values()) {
        if (layer.kind !== "dot") continue;
        showDot(layer);
        placeDot(layer, layer.drawn ?? layer.series.rest);
      }
    },
    resize: () => {
      const { scale } = host.measure();
      for (const layer of layers.values()) {
        // A value glow blurs in the dial's units, so its blur follows the dial's drawn size.
        retuneGlow(layer.svg, scale, layer.kind === "column" ? BAR_GLOW : PATH_GLOW);
        // A Column's pad and floor and an Area's hatch read the dial's pixels.
        if ((layer.kind === "column" || layer.kind === "area") && layer.drawn !== null)
          write(layer, layer.drawn);
      }
    },
    dispose: () => {
      unfollow();
      for (const layer of layers.values()) forget(layer);
      layers.clear();
    },
  };
};
