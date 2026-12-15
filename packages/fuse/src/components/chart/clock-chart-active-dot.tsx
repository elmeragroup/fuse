"use client";

/**
 * The clock's ActiveDot, the dot on one series at the Root's follower angle, on the curve its Line or
 * Area draws. It moves with its series' tween and turns with the hand.
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import type { ReactElement } from "react";

import type { ChartMotion, MarkValues } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { ClockSeries } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { ownerSlot } from "@elmeragroup/fuse-core/components/chart/layout/clock-path";
import { viewBoxOf } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import type { PolarFollow } from "@elmeragroup/fuse-core/dom/chart/chart-polar-follow";
import {
  clockDotStretch,
  clockRadiusAt,
  risenFrame,
  writeClockDot,
} from "@elmeragroup/fuse-core/dom/chart/clock-chart-marks";
import type { RisenFrame } from "@elmeragroup/fuse-core/dom/chart/clock-chart-marks";

import { useChartFollower } from "./chart-followers";
import { usePolarCommit, usePolarMark } from "./chart-polar-motion";
import type { ChartLayerProps } from "./chart-types";
import { seriesCurve, useClockPlacement, useClockSeries } from "./clock-chart-part";

/**
 * Props for `ClockChart.ActiveDot`, a closed part.
 *
 * @public
 */
export type ClockChartActiveDotProps = ChartLayerProps & {
  /** The series the dot follows. */
  dataKey: string;
  /**
   * The dot's look. "ring" is hollow, "halo" sits in a faint halo, and "ping" sends a ring out from
   * the dot once a second.
   */
  variant?: "default" | "ring" | "halo" | "ping";
};

/**
 * What an active dot's writer reads: its series, whether a slot with a reading is active, and the
 * numbers it drew last.
 */
type DotLook = {
  readonly series: ClockSeries;
  readonly key: string;
  readonly motion: ChartMotion;
  readonly follow: PolarFollow;
  readonly active: { current: boolean };
  readonly drawn: { current: MarkValues | null };
  /**
   * The loop numbers read last, their entrance frame and its curve index, which the follower reads
   * at several angles a frame. Every loop write clears it, since the loop draws into the same lists
   * again.
   */
  readonly index: { current: RisenFrame | null };
};

/** The entrance frame of the loop's numbers and its curve index, built once per loop frame and curve. */
function frameOf(look: DotLook, raw: MarkValues): RisenFrame {
  const frame = risenFrame(look.index.current, raw, seriesCurve(look.motion, look.key), look.series.slots);
  look.index.current = frame;
  return frame;
}

/**
 * Places the dot on its series at the follower's angle in this frame's numbers, in the dial's own
 * units, so it lies on what its series draws and follows its tween. It shows only while a slot is
 * active and the series draws something at that angle.
 */
function placeDot(group: SVGGElement, look: DotLook, values: MarkValues): void {
  const angle = look.follow.shown();
  const radius =
    angle === null || !look.active.current
      ? null
      : clockRadiusAt(look.series.slots, frameOf(look, values), angle);
  writeClockDot(group, angle, radius);
}

/**
 * How far the dot moves per radian of turn at an angle, in outer radii, along its series' curve,
 * or null while no slot is active or the series draws nothing about the angle.
 */
function dotStretch(look: DotLook, angle: number): number | null {
  if (!look.active.current) return null;
  const values = look.drawn.current ?? look.series.rest;
  return clockDotStretch(
    (at) => clockRadiusAt(look.series.slots, frameOf(look, values), at),
    seriesCurve(look.motion, look.key),
    angle
  );
}

/** Draws the active dot in this loop frame's numbers, so it follows its series' tween. */
function drawActiveDot(group: SVGGElement, look: DotLook | null, values: MarkValues): void {
  if (look === null) return;
  look.drawn.current = values;
  look.index.current = null;
  placeDot(group, look, values);
}

/**
 * The dot on one series at the active slot. It sits on the curve its Line draws, or its Area's top
 * edge, at the Root's follower angle, so a step carries it along the curve with the hand, and it
 * moves with its series as the series tweens. A missing reading at the active slot shows no dot. It
 * paints its value's step of a threshold or a scale.
 *
 * @public
 */
export function ClockChartActiveDot({
  dataKey,
  variant = "default",
  className,
  style,
}: ClockChartActiveDotProps): ReactElement {
  const { polar, clock, series } = useClockSeries("ClockChart.ActiveDot", dataKey);
  const { kernel, box, motion } = polar;
  const { follow } = kernel;
  const dot = useRef<SVGGElement | null>(null);
  const active = useRef(false);
  const drawn = useRef<MarkValues | null>(null);
  const index = useRef<DotLook["index"]["current"]>(null);
  const look = useMemo(
    (): DotLook | null =>
      series === undefined ? null : { series, key: dataKey, motion, follow, active, drawn, index },
    [series, dataKey, motion, follow, active, drawn, index]
  );
  const { ref, place, node: anchor, drawn: drawnFrame } = usePolarMark(motion, drawActiveDot, look);
  const commit = usePolarCommit(polar.commit, anchor);
  useClockPlacement(clock, series, look, { commit, place, drawn: drawnFrame });
  useChartFollower("ClockChart.ActiveDot", (current: ActiveSlot) => {
    const group = dot.current;
    if (group === null || series === undefined || look === null) return;
    // A slot whose reading is missing draws no dot, though a connected series bridges a curve
    // across it, as the tooltip reports no reading there.
    const { states } = series.slots;
    active.current = current !== null && states[ownerSlot(states, current.slot)] === "reading";
    if (current !== null) {
      const step = series.steps?.[series.stepAt[current.slot] ?? 0]?.paint ?? series.paint;
      writeStyle(group, "--_dot", step);
    }
    placeDot(group, look, drawn.current ?? series.rest);
  });
  useLayoutEffect(() => {
    if (look === null) return undefined;
    const stop = follow.subscribe(() => {
      const group = dot.current;
      if (group !== null) placeDot(group, look, drawn.current ?? look.series.rest);
    });
    // The follower turns no faster than the pointer's pace carries the dot along its curve.
    const forget = follow.stretch((angle) => dotStretch(look, angle));
    return () => {
      stop();
      forget();
    };
  }, [follow, look]);
  return (
    <svg
      data-slot="clock-chart-active-dot"
      data-variant={variant}
      data-clock-series=""
      data-polar-layer=""
      data-polar-mark=""
      aria-hidden="true"
      focusable="false"
      viewBox={viewBoxOf(box)}
      className={className}
      style={{ "--chart-series": series?.index ?? 0, "--_base": series?.paint ?? "currentColor", ...style }}>
      <g
        ref={(element) => {
          dot.current = element;
          ref(element);
        }}
        data-follow="">
        {variant === "ping" ? <path data-slot="clock-chart-dot" data-part="ping" d="" /> : null}
        <path data-slot="clock-chart-dot" data-part="halo" d="" />
        <path data-slot="clock-chart-dot" data-part="dots" d="" />
      </g>
    </svg>
  );
}

Object.assign(ClockChartActiveDot, { displayName: "ClockChart.ActiveDot" });
