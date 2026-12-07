"use client";

import { Children, createContext, useContext, useMemo } from "react";
import type { ComponentProps, MouseEvent, ReactElement, ReactNode } from "react";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import { mergeProps } from "@base-ui/react/merge-props";

import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { labelTypeClass } from "@elmeragroup/fuse-core/styles/label-type";

import { definedProps } from "../../internal/defined-props";
import { OWN_CLICK_SELECTOR, selectionReaches } from "../../internal/own-click";
import { selectionItemShellClass } from "../../styles/inner-corner/item";
import { FieldItem } from "../field/field";
import { ItemGroup } from "../item/item";
import { ItemActions, ItemMedia, ItemTitle } from "../item/item-markup";
import { itemVariants } from "../item/item-variants";
import { partitionSubSections } from "./partition-sub-sections";
import { selectionGroupOrientationVariants } from "./selection-item-variants";
import type { SelectionItemGroupOrientation } from "./selection-item-variants";

/** Item's `outline` arm, resolved once at module scope, since the shell always borrows it. */
const outlineItemClass = itemVariants({ variant: "outline" });

// A connected stack's rows share one line per join: every row but the first drops its top border,
// and a checked one pulls itself up one pixel to paint that line itself. The checked test reads the
// control through this row's own label, so a checked row nested in a SubSection does not count. The
// dividers key on an adjacent selection row, not on first or last child, so a lone shell beside a
// Field.Description or Field.Error draws no line. A row with a row after it takes the divider on
// its bottom edge, which outranks the shell's resting edge, at specificity 0,2,0 over 0,1,0, and
// yields to a checked row's whole-box edge at 0,3,1. A checked row takes the checked divider on
// each edge it shares with a row, which outranks that box at 0,4,1. Every other edge keeps the row's own.
const connectedStackClass = cn(
  "rounded-none not-first:border-t-0 first:rounded-t-lg last:rounded-b-lg has-[>label>[data-slot=selection-item-control]_[data-checked]]:not-first:-mt-px has-[>label>[data-slot=selection-item-control]_[data-checked]]:not-first:border-t",
  "[&:has(+[data-selection-item])]:border-b-selection-divider has-[>label>[data-slot=selection-item-control]_[data-checked]]:[&:has(+[data-selection-item])]:border-b-selection-checked-divider has-[>label>[data-slot=selection-item-control]_[data-checked]]:[[data-selection-item]+&]:border-t-selection-checked-divider"
);

// The label's `::before` is the row's click target. With automatic grid lines it covers the
// shell's padding box, so a row whose SubSections are all `mode="hidden"` toggles from its
// bottom inset like a plain row: the sub-section band keeps that 14px inset and lets clicks
// through to the target. Once the band holds a footer that shows, the target shrinks to the
// label row and the band takes its own clicks again, unless `isSubSectionSelectable` keeps the
// whole box. Child combinators keep a selection row nested in a SubSection from counting.
// Both checks read markers a consumer cannot replace: Fuse renders the band with no consumer
// props or `render`, and `Item.Footer`, which takes consumer props, writes `data-item-footer`
// after spreading them. The band checks its own children, so it still takes clicks when a
// Shell `render` wraps the label and the band in another element. The label's check needs the
// row as its parent, and `:where()` keeps that row selector from raising its specificity.
const labelClass = cn(
  "contents cursor-pointer before:absolute before:inset-0 before:-z-1",
  "selection-row-disabled-part:cursor-not-allowed"
);
const labelRowTargetClass = cn(
  "[:where([data-selection-item]:has(>[data-selection-item-band]>div>[data-item-footer]:not([data-item-footer=hidden])))>&]:before:row-[1/2]"
);
const subSectionBandClass = cn(
  "pointer-events-none col-span-full grid grid-cols-subgrid pb-3.5",
  "has-[>div>[data-item-footer]:not([data-item-footer=hidden])]:pointer-events-auto"
);
// With `isSubSectionSelectable`, the band shows the label row's cursor, and the not-allowed one
// while the row is disabled.
const selectableBandClass = cn("cursor-pointer", "selection-row-disabled-part:cursor-not-allowed");

