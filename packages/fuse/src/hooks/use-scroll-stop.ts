"use client";

import { useEffect, useRef, useState } from "react";

import { watchScrollStop } from "@elmeragroup/fuse-core/dom/scroll-stop";
import type { ScrollStopWatch } from "@elmeragroup/fuse-core/dom/scroll-stop";

/**
 * Whether a scrolling region overflows, for a region that takes a keyboard stop only while it does
 * (#1567). The region's ref is a callback, so a region that unmounts and mounts again, such as the
 * ListDetail pane across a layout change, is watched again. Each render remeasures too, since a
 * render can change a class on an ancestor that the watch does not see. The server and the first
 * client render report `false`, and the first measure after mount reports the answer.
 *
 * @returns The region's ref and whether it scrolls now.
 */
export function useScrollStop<T extends HTMLElement>(): readonly [(region: T | null) => void, boolean] {
  const [region, setRegion] = useState<T | null>(null);
  const [scrolls, setScrolls] = useState(false);
  const watch = useRef<ScrollStopWatch | null>(null);

  useEffect(() => {
    if (region === null) return;
    const running = watchScrollStop(region, setScrolls);
    watch.current = running;
    return () => {
      watch.current = null;
      running.stop();
    };
  }, [region]);

  useEffect(() => {
    watch.current?.remeasure();
  });

  return [setRegion, scrolls];
}
