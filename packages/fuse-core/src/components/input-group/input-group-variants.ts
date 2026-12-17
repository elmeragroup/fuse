import { cn } from "../../styles/cn";
import { controlMetrics } from "../../styles/control-size";
import { controlMd } from "../../styles/control-size-md";
import { inputGroupRootClass } from "../../styles/field-box";
import { fieldReads, fieldSize } from "../../styles/field-size";
import {
  addonBlockShellClass,
  addonEndShellClass,
  addonStartShellClass,
} from "../../styles/inner-corner/input-group";
import { tv } from "../../styles/tv";

/**
 * Module-private recipe for the group's root, the field box: {@link inputGroupRootClass} plus the
 * field size it writes, from `field-size.ts`. `size` is `"default"`, the md control size, or `"sm"`,
 * the sm control size; the group's input, addon text and `icon-sm` buttons read it.
 */
export const inputGroupRootVariants = tv({
  // A lone icon or label shares the input row. Mixed rails keep their intrinsic minimum and can wrap.
  base: cn(
    inputGroupRootClass,
    "[--input-group-min:4rem]",
    "has-[>[data-align^=inline]>:not(:is(svg,[data-slot=input-group-text],[data-slot=field-description]):only-child)]:h-auto has-[>[data-align^=inline]>:not(:is(svg,[data-slot=input-group-text],[data-slot=field-description]):only-child)]:min-h-[var(--field-h,var(--control-h-md))] has-[>[data-align^=inline]>:not(:is(svg,[data-slot=input-group-text],[data-slot=field-description]):only-child)]:flex-wrap"
  ),
  variants: {
    size: {
      default: fieldSize({ size: "default" }).box(),
      sm: fieldSize({ size: "sm" }).box(),
    },
  },
  defaultVariants: {
    size: "default",
  },
});

const inlineAddonClass = cn(
  // Reserve 1px of padding on each side for the borders so a dense sm row stays at its field height.
  "py-[calc(var(--spacing)*1.5-1px)] has-[>:is(button,[data-slot=button])]:py-0",
  // Keep the intrinsic minimum of icons and other fixed content. A shortcut wider than
  // the field can break between keys, and the rail can break between a label and a shortcut.
  "max-w-full has-[>:is(button,[data-slot=button],kbd)]:flex-wrap [&>[data-slot=kbd-group]]:max-w-full [&>[data-slot=kbd-group]]:flex-wrap [&>svg]:shrink-0",
  // Ellipsis needs a line box even when the text includes a span or an icon.
  "[&>:is([data-slot=input-group-text],[data-slot=field-description])]:truncate [&>[data-slot=input-group-text]]:block [&>[data-slot=input-group-text]>svg]:inline [&>[data-slot=input-group-text]>svg]:align-middle [&>[data-slot=input-group-text]>svg:not([data-icon=inline-end])]:me-2 [&>[data-slot=input-group-text]>svg[data-icon=inline-end]]:ms-2",
  // Only a row shares its width with the input. Start at the full label width and cap its
  // automatic minimum so a short prefix like NOK keeps its letters beside a long suffix.
  "group-not-has-[>[data-align^=block]]/input-group:has-[>:is([data-slot=input-group-text],[data-slot=field-description]):only-child]:w-[min(var(--input-group-min),(100%-var(--input-group-min))/2)]",
  "group-not-has-[>[data-align^=block]]/input-group:has-[>:is([data-slot=input-group-text],[data-slot=field-description]):only-child]:basis-[min-content]",
  // The full-height button spans both borders without adding to the box height.
  "[&>:is(button,[data-slot=button])[data-size=sm]]:-my-px"
);

const blockAddonClass = cn(
  addonBlockShellClass,
  "w-full flex-wrap justify-start [&>[data-slot=input-group-text]]:wrap-anywhere"
);

/**
 * Module-private recipe for the group's addon rail. `align` places the rail inline, leading or
 * trailing, or as a full-width block row. The Root switches to a column and pads the input again
 * from the emitted `data-align`. An inline rail that holds a button drops its block padding, so a
 * 24px addon button fits the dense field box at both sizes without overflowing it. Each rail is an
 * inner-corner shell. Its inline padding and the corner it publishes for its buttons and kbd come
 * from its inner-corner shell in `styles/inner-corner/input-group.ts`.
 */
