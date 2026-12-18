import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { publishShellBoundary } from "@elmeragroup/fuse-core/styles/corner-radius";

// The inner-corner shells of Tabs. The rules every shell follows are in `corner-radius.ts`. Each
// constant pairs a part's rung or padding with the corner it publishes.

/**
 * The Tabs list: `rounded-lg` and 4px padding, never under 4px at a small root, around triggers
 * floored at the 24px target, so a trigger and its flush 2px focus ring fit inside. Its scroll
 * padding matches its padding, so a tab the list scrolls into view keeps that room. A horizontal
 * list is at least `--control-h-md` tall, and at least its trigger's floor, 1px and its padding.
 * The `line` variant has no corner and publishes none, and pads 3px. Horizontal, it pads 2px more
 * below and grows by those 2px, which a negative margin takes back, so the underline its active
 * trigger draws 3px under it stays inside the list's scroll box.
 *
 * Every list sets `--tabs-trigger-min-h`, the least height of a horizontal trigger in it: its own
 * least height less its padding and 1px. A list with no `data-variant`, such as Base UI's List
 * drawn with the public recipe, takes the default list's, and only its own `data-variant="line"`
 * takes the line list's, so the nearest list sets the value its triggers read.
 *
 * Each arm that depends on the orientation reads the list's own `data-orientation`, so a list
 * nested in another orientation's panel keeps its own. A list with no `data-orientation` is
 * horizontal unless it sits in a vertical Tabs root, as the `tabs-list-horizontal` variant in
 * `fuse.css` reads it, so outside a root or in a horizontal one it takes the horizontal list's least
 * height. The least
 * heights weigh nothing, so a consumer's `min-h-*` class wins. The paddings and the margin keep a
 * class's weight, so a host's `*` reset does not remove them.
 */
export const tabsListShellClass = cn(
  "scroll-px-[max(var(--spacing),4px)] rounded-lg p-[max(var(--spacing),4px)] [--shell-inner:max(0px,--theme(--radius-lg)-max(var(--spacing),4px))]",
  "[--tabs-trigger-min-h:calc(max(var(--control-h-md),calc(max(1.5rem,24px)+1px+2*max(var(--spacing),4px)))-2*max(var(--spacing),4px)-1px)] tabs-list-horizontal:[:where(&:not([data-variant=line]))]:min-h-[max(var(--control-h-md),calc(max(1.5rem,24px)+1px+2*max(var(--spacing),4px)))]",
  "data-[variant=line]:scroll-px-[3px] data-[variant=line]:rounded-none data-[variant=line]:p-[3px] data-[variant=line]:[--shell-inner:initial]",
  "data-[variant=line]:[--tabs-trigger-min-h:calc(max(var(--control-h-md),calc(max(1.5rem,24px)+1px+2*max(var(--spacing),4px)))-6px-1px)] data-[variant=line]:tabs-list-horizontal:-mb-[2px] data-[variant=line]:tabs-list-horizontal:pb-[5px] data-[variant=line]:tabs-list-horizontal:[:where(&)]:min-h-[calc(max(var(--control-h-md),calc(max(1.5rem,24px)+1px+2*max(var(--spacing),4px)))+2px)]",
  publishShellBoundary
);

/**
 * A Tabs trigger: an inner part of the list, floored at the 24px target, and a `rounded-md` outer
 * corner in the `line` variant. Both corners weigh nothing, so a consumer's `rounded-*` class wins.
 * A horizontal trigger is at least the `--tabs-trigger-min-h` its nearest list sets, or the larger
 * of `1.5rem` and 24px outside a list, so a scrollbar that takes room adds to the list's height and
 * leaves the trigger's alone. Each floor reads the trigger's own `data-orientation` and weighs
 * nothing, so a consumer's `min-h-*` or taller `h-*` class wins.
 */
export const tabsTriggerShellClass = cn(
  "[:where(&)]:rounded-inner group-data-[variant=line]/tabs-list:[:where(&)]:rounded-md",
  "data-horizontal:[:where(&)]:min-h-[var(--tabs-trigger-min-h,max(1.5rem,24px))] data-vertical:[:where(&)]:min-h-[max(1.5rem,24px)]"
);
