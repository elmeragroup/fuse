import { controlMetrics } from "@elmeragroup/fuse-core/styles/control-size";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * A segmented `ToggleGroup.Item`'s inset at each toggle size. It is module-private and never a
 * facade export. Each size takes the control size's icon inset on both sides in place of
 * the label inset, so the joined segments sit tighter than free-standing toggles.
 * `"default"` is the md control size.
 */
export const segmentedItemInset = tv({
  variants: {
    size: {
      xs: controlMetrics({ size: "xs" }).iconInset(),
      sm: controlMetrics({ size: "sm" }).iconInset(),
      default: controlMetrics({ size: "md" }).iconInset(),
      lg: controlMetrics({ size: "lg" }).iconInset(),
    },
  },
  defaultVariants: {
    size: "default",
  },
});

/**
 * The module-private recipe for `ToggleGroup.Root` and the group's own classes on each item. It
 * is not exported from `@elmeragroup/fuse/toggle-group`. An item adds `toggleVariants` after its slot, and
 * {@link segmentedItemInset} after that in a segmented group.
 *
 * - `root` lays the items out in a row, or a stretched column when vertical, `--gap` spacing units
 *   apart. The root writes `--gap` from `spacing` in its inline style. A row with `spacing` above
 *   `0` wraps its items onto more rows when they do not fit. The root's `flex-wrap` has no variant
 *   prefix, so `cn` lets a consumer's plain `flex-nowrap` replace it. A segmented row stays one
 *   row, because its items share one outline that a second row would break. Its
 *   `data-[spacing=0]:flex-nowrap` outweighs a consumer's plain `flex-wrap`. A vertical group's
 *   `data-vertical:flex-nowrap`, which keeps one column, weighs the same as that `flex-wrap` and
 *   wins by coming later in the sheet. At spacing 0 the outline variant's shadow moves from the
 *   items to the root.
 * - `item` keeps its size in the row and raises a focused item over its neighbors. At spacing 0
 *   it joins the segmented control. The items square off their inner corners, round the outer
 *   ones, drop their own shadow and press scale, and outline items share one border between
 *   neighbors. Each item rounds and borders its ends by its own text direction, so right to left
 *   the first item is the rightmost and rounds its right corners. An item with a `dir` of its own
 *   rounds by that direction instead.
 */
export const toggleGroupVariants = tv({
  slots: {
    root: "group/toggle-group data-[spacing=0]:data-[variant=outline]:shadow-xs flex w-fit flex-row flex-wrap items-center gap-[--spacing(var(--gap))] rounded-md data-[spacing=0]:flex-nowrap data-vertical:flex-col data-vertical:flex-nowrap data-vertical:items-stretch",
    item: "shrink-0 focus:z-10 focus-visible:z-10 data-[spacing=0]:rounded-none data-[spacing=0]:shadow-none group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-s-md group-data-vertical/toggle-group:data-[spacing=0]:first:rounded-t-md group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-e-md group-data-vertical/toggle-group:data-[spacing=0]:last:rounded-b-md group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:border-s-0 group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:border-t-0 group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-s group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-t data-[spacing=0]:enabled-active:scale-100",
  },
});
