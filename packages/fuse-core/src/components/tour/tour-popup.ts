/**
 * A centered step only shifts to stay on screen. Flipping its side would move it from the middle to
 * beside the anchor point when it doesn't fit below it.
 */
export const CENTER_COLLISION_AVOIDANCE = { side: "shift", align: "shift" } as const;
