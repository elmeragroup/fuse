"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReactElement } from "react";

import { followTourHighlight } from "@elmeragroup/fuse-core/dom/tour/tour-highlight";

/**
 * A box over the step's element: the lit hole of `Tour.Spotlight` or the outline of `Tour.Ring`. It
 * ignores the pointer and follows the element through core's `followTourHighlight`.
 */
export function TourHighlight({
  element,
  padding,
  slot,
  className,
}: {
  readonly element: Element | null;
  readonly padding: number;
  readonly slot: "tour-cutout" | "tour-ring";
  readonly className: string;
}): ReactElement {
  const ring = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ring.current;
    if (node === null) {
      return;
    }
    return followTourHighlight(node, element, padding);
  }, [element, padding]);
  return <div ref={ring} aria-hidden="true" data-slot={slot} className={className} />;
}