// The row's first line, which the control and Actions center on: one line of the label text
// `--label-text` at `--label-leading` for a plain-text row, which inherits the shell's label type,
// or one line of SelectionItem.Title, `--label-text` at `leading-snug`, once the label row holds
// one. The shell owns it as `--selection-first-line`, so both parts read one value. The title
// test looks through the label only, so a row nested in a SubSection does not count.
const firstLineClass = cn(
  "[--selection-first-line:var(--label-leading)] has-[>label_[data-slot=selection-item-title]]:[--selection-first-line:calc(var(--label-text)*var(--leading-snug))]"
);

// The row's fill, its text and its surface change together, each fill stated as `--surface` and
// `--surface-muted-foreground` beside it: `card-foreground` on the resting `card`, `foreground` on
// the checked `muted`, and on the disabled fill, `disabledShellClass`,
// `--selection-disabled-foreground`, the foreground on neutral `muted` and the muted foreground on
// branded `card`. The disabled hatch is an image over that fill, so a chart's cut-outs take the
// fill beneath it. The text arms set only `--item-foreground`, which the outline Item's one plain
// text utility reads, so a `text-*` in `className` replaces that utility in every state, and the
// label row and SubSection inherit it. Every shell states its own resting value, so a row nested
// in a SubSection does not inherit its parent's state. A description keeps its own muted text, and
// the control keeps its 50% face.
const shellFillClass = cn(
  "bg-card [--item-foreground:--theme(--color-card-foreground)] [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-card)]",
  // oxlint-disable-next-line fuse/forced-state-arm -- the checked control inside shows the state
  "has-[>label>[data-slot=selection-item-control]_[data-checked]]:bg-muted has-[>label>[data-slot=selection-item-control]_[data-checked]]:[--item-foreground:--theme(--color-foreground)] has-[>label>[data-slot=selection-item-control]_[data-checked]]:[--surface-muted-foreground:--theme(--color-muted-foreground)] has-[>label>[data-slot=selection-item-control]_[data-checked]]:[--surface:--theme(--color-muted)]"
);

// The disabled row, by the `selection-row-disabled` variants of fuse.css, which also give the label
// and the selectable band their `not-allowed` cursor. A disabled row fills with the disabled
// background role, checked or not, and that fill also wins over a background class in
// `className`. The 45° hatch alternates 8px transparent bands with 8px of the hatch role: a black
// alpha in neutral themes, transparent in branded ones.
const disabledShellClass = cn(
  "selection-row-disabled:cursor-not-allowed",
  "selection-row-disabled:bg-selection-disabled-background selection-row-disabled:[--surface-muted-foreground:--theme(--color-muted-foreground)] selection-row-disabled:[--surface:--theme(--color-selection-disabled-background)]",
  "selection-row-disabled:bg-[repeating-linear-gradient(45deg,transparent,transparent_8px,--theme(--color-selection-disabled-hatch)_8px,--theme(--color-selection-disabled-hatch)_16px)]",
  "selection-row-disabled:[--item-foreground:--theme(--color-selection-disabled-foreground)]"
);

/**
 * The click router of a row whose SubSection is selectable. A click in the row's own band
 * toggles the row's control, unless it lands on an element that keeps its own click, comes
 * from a portal or a nested row, or ends a text selection that reaches into the band. It reads
 * only the event, so every row shares this one handler. `mergeProps` runs the consumer's
 * `onClick` first; `preventBaseUIHandler()` there skips this.
 */
function selectFromSubSection(event: MouseEvent<HTMLDivElement>): void {
  if (event.defaultPrevented || !(event.target instanceof Element)) {
    return;
  }
  // React bubbles clicks from portals and from rows nested in a SubSection; only a click
  // in this row's own band toggles it.
  const band = event.target.closest("[data-selection-item-band]");
  if (band?.parentElement !== event.currentTarget) {
    return;
  }
  const ownClick = event.target.closest(OWN_CLICK_SELECTOR);
  if (ownClick && band.contains(ownClick)) {
    return;
  }
  if (selectionReaches(band)) {
    return;
  }
  // The label's control is the hidden input. Clicking it toggles without dispatching another
  // click through the row, so ancestors and `onClick` see this one click only. Focusing it
  // moves focus to the visible control, as a click on the label row does, so keyboard
  // navigation continues from the chosen row.
  const label = event.currentTarget.querySelector(":scope > label");
  const control = label instanceof HTMLLabelElement ? label.control : null;
  control?.click();
  control?.focus({ preventScroll: true });
}

