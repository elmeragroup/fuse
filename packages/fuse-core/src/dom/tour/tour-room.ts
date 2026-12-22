// Whether a tour step's element leaves its popup room on any side. Each renderer runs
// `watchTourRoom` while a step with an element shows and the consumer set no `collisionAvoidance`,
// and switches the step to `NO_ROOM_COLLISION_AVOIDANCE` while the watch reports no room.

import { followTourElement } from "./tour-frame";

/** A side of the step's element. */
export type TourRoomSide = "top" | "right" | "bottom" | "left";

/** The space the popup keeps from the viewport edge, as the positioner's `collisionPadding` takes it. */
export type TourRoomPadding = number | { readonly [side in TourRoomSide]?: number | undefined };

/** A box on screen, in pixels from the viewport's top left corner. */
type Edges = { readonly [side in TourRoomSide]: number };

/** Base UI's and the kit's `collisionPadding` when the consumer passes none. */
const DEFAULT_PADDING = 5;

/** What decides whether the popup has room beside the step's element. */
export type TourRoomInput = {
  /** The step's element on screen. */
  readonly anchor: Edges;
  /** The viewport's width and height. */
  readonly viewport: { readonly width: number; readonly height: number };
  /**
   * The popup's width, and the least height it shows whole at: its content's height, or less where
   * its `max-height` floor lets it scroll in a shorter room.
   */
  readonly popup: { readonly width: number; readonly height: number };
  /** The gap between the element and the popup on each side, the positioner's `sideOffset`. */
  readonly gap: (side: TourRoomSide) => number;
  readonly padding: TourRoomPadding | undefined;
};

function paddingOn(padding: TourRoomPadding | undefined, side: TourRoomSide): number {
  if (padding === undefined) {
    return DEFAULT_PADDING;
  }
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Base UI's and the kit's public `collisionPadding` accepts a number or an object of sides.
  return typeof padding === "number" ? padding : (padding[side] ?? 0);
}

/**
 * Whether the popup fits beside the step's element on at least one side, inside the viewport less
 * the collision padding. Base UI's positioner and the kit's flip to any of the four sides by
 * default, so one side with room is enough. Along the side axis the popup needs its height above or
 * below the element, and its width left or right of it. Along the other axis the positioner shifts
 * it into the viewport.
 *
 * @param input - The element, the viewport, the popup's size and the placement options.
 * @returns `true` when a side has room.
 */
export function tourPopupHasRoom({ anchor, viewport, popup, gap, padding }: TourRoomInput): boolean {
  const room = (side: TourRoomSide): number => {
    const edge = paddingOn(padding, side) + gap(side);
    switch (side) {
      case "top":
        return anchor.top - edge;
      case "bottom":
        return viewport.height - anchor.bottom - edge;
      case "left":
        return anchor.left - edge;
      case "right":
        return viewport.width - anchor.right - edge;
    }
  };
  return (
    room("top") >= popup.height ||
    room("bottom") >= popup.height ||
    room("left") >= popup.width ||
    room("right") >= popup.width
  );
}

/**
 * The least height of the popup that shows Close whole at rest: the popup's `max-height` floor,
 * `--control-h-sm`, the height of Close, plus the popup's padding and borders above and below it.
 * That is 114px dense and 138px comfortable at 200% text. `Infinity` when the popup has no
 * `max-height`.
 *
 * The recipe's floor is `--control-h-sm` alone, and only the computed style resolves that length to
 * pixels. The probe sets the positioner's `--available-height` to 0 on the popup and restores it
 * before the browser renders, so it never shows.
 */
function closeFloor(popup: HTMLElement): number {
  const { style } = popup;
  const value = style.getPropertyValue("--available-height");
  const priority = style.getPropertyPriority("--available-height");
  style.setProperty("--available-height", "0px");
  const computed = getComputedStyle(popup);
  const floor =
    Number.parseFloat(computed.maxHeight) +
    Number.parseFloat(computed.paddingTop) +
    Number.parseFloat(computed.paddingBottom) +
    Number.parseFloat(computed.borderTopWidth) +
    Number.parseFloat(computed.borderBottomWidth);
  if (value === "") {
    style.removeProperty("--available-height");
  } else {
    style.setProperty("--available-height", value, priority);
  }
  return Number.isFinite(floor) ? floor : Number.POSITIVE_INFINITY;
}

/** The placement options `watchTourRoom` measures with, read on every frame. */
export type TourRoomOptions = {
  /** The positioner's `sideOffset` on each side, beside the element's box this frame. */
  readonly gap: (side: TourRoomSide, anchor: DOMRect) => number;
  /** The positioner's `collisionPadding`. */
  readonly padding: () => TourRoomPadding | undefined;
};

const SIDES: ReadonlyArray<TourRoomSide> = ["top", "right", "bottom", "left"];

/**
 * Watches whether the popup has room beside the step's element, as `tourPopupHasRoom` decides. It
 * reads the element's box, the viewport, the popup's content and the options in every frame of the
 * tour's frame loop, because a page moves the element in ways nothing announces, as
 * `followTourHighlight` does. It decides again only when one of them changed, and calls `onChange`
 * with the first answer and each later change.
 *
 * A side has room for the whole popup, or for a popup that scrolls at a height that still shows
 * Close whole at rest. Less room than that would draw a strip that hides Close until the reader
 * scrolls, so the popup shifts onto the element instead.
 *
 * The answer never depends on the placement it leads to: the popup's content height and width stay
 * the same wherever the positioner puts it and however it caps it.
 *
 * @param popup - The tour's popup.
 * @param element - Returns the step's element, or `null` while there is none. An element that left
 *   the page or is hidden keeps the last answer.
 * @param options - Return the positioner's `sideOffset` per side and its `collisionPadding`.
 * @param onChange - Called with `true` while the popup has room beside the element.
 * @returns A function that stops watching.
 */
export function watchTourRoom(
  popup: HTMLElement,
  element: () => Element | null,
  options: TourRoomOptions,
  onChange: (hasRoom: boolean) => void
): () => void {
  let measured = "";
  let answer: boolean | undefined;
  return followTourElement(element, (box) => {
    if (box === null) {
      return;
    }
    const view = popup.ownerDocument.documentElement;
    const chrome = popup.offsetHeight - popup.clientHeight;
    const padding = options.padding();
    const gap = (side: TourRoomSide): number => options.gap(side, box);
    const geometry = [
      box.top,
      box.right,
      box.bottom,
      box.left,
      view.clientWidth,
      view.clientHeight,
      popup.offsetWidth,
      popup.scrollHeight,
      chrome,
      ...SIDES.map((side) => `${gap(side)}/${paddingOn(padding, side)}`),
    ].join(" ");
    if (geometry === measured) {
      return;
    }
    measured = geometry;
    const input = {
      anchor: box,
      viewport: { width: view.clientWidth, height: view.clientHeight },
      gap,
      padding,
    };
    const whole = popup.scrollHeight + chrome;
    // The floor is read only where the whole popup fits on no side, so most frames skip the probe.
    const next =
      tourPopupHasRoom({ ...input, popup: { width: popup.offsetWidth, height: whole } }) ||
      tourPopupHasRoom({
        ...input,
        popup: { width: popup.offsetWidth, height: Math.min(whole, closeFloor(popup)) },
      });
    if (next !== answer) {
      answer = next;
      onChange(next);
    }
  });
}
