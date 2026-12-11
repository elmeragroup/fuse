"use client";

/** A stacked mark's seat for as long as it is mounted, among core's stack floors. */
import { useId, useLayoutEffect, useMemo } from "react";

import type { ChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { stackFloorsOf } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";
import type { StackSeat } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";

/**
 * A stacked mark's seat among the stack floors for as long as it is mounted, or null for a loose
 * series' mark. A mark that unmounts, or moves to another seat, leaves its stack, whose floors may
 * pass to another segment.
 *
 * @param motion - Root's loop.
 * @param stack - The series' stack, or undefined for a loose series.
 * @param series - The series' config key, which names the mark's spans.
 * @returns The seat, or null.
 */
export function useStackSeat(
  motion: ChartMotion,
  stack: string | undefined,
  series: string
): StackSeat | null {
  const mark = useId();
  const seat = useMemo(
    () => (stack === undefined ? null : { floors: stackFloorsOf(motion), mark, stack, series }),
    [motion, mark, stack, series]
  );
  useLayoutEffect(() => {
    if (seat === null) return undefined;
    return () => seat.floors.forget(seat.mark);
  }, [seat]);
  return seat;
}
