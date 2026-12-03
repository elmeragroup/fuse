/**
 * The rule that holds a field root's box through a press outside it, which
 * `use-press-layout-hold.ts` turns on. The hook writes the root's used block size into
 * `PRESS_HOLD_SIZE` and marks the root with `PRESS_HOLD`, and the release removes both, so the
 * root's own inline declarations are never touched. Package-private.
 *
 * The block size, the minimum and the maximum all take the held size, so a flex container whose
 * main axis is the root's block axis cannot grow or shrink the root either. The rule is important,
 * so it holds over the root's own inline size. A marker of `"clip"` also clips the block axis, so a
 * message that grows during the hold cannot paint over, or take the hit test from, the control
 * below. The hook sets it only on a root whose block-axis overflow is `visible`, so a root that
 * scrolls or clips keeps its own overflow. The inline axis keeps its overflow, so rings and thumbs
 * past the field's inline edges stay whole.
 */

import { cn } from "../../styles/cn";

/** The marker on a held root, `"clip"` or `"size"`. */
export const PRESS_HOLD = "data-press-layout-hold";

/** The custom property that carries a held root's block size. */
export const PRESS_HOLD_SIZE = "--press-layout-hold-size";

/** The classes a root the hook holds takes, which read `PRESS_HOLD` and `PRESS_HOLD_SIZE`. */
export const pressLayoutHoldClass = cn(
  "data-press-layout-hold:[block-size:var(--press-layout-hold-size)]! data-press-layout-hold:[max-block-size:var(--press-layout-hold-size)]! data-press-layout-hold:[min-block-size:var(--press-layout-hold-size)]! data-[press-layout-hold=clip]:overflow-y-clip!"
);
