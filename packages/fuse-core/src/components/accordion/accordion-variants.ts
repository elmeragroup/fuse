import { cn } from "../../styles/cn";
import {
  accordionCardItemLgShellClass,
  accordionCardItemShellClass,
  accordionCardItemXlShellClass,
  accordionItemLgShellClass,
  accordionItemShellClass,
  accordionItemXlShellClass,
} from "../../styles/inner-corner/accordion";
import { panelHeightTransition } from "../../styles/panel-height";
import { dataStateFaceClass, nativeStateFaceClass } from "../../styles/state-face";
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";

/**
 * The public slot recipe, exported from `@elmeragroup/fuse/accordion`. `variant` and `radius` are
 * set on Root, and each part calls the recipe with them for its own slot.
 *
 * The height on `content` is the approved layout exception. The shared `panelHeightTransition`
 * constant in `styles/panel-height.ts` animates it against Base UI's `--accordion-panel-height`.
 * It is not a control size.
 *
 * The trigger is a native button that Base UI also marks `data-disabled`, and a consumer may
 * announce it `aria-disabled`. It composes the `native` and `data` state faces, which both carry
 * the `aria-disabled` arm, and gates its hover underline behind `enabled-hover:`.
 *
 * `hasIndicator` packs the trigger's children at the start when `Accordion.Trigger` renders
 * no trailing indicator, so a leading icon sits beside the label instead of across the row.
 *
 * `icon` styles and places the default caret, and consumers borrow it for their own carets.
 * `indicator` repeats the icon's placement on the wrapper of a custom indicator, so either
 * one sits in the same spot. `infodropdown` packs the trigger at the start. There the caret pins
 * to the end edge, out of the trigger's flow, and the trigger keeps 1rem and its gap free for it,
 * so a wrapped label never runs under it. A custom indicator stays in the trigger's flow and takes
 * an auto start margin, so it ends the row and a wrapped label of any length stops before it.
 *
 * The `card` item draws its 1px edge in `--card-border`, which branded themes make transparent;
 * add `border-border` where a borrowed item must keep a visible edge.
 */
export const accordionVariants = tv({
  slots: {
    base: "",
    // Every item pads with the medium surface tier; the shells add it with the corner they publish.
    item: "p-(--surface-pad-md)",
    header: "flex",
    // Fuse ships no preflight, so `text-inherit` and `bg-transparent` replace the native button's
    // ButtonText and ButtonFace: the label takes its item's text color over its item's fill.
    // `text-start` replaces the native button's centered text, so each line of a wrapped label
    // starts at the row's start. Bare label text is an anonymous flex item that no class reaches,
    // so the trigger sets `wrap-anywhere` for every child to inherit. It lowers each child's
    // min-content, and an unbroken label wraps beside the caret instead of pushing it out of the
    // item. `min-w-0` lets the trigger, a flex item of the header, shrink below its label's width.
    trigger: cn(
      "group/accordion-trigger font-medium flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 bg-transparent text-start wrap-anywhere text-inherit enabled-hover:underline",
      selfFocusRingClass,
      nativeStateFaceClass,
      dataStateFaceClass
    ),
    // A custom indicator takes at most half the trigger, so a wide one, such as "Show more" at 200%
    // text, leaves the label the other half less the gap. It wraps through the trigger's
    // `wrap-anywhere`, between words where it can, so a single long word breaks inside it too.
    // `min-w-min` keeps an indicator that cannot wrap, such as a fixed-width image, inside its
    // wrapper when it is wider than that half, and the label wraps in the room left beside it.
    indicator: "flex max-w-1/2 min-w-min shrink-0 items-center",
    // The caret takes its item's text color, so it follows the default fill's soft foreground.
    icon: "size-4 shrink-0 transition-transform duration-200 group-data-[panel-open]/accordion-trigger:rotate-180",
    // The panel clips its overflow for the height animation, so an unbroken word wraps here instead
    // of being cut. Text a consumer puts straight into the panel inherits the wrap too.
    content: cn(panelHeightTransition, "h-(--accordion-panel-height) wrap-break-word"),
    // An open panel sits the large surface gap below its trigger, plus the 6px before its text.
    // The gap lives in the panel, so it opens and closes with the panel's height.
    contentInner: "pt-[calc(var(--surface-gap-lg)+--spacing(1.5))]",
  },
  variants: {
    variant: {
      default: {
        // Each item rounds all four corners, so stacked items sit apart, as card items do, instead
        // of touching and leaving a notch where two rounded corners meet.
        base: "space-y-3",
        // The brand's soft tint, the role Material's `secondary-container` maps to. `muted` is
        // the hover and read-only gray, so a panel in it reads as disabled on a tinted page.
        // The neutral ring falls under 3:1 on the tint, so focus takes the soft foreground,
        // as Alert's soft fills do. The rebind covers the whole item, so a control in the panel
        // also draws its ring in the soft foreground over the same tint.
        item: [
          accordionItemShellClass,
          "bg-primary-soft text-primary-soft-foreground [--ring:var(--primary-soft-foreground)]",
        ],
      },
      card: {
        base: "space-y-3",
        // The item and its panel state their `card` fill as `--surface`, as every container fill
        // does; see `TOKEN_NAMES`.
        item: [
          accordionCardItemShellClass,
          "border-card-border bg-card text-foreground [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-card)]",
        ],
        // The panel sits inside the item's padding, so it rounds with the item's inner corner.
        content:
          "rounded-inner bg-card text-foreground [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-card)]",
        icon: "text-foreground",
      },
      infodropdown: {
        base: "border-b border-border",
        trigger: "relative justify-start",
        indicator: "ms-auto",
        icon: "absolute end-0 text-foreground",
        content: "ps-7",
        contentInner: "pt-1.5",
      },
    },
    hasIndicator: {
      true: {},
      false: { trigger: "justify-start" },
    },
    radius: {
      none: {}, // The default and a published `radius` value, so it stays.
      lg: { item: [accordionItemLgShellClass, "overflow-hidden"] },
      xl: { item: [accordionItemXlShellClass, "overflow-hidden"] },
    },
  },
  // A bordered card item publishes its corner less the border too.
  compoundVariants: [
    { variant: "card", radius: "lg", class: { item: accordionCardItemLgShellClass } },
    { variant: "card", radius: "xl", class: { item: accordionCardItemXlShellClass } },
    // The infodropdown caret is absolute, so the trigger keeps 1rem and its `gap-2` free for it. A
    // custom indicator sits in the trigger's flow and needs no such room.
    {
      variant: "infodropdown",
      hasIndicator: true,
      class: { trigger: "pe-6 has-[>[data-slot=accordion-indicator]]:pe-0" },
    },
  ],
  defaultVariants: {
    variant: "default",
    radius: "none",
    hasIndicator: true,
  },
});