export const inputGroupAddonVariants = tv({
  // The addon's text is the field's own text, the type of the group's field size.
  base: cn(
    fieldReads.type(),
    "[&>:is(button,[data-slot=button])]:max-w-full",
    "font-medium box-border flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-muted-foreground select-none [&>svg:not([class*='size-'])]:size-4"
  ),
  variants: {
    align: {
      "inline-start": [addonStartShellClass, inlineAddonClass, "order-first"],
      "inline-end": [addonEndShellClass, inlineAddonClass, "order-last"],
      "block-start": [
        blockAddonClass,
        "order-first pt-2 group-has-[>input]/input-group:pt-2 [.border-b]:pb-2",
      ],
      "block-end": [blockAddonClass, "order-last pb-2 group-has-[>input]/input-group:pb-2 [.border-t]:pt-2"],
    },
  },
  defaultVariants: {
    align: "inline-start",
  },
});

/** The xs control size's parts, which the compact addon buttons read. */
const xsButton = controlMetrics({ size: "xs" });

// Bare text needs a line box for the ellipsis. Only the default spinner and an unsized
// trailing SVG have known widths, so only those fit in reserved padding. Flex measures
// custom decorations at their own widths and lets a label element truncate between them.
// Align flex items at the start so an overflowing bare label cannot push the indicator out of view.
const buttonLabelClass = cn(
  "relative block justify-start truncate text-center",
  "has-[>svg[data-icon=inline-end][class*='size-']]:flex data-[pending-indicator]:not-has-[>[data-slot=button-pending-indicator]>svg[class=animate-spin]:only-child]:flex [&>:not(svg,[data-slot=button-pending-indicator])]:truncate",
  "[&>svg:not([data-icon=inline-end])]:inline [&>svg:not([data-icon=inline-end])]:align-middle not-has-[>svg[data-icon=inline-end][class*='size-']]:[&>svg:not([data-icon=inline-end])]:me-(--addon-gap)",
  "[&>:is([data-slot=button-pending-indicator],svg[data-icon=inline-end])]:inset-y-0 [&>:is([data-slot=button-pending-indicator],svg[data-icon=inline-end])]:my-auto",
  "has-[>[data-slot=button-pending-indicator]>svg[class=animate-spin]:only-child]:ps-[calc(var(--control-px-icon-md)+--spacing(4)+var(--addon-gap))]",
  "[&>[data-slot=button-pending-indicator]]:start-(--control-px-icon-md) [&>[data-slot=button-pending-indicator]]:h-fit [&>[data-slot=button-pending-indicator]:has(>svg[class=animate-spin]:only-child)]:absolute",
  "has-[>svg[data-icon=inline-end]:not([class*='size-'])]:pe-[calc(var(--control-px-icon-md)+var(--addon-icon)+var(--addon-gap))]",
  "[&>svg[data-icon=inline-end]]:end-(--control-px-icon-md) [&>svg[data-icon=inline-end]:not([class*='size-'])]:absolute"
);

/**
 * Module-private recipe for the compact addon-button axis. A button inside a field reads a
 * control size below the field's own box, so it fits inside it. `xs` and `icon-xs` take the xs
 * height or square, floored at the 24px target, with the xs gap and icon inset. `icon-sm` takes the
 * group's inner square, `--field-inner` from `field-size.ts`, which is the sm square in a default
 * group and the xs square floored at 24px in an sm one. The axis reads only the existing sizes and
 * never adds a `--control-*` metric of its own. `InputGroup.Button` applies the values as extra
 * classes over Button's default size, the md label. `sm` keeps that label but takes the group's
 * field height, so it is the md height in a default group and the sm height in an sm one. Every
 * size swaps Button's own icon edge back to the md control icon edge, and `sm` also swaps Button's
 * inset for the group's field inset, `--field-px`, so Button's wider comfortable inset and icon
 * edge never reach a field. An addon button sits inside the field box, so it pads like
 * the field chrome and rounds with its addon's inner corner, never Button's `--radius-button`.
 */
export const inputGroupButtonVariants = tv({
  base: cn("text-sm flex items-center gap-2 rounded-inner shadow-none", controlMd.iconEdge()),
  variants: {
    size: {
      xs: [
        xsButton.height(),
        xsButton.gap(),
        xsButton.iconInset(),
        buttonLabelClass,
        "[--addon-gap:var(--control-gap-xs)] [--addon-icon:--spacing(3.5)] [&:not(button)]:leading-[calc(max(var(--control-h-xs),24px)-2px)] [&>svg:not([class*='size-'])]:size-3.5",
      ],
      sm: [
        fieldReads.height(),
        fieldReads.inset(),
        buttonLabelClass,
        "[--addon-gap:--spacing(2)] [--addon-icon:--spacing(4)] [&:not(button)]:leading-[calc(var(--field-h,var(--control-h-md))-2px)]",
      ],
      "icon-xs": [xsButton.square(), "p-0 has-[>svg]:p-0"],
      "icon-sm": [fieldReads.inner(), "p-0 has-[>svg]:p-0"],
    },
  },
  defaultVariants: {
    size: "xs",
  },
});
