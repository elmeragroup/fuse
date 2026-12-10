"use client";

/**
 * How a gauge part draws on its Root's frame. A part hands over its drawing once per layout, keyed
 * on the geometry it lays out from, so a new reading, which leaves the geometry as it is, never
 * registers a part again. The hook owns the registration and turns the loop's share into the offset
 * along the sweep every part draws at, and the part's first render reads the reading's rest from
 * it, so the server and a page with JavaScript off show the reading.
 */
import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import type { Sweep } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import type { GaugeDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";

import type { GaugeContextValue } from "./chart-gauge-context";

/**
 * Registers a part's drawing with its Root's frame for as long as the part shows the same layout.
 *
 * @param gauge - The Root's context.
 * @param ref - The node the part draws into.
 * @param source - What the part lays out from, its sweep among it, memoized so a new reading keeps
 *   it.
 * @param draw - The part's drawing for its node and layout.
 * @returns The reading's offset at rest when the part first rendered, which its markup draws at.
 */
export function useGaugePainter<T extends Element, L extends { readonly sweep: Sweep }>(
  gauge: GaugeContextValue,
  ref: RefObject<T | null>,
  source: L,
  draw: (node: T, source: L) => GaugeDrawing
): number {
  const { frame } = gauge;
  const latest = useRef(draw);
  useLayoutEffect(() => {
    latest.current = draw;
  });
  useLayoutEffect(() => {
    const node = ref.current;
    if (node === null) return undefined;
    const { layout, paint } = latest.current(node, source);
    const { sweep } = source;
    return frame.register({
      layout,
      paint:
        paint === undefined
          ? undefined
          : (share) => {
              paint(share * sweep.width);
            },
    });
  }, [frame, ref, source]);
  // React writes the part at the reading's rest once, and the frame writes it from then on, so a
  // commit never puts a sweep back to its rest.
  const [rest] = useState(() => gauge.model.rest * source.sweep.width);
  return rest;
}