/**
 * What a shell sits in. It is `false` outside any selection group. Otherwise it is the enclosing
 * group's `orientation` and `list`, which is `true` for the private `role="list"` card list and
 * `false` for the plain group primitive.
 */
type SelectionItemGroupContextValue = false | { orientation: SelectionItemGroupOrientation; list: boolean };

const SelectionItemGroupContext = createContext<SelectionItemGroupContextValue>(false);

type SelectionGroupLayoutProps = {
  children?: ReactNode;
  orientation: SelectionItemGroupOrientation;
};

/**
 * The package-private layout context `CheckboxGroup` and `RadioGroup` wrap their primitive's
 * children in. A shell placed directly in a plain group then follows the group's `orientation`
 * for its edges: a connected stack when vertical, and a rounded card of its own when
 * horizontal. It adds no `role`. Only `SelectionItemGroup` is a list.
 */
export function SelectionGroupLayout({ children, orientation }: SelectionGroupLayoutProps): ReactElement {
  const value = useMemo(() => ({ orientation, list: false }), [orientation]);
  return <SelectionItemGroupContext.Provider value={value}>{children}</SelectionItemGroupContext.Provider>;
}

type SelectionItemGroupProps = {
  children?: ReactNode;
  /**
   * How the list lays out its rows. `vertical` is a connected `flex-col gap-0` stack. `horizontal`
   * is `flex-row flex-wrap`, `--surface-gap-lg` apart.
   */
  orientation?: SelectionItemGroupOrientation;
};

/**
 * The private list of rows inside `CheckboxItemGroup` and `RadioItemGroup`. `Item.Group` renders
 * the `role="list"`, and a `SelectionItem.Shell` that reads this context defaults to
 * `role="listitem"`. A vertical list is a connected `flex-col gap-0` stack. A horizontal list is
 * `flex-row flex-wrap`, `--surface-gap-lg` apart, with each shell rounded on its own. It is not
 * part of the public `SelectionItem` namespace or entry.
 */
export function SelectionItemGroup({
  children,
  orientation = "vertical",
}: SelectionItemGroupProps): ReactElement {
  const value = useMemo(() => ({ orientation, list: true }), [orientation]);
  return (
    <SelectionItemGroupContext.Provider value={value}>
      <ItemGroup
        // The layout axis, as Card writes it: a vertical stack of selection shells is connected.
        data-direction={orientation}
        className={cn("select-none", selectionGroupOrientationVariants({ orientation }).list())}>
        {children}
      </ItemGroup>
    </SelectionItemGroupContext.Provider>
  );
}

/**
 * A selection row's title, `CheckboxItem.Title` and `RadioItem.Title`, which is the option's name.
 * It sits in its own `selection-item-title` slot because it is label text. It takes the label text size,
 * `--label-text`, in place of `Item.Title`'s fixed `text-sm`. The size carries `leading-snug` as
 * its `/snug` modifier, because a separate `leading-snug` before it would fall to tailwind-merge, which
 * drops a line height that comes before a font size, and the formatter sorts the classes inside a
 * string.
 *
 * Its weight comes from the theme's `--selection-title-weight`, 400 in neutral themes and 500
 * in branded ones, which matches the group legend and `CheckboxCard` titles. Without
 * `themes.css` it is 400 unless the host sets the role. A `className` weight, such as
 * `font-medium`, replaces it.
 */
export function SelectionItemTitle({ className, ...props }: ComponentProps<typeof ItemTitle>): ReactElement {
  return (
    <ItemTitle
      data-slot="selection-item-title"
      className={cn(
        "text-(length:--label-text)/snug font-[number:var(--selection-title-weight,400)]",
        className
      )}
      {...props}
    />
  );
}

