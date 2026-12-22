"use client";

/** The series a legend toggle highlights, which the cartesian and the polar Root keep alike. */
import { useCallback, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";

/**
 * Root's legend highlight. The figure's style names the series by its index, so Root writes the
 * index again when the keys change.
 *
 * @param rootRef - The chart's figure.
 * @param keys - The keys a mark's series index counts, in order. A key outside them dims nothing.
 * @returns A function that highlights a key through Root's attributes with no React render, or
 *   clears the highlight with null. It keeps one identity for the Root's life.
 */
export function useLegendHighlight(
  rootRef: RefObject<HTMLElement | null>,
  keys: readonly string[]
): (key: string | null) => void {
  const highlighted = useRef<string | null>(null);
  const keysRef = useRef(keys);
  const highlight = useCallback(
    (key: string | null): void => {
      highlighted.current = key;
      const root = rootRef.current;
      if (root === null) return;
      const index = key === null ? -1 : keysRef.current.indexOf(key);
      writeAttribute(root, "data-highlight", index === -1 ? null : "");
      writeStyle(root, "--chart-highlight", index === -1 ? null : String(index));
    },
    [rootRef]
  );
  useLayoutEffect(() => {
    keysRef.current = keys;
    highlight(highlighted.current);
  }, [keys, highlight]);
  return highlight;
}
