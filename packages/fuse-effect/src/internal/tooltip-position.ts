// How every chart family's tooltip writes the place the kit's `Positioning.place` resolves, and how
// a cartesian or scatter popup is held while the view draws it. The polar placer holds its popup on
// the document and the visual viewport, so it shares the write alone.
import * as Positioning from "effect/ui/kit/Positioning";

import { TOOLTIP_POSITIONER } from "@elmeragroup/fuse-core/components/chart/chart-tooltip-popup";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { watchOverflow } from "@elmeragroup/fuse-core/dom/chart/chart-tooltip-popup";

import { snapToPixel } from "./chart-own";

/** The options every place starts from: the chart tooltip's sides, flips and padding, with no offset. */
export const TOOLTIP_PLACE = Positioning.resolveOptions(
  {
    side: TOOLTIP_POSITIONER.side,
    align: TOOLTIP_POSITIONER.align,
    collisionAvoidance: TOOLTIP_POSITIONER.collisionAvoidance,
    collisionPadding: TOOLTIP_POSITIONER.collisionPadding,
  },
  { side: TOOLTIP_POSITIONER.side }
);

/**
 * Writes a resolved place on the positioner and its popup: the side, the transform's origin, the
 * room the place measured as `--available-width`, and the transform, on the device's pixels as the
 * kit's Mount snaps them. It writes the positioner's own room, as Base UI's positioner does, so the
 * popup's cap never reads the room of a kit popover or menu the chart sits in.
 *
 * @param positioner - The tooltip's positioner.
 * @param popup - Its popup.
 * @param result - The kit's place.
 */
export const writePlace = (
  positioner: HTMLElement,
  popup: HTMLElement,
  result: Positioning.PlaceResult
): void => {
  writeAttribute(positioner, "data-side", result.side);
  writeAttribute(popup, "data-side", result.side);
  writeStyle(positioner, "--transform-origin", result.transformOrigin);
  writeStyle(positioner, "--available-width", `${String(result.availableWidth)}px`);
  const dpr = positioner.ownerDocument.defaultView?.devicePixelRatio ?? 1;
  writeStyle(
    positioner,
    "transform",
    `translate(${String(snapToPixel(result.x, dpr))}px, ${String(snapToPixel(result.y, dpr))}px)`
  );
};

/**
 * Holds a popup while the view draws it: a change of its size, and a scroll or resize of the
 * window, place it again, and its overflow is watched.
 *
 * @param popup - The popup.
 * @param resized - Places the popup again after its size changes.
 * @param moved - Places the popup again after the window scrolls or resizes.
 * @returns Stops the hold.
 */
export const holdPopup = (popup: HTMLElement, resized: () => void, moved: () => void): (() => void) => {
  const sizes = new ResizeObserver(resized);
  sizes.observe(popup);
  const overflow = watchOverflow(popup);
  const view = popup.ownerDocument.defaultView;
  const listening = new AbortController();
  const options = { capture: true, passive: true, signal: listening.signal } as const;
  view?.addEventListener("scroll", moved, options);
  view?.addEventListener("resize", moved, options);
  return () => {
    sizes.disconnect();
    overflow?.();
    listening.abort();
  };
};