/**
 * A selection row's trailing content, such as a price or a badge, in `CheckboxItem.Actions` and
 * `RadioItem.Actions`. Its box is at least one first line of the row tall, the line the control
 * centers on, and its text takes that line height, so one line of text or a badge up to a line
 * tall centers on the title's first line. Wrapped text keeps its first line there and grows the
 * row, and content taller than a line tops flush with the title.
 */
export function SelectionItemActions({
  className,
  ...props
}: ComponentProps<typeof ItemActions>): ReactElement {
  return (
    <ItemActions
      className={cn("min-h-(--selection-first-line) leading-(--selection-first-line)", className)}
      {...props}
    />
  );
}

type SelectionItemShellProps = Omit<ComponentProps<typeof FieldItem>, "className" | "children"> & {
  /** The `data-slot` the row's `Field.Item` root carries, such as `"checkbox-item"` or `"radio-item"`. */
  dataSlot: string;
  /**
   * The control the row selects, such as a `Checkbox`, a `RadioGroupItem` or a `Switch`, in the
   * row's icon slot. `CheckboxItem` and `RadioItem` take no icon. To show one beside the
   * control, pass the control and the icon together here, and hide the icon with `aria-hidden`
   * so the row's title and description stay the control's name.
   */
  control: ReactNode;
  /** Where the control sits in the row: before the content, or after it at `end`. */
  controlPosition?: "start" | "end";
  /**
   * Whether the row shows as disabled, with the `not-allowed` cursor and the theme's
   * `--selection-disabled-background` fill under a 45° hatch striped in
   * `--selection-disabled-hatch`. Neutral themes fill with `--muted` under black stripes at 2%
   * alpha, and branded themes keep the card fill with no stripes. The row's text, its
   * SubSection's included, takes `--selection-disabled-foreground`, which is the foreground in
   * neutral themes and the muted foreground in branded ones. A text color class in `className`
   * still wins, a description keeps its own muted text, and the control dims itself. A row
   * shows the same look without this prop when its group is disabled, or when its control
   * carries `data-disabled`, matches `:disabled` or is `aria-disabled="true"`. It does not
   * disable the control. Disable the control or the group for that.
   */
  isDisabled?: boolean;
  /**
   * Extra classes for the row, merged last. A `px-*` utility sets the card's side inset, and a
   * click in that inset beside the label row toggles the control. The row paints the card fill,
   * `bg-card`, like the other field boxes. A list on a surface that should show through takes a
   * background class such as `bg-background`, which replaces it.
   * The row states its fill as `--surface`, the color a chart's cut-outs paint, so a row that
   * paints another opaque fill restates `--surface` and `--surface-muted-foreground` beside it, such
   * as `className="bg-background [--surface:var(--background)] [--surface-muted-foreground:var(--muted-foreground)]"`.
   * The checked row's `bg-muted` tint and the disabled row's `--selection-disabled-background`
   * fill win over such a class. Set `--selection-disabled-background`, for example to
   * `var(--background)`, to change the disabled fill.
   *
   * The edges and the lines between rows come from the `--selection-*` theme roles, which the
   * Tokens section lists. Stacked rows share one line per join, and a horizontal group's rows
   * are cards of their own with no line between them. Set a role on the element that carries
   * the theme attributes, `<html>` or a `ThemeScope`. For example,
   * `--selection-border: var(--border)` on the `ThemeScope` gives branded rows an outer edge. On a
   * plain wrapper the rows keep the edges the theme element resolved. A checked row below another
   * draws its top edge by pulling itself up 1px, so a margin class on the row can break that edge.
   */
  className?: string;
  /**
   * Band content passed apart from the row children, rendered outside the label before any
   * direct `SelectionItem.SubSection` children. A SubSection inside a wrapper the partition
   * cannot see through goes here. Direct SubSection children need no help, because the
   * shell recognizes them whether a server or a client component wrote them.
   */
  subSections?: ReactNode;
  /**
   * Whether a click on a SubSection's passive parts toggles the control. Those parts are its
   * text, the band around it and the side padding beside it. A click inside a link, button, form field,
   * label or other focusable element in the SubSection stays that element's, and a click
   * that ends a text selection does nothing. The control's accessible name stays the label
   * row, and keyboard and assistive-technology users toggle through the control. Leave it
   * off when the SubSection reveals fields under the control, so a click between those
   * fields does not clear the choice.
   */
  isSubSectionSelectable?: boolean;
  /**
   * The row's content. Direct `SelectionItem.SubSection` children render outside the label, so
   * a field or button in one never toggles the control, and everything else renders in the
   * label row. The row finds a direct SubSection whether a server or a client component wrote
   * it. In a client component, a Fragment, another component or a higher-order component around a
   * SubSection hides it, and it stays inside the label. Pass such a band through `subSections`.
   */
  children?: ReactNode;
};

