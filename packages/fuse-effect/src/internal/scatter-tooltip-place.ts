// Where a scatter tooltip's popup rests, as React Fuse's scatter tooltip places it through Base UI:
// above the active point, 8 px past its ring, flipped below it when the viewport has no room above,
// and inside the viewport. It moves to the next point at once, with no glide, since points lie
// anywhere on the plot. `DrawScatter` runs it after each draw.
import * as Positioning from "effect/ui/kit/Positioning";

import type { MotionHost } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { viewportSize } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-popup";

import { ownPositioner } from "./chart-own";
import { createPopupHost } from "./tooltip-lifecycle";
import { holdPopup, TOOLTIP_PLACE, writePlace } from "./tooltip-position";

/** The anchor the popup rests on, in viewport pixels: the point and the gap around it. */
export type ScatterAnchor = { readonly x: number; readonly y: number; readonly height: number };

/** The scatter tooltip's placement in one Root, which `DrawScatter` drives. */
export type ScatterTooltipPlacement = {
  /**
   * Finds the positioner the last draw shows, places it on the anchor, and runs its entrance or
   * exit. With no positioner, a point the closing popup still holds is reported closed.
   */
  readonly sync: (holding: boolean) => void;
  /** Places the held popup on the anchor again, as each frame of a glide moves the point. */
  readonly follow: () => void;
  readonly dispose: () => void;
};

/**
 * Creates the scatter tooltip's placement for one Root.
 *
 * @param figure - The Root's figure.
 * @param frames - The document's frames.
 * @param anchor - The anchor of the point the popup shows, or null while it shows none.
 * @param closed - Reports that the closing popup's fade ended.
 * @returns The placement.
 */
export const createScatterTooltipPlacement = (
  figure: HTMLElement,
  frames: Pick<MotionHost, "requestFrame" | "cancelFrame">,
  anchor: () => ScatterAnchor | null,
  closed: () => void
): ScatterTooltipPlacement => {
  const place = (again = false) => {
    const node = host.held();
    const at = anchor();
    if (node === null || at === null) return;
    const { positioner, popup } = node;
    const box = positioner.getBoundingClientRect();
    // The popup has no size until the host shows it at the commit that follows this draw, so the
    // place runs again once that commit has run, before the next frame. Its size observer places a
    // popup that shows later, or grows.
    if (box.width === 0) {
      if (!again) queueMicrotask(() => place(true));
      return;
    }
    const viewport = { x: 0, y: 0, ...viewportSize() };
    const rtl = getComputedStyle(positioner).direction === "rtl";
    const result = Positioning.place({
      anchor: { x: at.x, y: at.y, width: 0, height: at.height },
      popup: { width: box.width, height: box.height },
      arrow: null,
      boundary: viewport,
      anchorClip: viewport,
      rtl,
      options: TOOLTIP_PLACE,
    });
    writePlace(positioner, popup, result);
  };

  const host = createPopupHost(frames, closed, (positioner, popup) => {
    const replace = () => place();
    return { positioner, popup, stop: holdPopup(popup, replace, replace) };
  });

  return {
    sync: (holding) => {
      host.bind(ownPositioner(figure), holding);
      place();
      host.transition();
    },
    follow: () => place(),
    dispose: host.dispose,
  };
};
