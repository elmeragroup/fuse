"use client";

/** The measured ink of a polar layer's labels on their rays, which core's `watchInk` writes. */
import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

import { watchInk } from "@elmeragroup/fuse-core/dom/chart/chart-label-ink";

/**
 * Measures the labels in a layer and writes each one's ink, or its chip's box, again whenever any of
 * them changes size, as a web font that loads does. It renders nothing and commits nothing.
 *
 * @param by - `"ink"` for bare text, `"box"` for a label drawn on a chip.
 * @returns The ref for the layer.
 */
export function useLabelWidths(by: "ink" | "box" = "ink"): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const layer = ref.current;
    if (layer === null) return undefined;
    return watchInk(layer, by);
  });
  return ref;
}