/**
 * The attributes `CheckboxItem` and `RadioItem` pass to the shell's `Field.Item` root, such as
 * `id`, `style`, `data-*`, ARIA attributes and event handlers. It leaves out what the item
 * owns: its row props, `className`, `children`, the shell wiring and `disabled`, which the
 * item spells `isDisabled`.
 */
export type SelectionItemRootProps = Omit<
  SelectionItemShellProps,
  | "dataSlot"
  | "control"
  | "controlPosition"
  | "isDisabled"
  | "isSubSectionSelectable"
  | "className"
  | "subSections"
  | "children"
  | "disabled"
>;

/**
 * The card row that `CheckboxItem` and `RadioItem` put their control in. It reads `Field.Item`
 * context, so it is a client component. The control and sub-section columns
 * share one parent grid, so the spacer tracks the control slot without measuring it.
 * The shell's side padding is the one horizontal inset, so a `px-*` in `className` sets it.
 * The label is `display: contents`, so its cells are shell grid items and its `::before`
 * is an absolute child of the shell grid. With automatic columns, that pseudo-element
 * spans the shell's padding box, so a click anywhere across the label row toggles the
 * control at any inset. While a SubSection shows, it covers the label row only and the
 * sub-section band keeps its own clicks. While every SubSection is `mode="hidden"`, it
 * covers the whole row, bottom inset included. With `isSubSectionSelectable` it always
 * covers the whole row, and a click on the band's passive parts toggles the control.
 * Nothing clips, so a focus ring at a zero inset paints whole.
 *
 * The shell's 1px edge is the theme's `--selection-border`, not Item's outline `--border`. It is
 * `--border` in neutral themes and a zero-alpha color in branded ones, which keeps the border's
 * geometry but draws no line. A checked shell paints its edge in the theme's
 * `--selection-checked-border`, which is `--primary` in neutral themes and the resting
 * `--selection-border` in branded ones, whose radio card shows the selection through its control
 * alone.
 *
 * Vertical and default shells, in either group shape or outside any group, collapse borders with
 * `not-first:border-t-0`, so one line divides two rows. The bottom edge of a row with another
 * row after it is the theme's `--selection-divider`, and a checked row's edges shared with another
 * row are its `--selection-checked-divider`. Neutral themes alias them to the row's own edges, so
 * a checked row stays boxed in `--primary`. Branded themes draw both in `--border`. Stacked rows
 * keep a gray separator, checked or not, while the sides, the stack's outer top and bottom and a
 * lone row beside other Field parts stay transparent. A checked non-first shell repaints its top
 * border by pulling itself up one pixel, through
 * `has-[>label>[data-slot=selection-item-control]_[data-checked]]:not-first:-mt-px`, instead of
 * a z-index lift, so `className` margin overrides can break that edge. Horizontal item groups render
 * individually rounded full-border cards with no vertical border collapse, no divider and no
 * checked negative margin. The checked selectors read only the row's own control, through
 * `>label>`, so a checked row nested in a SubSection cannot repaint the shell.
 *
 * A disabled shell, through `isDisabled`, a disabled group or its own disabled control, fills
 * with the theme's `--selection-disabled-background` under a hatch of
 * `--selection-disabled-hatch`, which outweighs the checked fill and a background class and
 * leaves the checked border, joins and pull-up alone. The row's text, its SubSection's included,
 * takes `--selection-disabled-foreground`, and the control dims itself at 50%. A text color class
 * in `className` wins over the resting, checked and disabled text alike.
 *
 * It publishes `--inner-corner`, its corner less its border and padding, for parts that round with
 * `rounded-inner`.
 */
