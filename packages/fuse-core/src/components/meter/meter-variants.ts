/**
 * The module-private recipe. The public entry does not export it, since no consumer borrows it
 * yet. The status fill and text use the `error` tokens.
 *
 * It has one `tone` axis with four arms. `METER_TONE_TABLE` resolves the `mode` and the `level`, so
 * this recipe holds colors only.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";

export const meterVariants = tv({
  base: "",
  slots: {
    root: "flex min-w-0 flex-col gap-1 whitespace-normal",
    // Both parts start at their fitted widths. The percentages cap their automatic
    // minimum widths so a long word on either side can break without crowding out the other.
    labelContainer:
      "flex justify-between gap-2 [--meter-basis:fit-content] [--meter-label-width:25%] [--meter-value-width:calc(75%-var(--spacing)*2)]",
    label:
      "text-sm font-medium w-[var(--meter-label-width,fit-content)] basis-[var(--meter-basis,auto)] wrap-break-word",
    // Keep space for the icon even when the value text is empty.
    labelValue:
      "text-sm relative w-[var(--meter-value-width,auto)] basis-[var(--meter-basis,auto)] wrap-break-word has-[>svg.absolute.start-0]:min-h-5 has-[>svg.absolute.start-0]:ps-5",
    // Called after `labelValue`, so the value span keeps its class order.
    value: "tabular-nums",
    icon: "absolute start-0 top-0.5 size-4",
    bar: "relative h-1.5 w-full rounded-full bg-muted outline outline-1 -outline-offset-1 outline-transparent",
    barFill:
      "absolute top-0 left-0 h-full rounded-full transition-[width,background-color] forced-colors:bg-[Highlight]",
  },
  variants: {
    tone: {
      success: {
        barFill: "bg-success",
        labelValue: "text-success",
      },
      warning: {
        barFill: "bg-warning",
        labelValue: "text-warning",
      },
      error: {
        barFill: "bg-error",
        labelValue: "text-error",
      },
      neutral: {
        barFill: "bg-primary",
        labelValue: "text-foreground",
      },
    },
  },
  defaultVariants: {
    tone: "success",
  },
});
