import { cn } from "../../styles/cn";
import { labelTypeClass } from "../../styles/label-type";
import { dataStateFaceClass } from "../../styles/state-face";
import { tv } from "../../styles/tv";
import { dataWithinInvalidFocusRingClass, withinFocusRingClass } from "../../styles/utils";

/**
 * The Slider parts, one slot each, with two axes: the orientation, and `labeled` for a value
 * beside a label.
 *
 * The root stacks the label row over the control with FieldFrame's content slot, and the
 * label row is FieldFrame's own, so the label sits 4px from the control as in every field.
 * A vertical slider's frame takes its parent's height, and the root and control grow into
 * what the label row leaves, so the control's bottom edge meets the parent's.
 * The control box takes the md control height on its cross axis, so a slider lines up with
 * the NumberField or Button beside it at both densities. The track, indicator and thumb are
 * pixel-fixed: a 4px track and a 16px thumb. The thumb sets its own box sizing and px sizes,
 * so a host without preflight or with a root font under 16px still paints it at 16px, and its
 * `::after` is a 24px square centered on it, the target floor in px as `control-size.ts` floors
 * the xs box with `max(var(--control-h-xs),24px)`. The md control height always clears it.
 *
 * The thumb is the whole control a person operates, so it carries the data-target state face.
 * Base UI writes `data-disabled` and `data-invalid` on it. The track and indicator are parts.
 * The unfilled track takes the field-border tone `input`, the edge every field box shows, and
 * a disabled indicator drops to the muted foreground instead of dimming a second time.
 * Forced-colors mode replaces both fills with the canvas, so there the indicator fills with
 * `CanvasText` and the track takes a `CanvasText` outline, which keeps the filled share apart from
 * the rest of the track. A disabled indicator fills with `GrayText`, the system color for disabled
 * content, as its muted foreground does outside that mode.
 * The thumb sits on top of the track and indicator, so it keeps the face's `not-allowed`
 * cursor but cancels its `opacity-50` on both disabled arms, because a translucent thumb lets the
 * indicator show through its center. A disabled thumb keeps its opaque `bg-background` fill
 * and draws its border in the muted foreground, the same tone as the disabled indicator.
 * The thumb also hosts the within-target focus ring for the range input Base UI nests in it,
 * and the focused invalid face, a solid `--error` line inside the halo, while the thumb is
 * invalid.
 *
 * `labelRow` is added to FieldFrame's label row, which holds the label and then the value. The
 * row wraps, so a value too wide to sit beside the label moves onto a line of its own and ends at
 * the row's end. A wrapping row breaks its lines on each item's full width, so an uncapped long
 * label would fill its line and push even a short value below. The row caps every child but the
 * last at the row less `min(6rem,50%)` and the gap, so a long label wraps beside a short value.
 * The row's gap is `gap-x-2`, with no row gap, so a value that moves below sits flush under the
 * label.
 *
 * `valueText` is one formatted value, an inline block that a line breaks around and not inside,
 * so a range wraps only between its values. Each value but the last ends with the en dash, so a
 * range wraps after a dash, and the next amount does not read as negative. A row too narrow for a
 * value and its dash puts the dash on a line of its own. Only a value wider than the row breaks
 * inside itself.
 * `max-w-full` caps each value's box at the row, so a value wider than the row stays inside it
 * and wraps anywhere. The value part's own `max-w-full` keeps it inside the row as well.
 * Beside a label, the `labeled` value starts from the width of its values on one line and grows
 * to the row's end. Its `min-w-0` lets a slider in a consumer's flex row or grid track shrink
 * below that width.
 */
export const sliderVariants = tv({
  slots: {
    frame: "",
    root: "",
    // oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- main's fixed gap between the label and the value, moved here from both renderers
    labelRow: "flex-wrap gap-x-2 [&>:not(:last-child)]:max-w-[calc(100%-min(6rem,50%)-var(--spacing)*2)]",
    value: cn("max-w-full text-muted-foreground tabular-nums", labelTypeClass),
    valueText: "inline-block max-w-full wrap-anywhere",
    control: "relative flex touch-none items-center select-none data-disabled:cursor-not-allowed",
    track:
      "relative grow overflow-hidden rounded-full bg-input forced-colors:outline forced-colors:outline-[CanvasText]",
    indicator:
      "rounded-full mark-fill-primary data-disabled:bg-muted-foreground forced-colors:data-disabled:bg-[GrayText]",
    thumb: cn(
      "shadow-xs box-border block size-[16px] shrink-0 rounded-full border-2 border-primary bg-background transition-[box-shadow] after:absolute after:top-1/2 after:left-1/2 after:size-[24px] after:-translate-1/2 after:content-['']",
      withinFocusRingClass,
      dataStateFaceClass,
      // oxlint-disable-next-line fuse/state-face -- the thumb cancels the dim, since a translucent thumb would show the track through its center
      "aria-disabled:border-muted-foreground aria-disabled:opacity-100 data-disabled:border-muted-foreground data-disabled:opacity-100",
      dataWithinInvalidFocusRingClass
    ),
  },
  variants: {
    orientation: {
      horizontal: {
        control: "h-(--control-h-md) w-full",
        track: "h-1 w-full",
        indicator: "h-full",
      },
      vertical: {
        frame: "h-full",
        root: "min-h-0 grow",
        control: "min-h-40 w-(--control-h-md) grow flex-col justify-center",
        track: "h-full w-1",
        indicator: "w-full",
      },
    },
    labeled: {
      true: {
        value: "min-w-0 flex-auto text-end",
      },
    },
  },
  defaultVariants: {
    orientation: "horizontal",
    labeled: false,
  },
});
