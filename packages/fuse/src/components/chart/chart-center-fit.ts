"use client";

/**
 * The fit guard of a polar center. The center's text never shrinks below
 * the 12 px floor: when its printed text reaches past the square inscribed in the hole, or comes
 * within 2 px of the hole's edge, as a two-line value filling the square does at its corners, the
 * center drops every line but the value, and when the value alone still reaches past, it drops the
 * value too, which the tooltip, the legend and the table still carry. It writes `data-fit` and
 * renders nothing.
 */
import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

import { watchCenterFit } from "@elmeragroup/fuse-core/dom/chart/chart-center-fit";

/**
 * Keeps a center's text fitted to its hole: before the first paint, and again whenever the hole or
 * any of its lines changes size, as a new value does.
 *
 * @returns The ref for the hole.
 */
export function useCenterFit(): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const hole = ref.current;
    if (hole === null) return undefined;
    return watchCenterFit(hole);
  }, []);
  return ref;
}
