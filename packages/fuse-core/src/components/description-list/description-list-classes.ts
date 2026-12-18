/**
 * DescriptionList's part classes, which both renderers draw. Plain `cn` constants rather than a
 * `tv` recipe keep tailwind-variants out of React Fuse's entry bundle.
 *
 * The inline layout publishes the term and details colors as the private `--description-list-term`
 * and `--description-list-details`, and the responsive one resets them, so its cells fall back to
 * `--muted-foreground` and `--foreground` read in their own theme scope. A nested list resets them
 * too, and a consumer color class on a cell still wins in both layouts. Inline cells take the
 * surrounding text color, such as a card's. An Item styles its inline layout from its own list's
 * `data-layout`, as its direct child, and a term or details from its Item's list, so a responsive
 * list nested in an inline one keeps its own layout.
 */
import { cn } from "../../styles/cn";
import { labelTypeClass } from "../../styles/label-type";

/** How each Item's terms and details sit, as `DescriptionList.Content`'s `layout` takes it. */
export type DescriptionListLayout = "responsive" | "inline";

/**
 * The responsive list: one column on phones, then from `sm` a term column of
 * `min(50%, calc(var(--spacing) * 80))` that every Item shares through a subgrid. The term track's
 * width depends on the list's width alone, never on a term's content. The details track takes the
 * rest of the row, and grows past it for an unbroken word wider than that rest. Both lists start
 * from one `minmax(0,1fr)` column, so an unbroken word can't widen the Items past the list on a
 * phone.
 */
export const responsiveContentClass = cn(
  "text-base/6 sm:grid-cols-[min(50%,calc(var(--spacing)*80))_auto] sm:text-sm/6 grid grid-cols-1 [--description-list-details:initial] [--description-list-term:initial]"
);

/**
 * The inline list: Items spaced by the small surface gap, the label type set here for the cells
 * to inherit, and consecutive inline lists spaced by the large surface gap.
 */
export const inlineContentClass = cn(
  "grid grid-cols-1 gap-y-(--surface-gap-sm)",
  labelTypeClass,
  "[--description-list-details:currentColor] [--description-list-term:currentColor]",
  "[&+&]:mt-(--surface-gap-lg)"
);

/**
 * The list's class for its layout.
 *
 * @param layout - The list's layout.
 * @returns The inline or the responsive list's class.
 */
export function descriptionListContentClass(layout: DescriptionListLayout): string {
  return layout === "inline" ? inlineContentClass : responsiveContentClass;
}

// A responsive Item spans the list's columns as a subgrid, so its term and details sit in the
// list's shared columns. Below Chrome 117 the browser drops the subgrid declaration, and a fallback
// rule gives an Item that still has `grid-cols-subgrid` its list's template instead, including one
// a consumer sets on the list. The fallback has zero specificity, so a consumer's `grid-cols-*` on
// the Item wins. Each Item sizes the inherited tracks on its own. The default term track depends on
// the list's width alone, so it lines up across Items. An intrinsic template a consumer sets, such
// as `max-content 1fr`, does not. From `sm`, an unbroken details wider than its track widens every
// Item alike, so terms and details still line up, but the details can start farther from the
// inline start than with subgrid, until the term track reaches its cap. The Item draws the rule above itself unless it is the first or its own list, as its
// direct child, writes `data-dividers=false`; a list nested in a divider-less one keeps its rules,
// and the reverse. Only Items draw rules, so the terms or details of one group are never split by
// one. An inline Item is a wrapping flex row. Its term and details start at their longest word and
// grow alike up to their full width, so a short one gives the rest to the other, and a term and its
// details wrap apart only when their two longest words can't share the row: then the
// details moves under its term instead of breaking a word, and breaks one only when it is wider
// than the row. The last term never breaks a word, so a single word wider than the whole row would
// overflow it. An Item's earlier terms and later details take lines of their own, capped at the
// row, so an earlier term does break a word that wide; its last term pairs with its first details,
// as in the responsive layout.
/** One name-value group's class. */
export const descriptionListItemClass = cn(
  "col-span-full grid grid-cols-subgrid border-t first-of-type:border-none [:where([data-dividers=false])>&]:border-none",
  "supports-[not(grid-template-columns:subgrid)]:[:where(&.grid-cols-subgrid)]:grid-cols-[inherit]",
  "[:where([data-layout=inline])>&]:flex [:where([data-layout=inline])>&]:flex-wrap [:where([data-layout=inline])>&]:gap-x-(--surface-gap-md) [:where([data-layout=inline])>&]:border-none"
);

/** The term's class. */
export const descriptionListTermClass = cn(
  "col-start-1 py-(--row-py) pr-(--row-px) text-[color:var(--description-list-term,var(--muted-foreground))]",
  "[:where([data-layout=responsive]>*)>&]:min-w-0 [:where([data-layout=responsive]>*)>&]:wrap-break-word",
  "[:where([data-layout=inline]>*)>&]:max-w-max [:where([data-layout=inline]>*)>&]:shrink-0 [:where([data-layout=inline]>*)>&]:grow [:where([data-layout=inline]>*)>&]:basis-[min-content] [:where([data-layout=inline]>*)>&]:p-0 [:where([data-layout=inline]>*)>&]:wrap-break-word [:where([data-layout=inline]>*)>&]:not-last-of-type:max-w-full [:where([data-layout=inline]>*)>&]:not-last-of-type:basis-full"
);

/** The details' class. */
export const descriptionListDetailsClass = cn(
  "sm:col-start-2 ms-0 py-(--row-py) text-[color:var(--description-list-details,var(--foreground))]",
  "[:where([data-layout=inline]>*)>&]:ms-auto [:where([data-layout=inline]>*)>&]:max-w-max [:where([data-layout=inline]>*)>&]:min-w-0 [:where([data-layout=inline]>*)>&]:grow [:where([data-layout=inline]>*)>&]:basis-[min-content] [:where([data-layout=inline]>*)>&]:py-0 [:where([data-layout=inline]>*)>&]:text-end [:where([data-layout=inline]>*)>&]:wrap-break-word [:where([data-layout=inline]>*)>&]:not-first-of-type:max-w-full [:where([data-layout=inline]>*)>&]:not-first-of-type:basis-full"
);

/** The heading's class: the level-2 type, whatever the heading's tag. */
export const descriptionListHeadingClass = cn("text-lg leading-snug font-medium font-heading text-inherit");
