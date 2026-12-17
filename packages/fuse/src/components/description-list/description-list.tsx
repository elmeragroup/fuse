import type { ComponentProps, ReactElement } from "react";

import {
  descriptionListContentClass,
  descriptionListDetailsClass,
  descriptionListItemClass,
  descriptionListTermClass,
} from "@elmeragroup/fuse-core/components/description-list/description-list-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { DescriptionListHeading } from "./description-list-heading";

/** Props for `DescriptionList.Root`, a native `div`'s props. */
export type DescriptionListRootProps = ComponentProps<"div">;
/** Props for `DescriptionList.Content`, a native `dl`'s props with `layout` and `dividers`. */
export type DescriptionListContentProps = ComponentProps<"dl"> & {
  /**
   * How each Item's terms and details sit. `responsive` stacks the details under the term on
   * phones and sets them in two columns from `sm` up, with a rule between Items.
   *
   * `inline` is for label and value rows in receipts, order summaries and price boxes. Each Item
   * shares its own row between its term and details, with the details at the end of the row.
   * When the two do not fit on one line, both wrap within the row. Only when the term's longest
   * word and the details' longest word cannot share the row does the details move under its term,
   * and a word wider than the whole row then breaks in the details. Inline rows take the label
   * type, follow density as field labels do, space with the small surface gap and have no rules.
   * The term is not muted: add `text-muted-foreground` to a term to mute it, or `font-medium` to a
   * details to stress it. To group rows, use one inline list per group. Consecutive inline lists
   * space with the large surface gap.
   *
   * A color class on a term or details wins in both layouts. To override the inline cells'
   * padding, sizing and alignment, use a `[:where([data-layout=inline]>*)>&]:` class or a CSS
   * rule. To override an inline Item's row, wrap and gap, use a `[:where([data-layout=inline])>&]:`
   * class.
   */
  layout?: "responsive" | "inline";
  /**
   * Whether a responsive list draws a rule above every Item but the first. Pass `false` for a list
   * whose rows need no rules, such as one inside a card that already separates it. It reaches only
   * this list's own Items, so a list nested inside keeps its own rules. An inline list draws no
   * rules either way.
   */
  dividers?: boolean;
  /**
   * The list's Items. Wrap each term and its details in a `DescriptionList.Item`, the `<div>`
   * HTML allows around one name-value group. Do not mix Items with bare terms and details. HTML
   * forbids it, the inline layout styles cells only inside an Item, and rules fall between Items.
   */
  children?: ComponentProps<"dl">["children"];
};
/** Props for `DescriptionList.Item`, a native `div`'s props. */
export type DescriptionListItemProps = ComponentProps<"div"> & {
  /**
   * The group's terms and details. An Item can hold several terms of one details, or several
   * details of one term. Its last term pairs with its first details, and earlier terms and later
   * details take rows of their own.
   */
  children?: ComponentProps<"div">["children"];
};
/** Props for `DescriptionList.Term`, a native `dt`'s props. */
export type DescriptionListTermProps = ComponentProps<"dt"> & {
  /**
   * The term. It wraps at its spaces and hyphens, so a hyphenated label such as `Målepunkt-ID` can
   * split at the hyphen beside a long value. Write it with a non-breaking hyphen, U+2011, to keep
   * it whole where it fits its column. A word wider than the column breaks inside it.
   */
  children?: ComponentProps<"dt">["children"];
};
/** Props for `DescriptionList.Details`, a native `dd`'s props. */
export type DescriptionListDetailsProps = ComponentProps<"dd"> & {
  /**
   * The value. In a `layout="inline"` list, it wraps between its words beside its term. There, an
   * email address too wide to sit beside its term moves under it whole, and one wider than the row
   * breaks inside it. Put a `<wbr>` before the `@` to let it break at the `@` instead, which often
   * keeps it beside its term.
   */
  children?: ComponentProps<"dd">["children"];
};
export type { DescriptionListHeadingProps } from "./description-list-heading";

/**
 * A semantic `<dl>`, `<dt>` and `<dd>` list. It is a server compound with no state, handlers or
 * browser APIs. `Heading` is a client `useRender` part, so other outline levels stay possible
 * without making this module a client boundary.
 */
function DescriptionListRoot(props: DescriptionListRootProps): ReactElement {
  return <div data-slot="description-list" {...props} />;
}

function DescriptionListContent({
  className,
  layout = "responsive",
  dividers = true,
  ...props
}: DescriptionListContentProps): ReactElement {
  return (
    <dl
      data-slot="description-list-content"
      data-layout={layout}
      // Rules are the responsive default, so only their absence is written: the Items read
      // `data-dividers=false` and nothing reads a `true`. `false` is true of an inline list too,
      // which never draws rules, so the attribute is written whatever the layout.
      {...(dividers ? null : { "data-dividers": "false" })}
      className={cn(descriptionListContentClass(layout), className)}
      {...props}
    />
  );
}

function DescriptionListItem({ className, ...props }: DescriptionListItemProps): ReactElement {
  return (
    <div data-slot="description-list-item" className={cn(descriptionListItemClass, className)} {...props} />
  );
}

function DescriptionListTerm({ className, ...props }: DescriptionListTermProps): ReactElement {
  return (
    <dt data-slot="description-list-term" className={cn(descriptionListTermClass, className)} {...props} />
  );
}

function DescriptionListDetails({ className, ...props }: DescriptionListDetailsProps): ReactElement {
  return (
    <dd
      data-slot="description-list-details"
      className={cn(descriptionListDetailsClass, className)}
      {...props}
    />
  );
}

DescriptionListRoot.displayName = "DescriptionList.Root";
DescriptionListContent.displayName = "DescriptionList.Content";
DescriptionListItem.displayName = "DescriptionList.Item";
DescriptionListTerm.displayName = "DescriptionList.Term";
DescriptionListDetails.displayName = "DescriptionList.Details";

export const DescriptionList = {
  Root: DescriptionListRoot,
  Heading: DescriptionListHeading,
  Content: DescriptionListContent,
  Item: DescriptionListItem,
  Term: DescriptionListTerm,
  Details: DescriptionListDetails,
};
