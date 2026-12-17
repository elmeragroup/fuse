import { cn } from "../../styles/cn";
import { controlHitArea } from "../../styles/control-hit-area";
import { dataStateFaceClass } from "../../styles/state-face";
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";

/**
 * The runtime-free recipe for the Switch's track and thumb, with a size axis that defaults to
 * `default`. It is not exported from `@elmeragroup/fuse/switch`, and the workspace-only recipe
 * catalog re-exports it for the Figma component sync.
 *
 * - `root` is the track, 32px by 18.4px at `default` and 24px by 14px at `sm` at a 16px root
 *   font size. It takes its size from the spacing scale, as the thumb does, so the two grow
 *   together with the root font size and the thumb stays inside the track. Its `max-w-*` caps a wider
 *   `className` width at the size's, as Checkbox's `max-w-4` does.
 * - `thumb` is the 16px or 12px dot. It sits at the track's start while unchecked, drawn at 75%,
 *   and at its end while checked. The checked thumb's translate measures from the track's start,
 *   so `root` sets `justify-start` itself: a parent's zero-weight child rule, such as the docs
 *   stage's `[:where(&>*)]:justify-center`, cannot center the thumb and push it past the end.
 * - `control` is what the Switch control adds to the track: the `peer` marker for a sibling's
 *   `peer-*` styles, the native outline reset, the hit area of `controlHitArea`, at least
 *   24px square, drawn by its `after:` pseudo-element, the focus ring and the state face.
 *
 * The checked face reads `data-checked` and `data-unchecked` on each part, so any element that
 * carries those attributes draws the same switch from `root` and `thumb`. The data table filter's
 * toggle row draws one this way, as a picture of its own checked state, and leaves out `control`.
 * The recipe is runtime-free, so that row borrows the look without Switch's client graph.
 */
export const switchVariants = tv({
  slots: {
    // The unchecked track is an outline: its edge and thumb take `muted-foreground`, held to 3:1
    // on every surface by the matrix rule in `contrast-matrix.test.ts`, and the surface shows
    // through. The checked track is the `primary` fill with a `background` thumb, so on versus
    // off reads as outline versus fill in every palette, as on Checkbox and Radio.
    // oxlint-disable-next-line fuse/forced-state-arm -- the thumb's position shows the checked state
    root: "shadow-xs relative inline-flex shrink-0 items-center justify-start rounded-full border border-muted-foreground transition-colors data-checked:border-primary data-checked:bg-primary",
    thumb:
      "pointer-events-none block rounded-full mark-fill-muted-foreground ring-0 transition-transform data-checked:translate-x-[calc(100%-2px)] data-checked:mark-fill-background data-unchecked:translate-x-0 data-unchecked:scale-75",
    control: cn(
      // The track is a <span>, so the state face keys off Base UI's `data-disabled` and
      // `data-invalid` attributes, plus a consumer's `aria-invalid`.
      // oxlint-disable-next-line elmera/no-local-focus-ring -- native outline off; ring comes from the shared adapter
      "peer outline-none",
      controlHitArea({ block: 3 }),
      selfFocusRingClass,
      dataStateFaceClass
    ),
  },
  variants: {
    size: {
      default: { root: "h-[--spacing(4.6)] w-8 max-w-8", thumb: "size-4" },
      // oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- the switch takes no control size; its track grows with the spacing scale, as its thumb does
      sm: { root: "h-3.5 w-6 max-w-6", thumb: "size-3" },
    },
  },
  defaultVariants: {
    size: "default",
  },
});
