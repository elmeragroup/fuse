import type { ReactElement } from "react";

import { tv } from "tailwind-variants";

const anatomyMarker = tv({
  // It sits in the gutter at the start of its part's row; the part's wrapper is `relative`, and
  // the demo leaves a 40px gutter at its start for the markers.
  base: "text-xs font-medium flex size-5.5 shrink-0 items-center justify-center rounded-full bg-info text-info-foreground",
  variants: {
    at: {
      top: "absolute -start-10 top-0",
      middle: "absolute -start-10 top-1/2 -translate-y-1/2",
      bottom: "absolute -start-10 bottom-0",
      // In the flow, after the part it numbers, such as a column header inside a table.
      inline: "ms-1.5 inline-flex align-middle",
    },
  },
  defaultVariants: {
    at: "top",
  },
});

type AnatomyMarkerProps = {
  /** The part's number in the list under the demo. */
  n: number;
  /** Which edge of the part's row the marker lines up with. */
  at?: "top" | "middle" | "bottom" | "inline";
};

/**
 * The numbered marker beside a part in an anatomy demo. It matches the numbered list under the
 * demo, and is decoration, hidden from assistive technology.
 */
export function AnatomyMarker({ n, at = "top" }: AnatomyMarkerProps): ReactElement {
  return (
    <span aria-hidden="true" className={anatomyMarker({ at })}>
      {n}
    </span>
  );
}
