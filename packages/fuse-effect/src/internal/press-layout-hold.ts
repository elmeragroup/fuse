import { watchPresses } from "@elmeragroup/fuse-core/dom/press-layout-hold";

import { elementMount, mountPart } from "./element-mount";

/**
 * Registers a field root with core's press layout hold while the root is in the page, so a press
 * outside the focused field holds the root's height until its click lands.
 */
const HoldPressLayout = elementMount("Fuse.Field.HoldPressLayout", (root) =>
  watchPresses({ root, alsoOwns: () => false })
);

/**
 * The press layout hold as a headless part, as the kit draws its own behavior: `root` adds the
 * hold's mount in a layer of its own, so a consumer's `onMount` on the same builder keeps its slot
 * and both run.
 */
export const PressLayoutHold = mountPart("FusePressLayoutHold", HoldPressLayout);
