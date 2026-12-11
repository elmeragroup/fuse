"use client";

/**
 * Whether a chart's plot surface is in view, by fuse-core's `watchSurfaceInView`, as React state.
 */
import { useEffect, useState } from "react";

import { flushSync } from "react-dom";

import { watchSurfaceInView } from "@elmeragroup/fuse-core/dom/chart/chart-surface-in-view";

/**
 * Whether the chart's surface is in view, watched only while `watching` holds. Watching starts out
 * of view, and so the server render and the first client render agree.
 *
 * @param id - The Root's id, whose surface element is `${id}-surface`.
 * @param figure - The Root's figure once it has mounted.
 * @param watching - Whether to watch.
 * @returns Whether the surface is in view, or false while not watching.
 */
export function useSurfaceInView(id: string, figure: () => HTMLElement | null, watching: boolean): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!watching) return undefined;
    const root = figure();
    if (root === null) return undefined;
    const stop = watchSurfaceInView(root, id, (next, timing) => {
      if (timing === "now")
        flushSync(() => {
          setInView(next);
        });
      else setInView(next);
    });
    return () => {
      stop();
      setInView(false);
    };
  }, [id, figure, watching]);
  return watching && inView;
}
