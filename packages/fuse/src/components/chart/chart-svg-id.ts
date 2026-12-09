"use client";

import { useId } from "react";

/**
 * A prefix for the ids a part gives its clip paths, masks and paint servers. SVG references read
 * the id inside `url()`, so the prefix keeps only characters an IRI fragment takes as they are.
 *
 * @param name - The part's own name, such as "chart-bar".
 * @returns A prefix unique to the part's instance.
 */
export function useSvgIdPrefix(name: string): string {
  return `${name}-${useId().replace(/[^\w-]/gu, "")}`;
}
