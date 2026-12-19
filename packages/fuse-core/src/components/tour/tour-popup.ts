/**
 * A centered step only shifts to stay on screen. Flipping its side would move it from the middle to
 * beside the anchor point when it doesn't fit below it.
 */
export const CENTER_COLLISION_AVOIDANCE = { side: "shift", align: "shift" } as const;

/**
 * A step whose element leaves the popup room on no side keeps its side and shifts onto the element,
 * so the popup overlaps it and stays on screen. Room is space for the whole popup, or for a
 * scrolling popup that shows Close whole. Base UI's positioner and the kit's turn off flipping once
 * the side shifts, so each renderer switches a step to this only while `watchTourRoom` reports no
 * room.
 */
export const NO_ROOM_COLLISION_AVOIDANCE = { side: "shift" } as const;