export function SelectionItemShell({
  dataSlot,
  control,
  controlPosition = "start",
  isDisabled,
  className,
  subSections: passedSubSections,
  isSubSectionSelectable = false,
  children,
  ...props
}: SelectionItemShellProps): ReactElement {
  const groupLayout = useContext(SelectionItemGroupContext);
  const inItemGroup = groupLayout !== false && groupLayout.list;
  const connectedStack = groupLayout === false || groupLayout.orientation !== "horizontal";
  const { row: rowChildren, subSections: directSubSections } = partitionSubSections(children);
  const hasSubSection = Children.toArray(passedSubSections).length > 0 || directSubSections.length > 0;
  const controlAtEnd = controlPosition === "end";

  const rowCellClass = cn("self-start pt-3.5", hasSubSection ? null : "pb-3.5");
  // The slot's content box is one first line of the row tall and centers the control in it, so
  // the control sits on the first line at either density. Its height replaces icon media's
  // Item.Title line, which is 14px type, for SelectionItem.Description and the public
  // Item.Description alike.
  const controlSlot = (
    <ItemMedia
      variant="icon"
      data-slot="selection-item-control"
      className={cn(rowCellClass, "box-content h-(--selection-first-line)")}>
      {control}
    </ItemMedia>
  );
  const rowCluster = (
    <div className={cn("flex min-w-0 items-start gap-2.5", rowCellClass)}>{rowChildren}</div>
  );
  const spacer = <span aria-hidden />;
  // Separate child positions give each source its own key space; one merged array
  // would repeat the `.0` keys that the two `Children.toArray` calls assign independently.
  // The band ignores pointers until a footer shows, so the cluster takes them back: content in
  // a SubSection that `subSections` passes inside a wrapper stays clickable. A hidden footer
  // turns them off for itself.
  const subCluster = (
    <div className="pointer-events-auto min-w-0">
      {passedSubSections}
      {directSubSections}
    </div>
  );

  return (
    <FieldItem
      {...definedProps({
        ...props,
        role: props.role ?? (inItemGroup ? "listitem" : undefined),
        ...(isSubSectionSelectable
          ? mergeProps<"div">({ onClick: selectFromSubSection }, { onClick: props.onClick })
          : null),
        // The row writes the attribute itself, because Field.Item's `disabled` prop would
        // disable the control through FieldItemContext.
        ...(isDisabled ? { "data-disabled": "" } : null),
      })}
      data-slot={dataSlot}
      data-selection-item=""
      className={cn(
        outlineItemClass,
        selectionItemShellClass,
        labelTypeClass,
        firstLineClass,
        "relative isolate box-border grid items-stretch gap-0 gap-x-2.5 border-selection-border py-0 transition-colors has-[>label>[data-slot=selection-item-control]_[data-checked]]:border-selection-checked-border",
        shellFillClass,
        controlAtEnd ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[auto_minmax(0,1fr)]",
        // Item's root is `w-full`, so in a horizontal group each card would wrap onto a line of its
        // own. `flex-1` starts every card at zero width and grows them equally, so the cards share
        // the line and wrap only below their content's narrowest width.
        connectedStack ? connectedStackClass : "flex-1 rounded-lg",
        disabledShellClass,
        className
      )}>
      <FieldPrimitive.Label className={cn(labelClass, isSubSectionSelectable ? null : labelRowTargetClass)}>
        {controlAtEnd ? (
          <>
            {rowCluster}
            {controlSlot}
          </>
        ) : (
          <>
            {controlSlot}
            {rowCluster}
          </>
        )}
      </FieldPrimitive.Label>
      {hasSubSection ? (
        <div
          data-slot="selection-item-sub-sections"
          data-selection-item-band=""
          className={cn(subSectionBandClass, isSubSectionSelectable ? selectableBandClass : null)}>
          {controlAtEnd ? (
            <>
              {subCluster}
              {spacer}
            </>
          ) : (
            <>
              {spacer}
              {subCluster}
            </>
          )}
        </div>
      ) : null}
    </FieldItem>
  );
}

SelectionItemShell.displayName = "SelectionItem.Shell";
SelectionItemTitle.displayName = "SelectionItem.Title";
SelectionItemActions.displayName = "SelectionItem.Actions";
