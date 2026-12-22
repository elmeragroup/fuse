/**
 * Fuse's SelectionItem for Effect UI: the selectable card row that CheckboxItem and RadioItem put
 * their control in, with its title, description, content, actions and SubSection parts.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Effect UI's `Html` as the kit builds its own. `Shell` takes
 *   the control, the label row's content and the SubSection bands as the consumer's views, and the
 *   control's value lives in the consumer's model through the control's own messages. `Title`,
 *   `Description`, `Content` and `Actions` are parts that take the consumer's builder and return
 *   it, so the consumer chains classes, attributes and children on it.
 * - Parts: the row root carries the `data-slot` the caller names, such as `checkbox-item`, with
 *   `data-selection-item`, then a `<label>` around the `selection-item-control` slot and the label
 *   row, then the `selection-item-sub-sections` band, as React Fuse draws them. The parts are
 *   `selection-item-title`, `selection-item-description`, `item-content`, `item-actions` and
 *   `item-footer`, from core's recipes and its shell classes.
 * - Name: the `<label>` around the control names it with the label row's text, as React Fuse's
 *   `Field.Label` does. A SubSection sits outside the label, so a field or button in one never
 *   toggles the control. At `end`, once mounted, the label points `for` at the control, giving it
 *   an id when it has none and following a new control or id, so a button in the label row before
 *   it, such as one in `Actions`, takes neither the label's name nor its clicks. React Fuse's
 *   label always points at the control's id.
 * - Group layout: a row reads the nearest CheckboxGroup, CheckboxItemGroup, RadioGroup or
 *   RadioItemGroup above it at any depth, as React Fuse's context does. Inside a vertical group,
 *   or outside any group, rows join into one card; inside a horizontal group each row is a card of
 *   its own; inside an item group's list each row is a `listitem`.
 * - Disabled: `disabled` draws the disabled row, as React Fuse's `isDisabled` does, and the row
 *   also shows it while its control is disabled, through the `selection-row-disabled` variants.
 *   It does not disable the control.
 * - Selectable SubSection: with `subSectionSelectable`, a click on a SubSection's passive parts
 *   clicks the label's control and focuses it, through core's `selectFromSubSection`, as React
 *   Fuse's does. A click whose default is already prevented when it reaches the row does nothing.
 *
 * **Decided differences from React Fuse**
 *
 * - The label row's content and the SubSections are separate options, `children` and
 *   `subSections`. React Fuse finds direct `SubSection` children among the row's children; a view
 *   here has no element types to read, and the caller names each band where it draws it.
 * - `disabled` and `subSectionSelectable` are the kit's spellings of React Fuse's `isDisabled` and
 *   `isSubSectionSelectable`. The row root is the consumer's `element`, `h.div` when left out, in
 *   place of `className` and the spread props: a class chained on it wins over the shell's classes,
 *   as React Fuse's `className` does.
 * - The control a selectable SubSection clicks is the kit's `<button>`, whose click bubbles through
 *   the row as a second click. React Fuse clicks Base UI's hidden input, which dispatches none.
 */
import * as Function from "effect/Function";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { itemActionsClass } from "@elmeragroup/fuse-core/components/item/item-class";
import { ITEM_DESCRIPTION_CLASSES } from "@elmeragroup/fuse-core/components/item/item-description-classes";
import { ITEM_TITLE_CLASSES } from "@elmeragroup/fuse-core/components/item/item-title-classes";
import {
  connectedStackClass,
  controlSlotClass,
  disabledShellClass,
  firstLineClass,
  labelClass,
  labelRowTargetClass,
  outlineItemClass,
  ownCardClass,
  rowCellClass,
  rowClusterClass,
  selectableBandClass,
  selectionActionsClass,
  selectionDescriptionClass,
  selectionTitleClass,
  shellBoxClass,
  shellColumnsClass,
  shellFillClass,
  subClusterClass,
  subSectionBandClass,
} from "@elmeragroup/fuse-core/components/selection-item/selection-item-classes";
import { isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import { selectFromSubSection } from "@elmeragroup/fuse-core/dom/sub-section-click";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selectionItemShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/item";
import { labelTypeClass } from "@elmeragroup/fuse-core/styles/label-type";

import { elementMount, mountPart } from "./internal/element-mount";
import { SelectionLayoutReader } from "./internal/selection-layout";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { Item } from "./item";

const RouteSubSectionClicks = elementMount("Fuse.SelectionItem.RouteSubSectionClicks", (row) => {
  const route = (event: MouseEvent) => selectFromSubSection(event, row);
  row.addEventListener("click", route);
  return () => row.removeEventListener("click", route);
});

/**
 * The selectable SubSection's click routing as a headless part, as the kit draws its own behavior:
 * `root` adds the routing's mount in a layer of its own, so a consumer's `onMount` on the row's
 * `element` keeps its slot and both run.
 */
const SubSectionClicks = mountPart("FuseSelectionItemSubSectionClicks", RouteSubSectionClicks);

/** The elements a `<label>` can name, the first of which an unpointed label names. */
const LABELABLE = "button, input:not([type='hidden']), meter, output, progress, select, textarea";

/** The count of ids given to controls that had none, so each id is unique in the document. */
let controlIds = 0;

/**
 * Points the label around the control slot at the control inside it, giving the control an id when
 * it has none. A label with no `for` names its first labelable descendant, which at `end` is a
 * button in the label row, such as one in `Actions`, rather than the control. It points again
 * whenever the slot's control or its id changes.
 */
const LabelControl = elementMount("Fuse.SelectionItem.LabelControl", (slot) => {
  const label = slot.parentElement;
  if (!isHTMLElementNamed(label, "label")) return Function.constVoid;
  const point = () => {
    const control = slot.querySelector(LABELABLE);
    if (control === null) {
      label.removeAttribute("for");
      return;
    }
    if (control.id === "") control.id = `fuse-selection-control-${++controlIds}`;
    if (label.htmlFor !== control.id) label.htmlFor = control.id;
  };
  point();
  const observer = new MutationObserver(point);
  observer.observe(slot, { subtree: true, childList: true, attributes: true, attributeFilter: ["id"] });
  return () => {
    observer.disconnect();
    label.removeAttribute("for");
  };
});

/** Where the control sits in the row: before the content, or after it at `end`. */
export type SelectionItemControlPosition = "start" | "end";

/** How a SubSection shows: always, collapsed, or revealed with a transition. */
export type SelectionItemSubSectionMode = "default" | "hidden" | "visible";

/** Options for `SelectionItem.Shell`. */
export type SelectionItemShellOptions<Msg, RV> = {
  /** The row's key among its siblings, as a kit component's. */
  readonly key?: string | undefined;
  /** The `data-slot` the row's root carries, such as `"checkbox-item"` or `"radio-item"`. */
  readonly slot: string;
  /**
   * The control the row selects, such as a Fuse `Checkbox`, in the row's control slot inside the
   * label. The label row's text names it.
   */
  readonly control: View.Input<NoInfer<Msg>, RV>;
  /** Where the control sits. `start` when left out. */
  readonly controlPosition?: SelectionItemControlPosition | undefined;
  /**
   * Whether the row shows as disabled: the `not-allowed` cursor, the theme's
   * `--selection-disabled-background` fill under its hatch, and `--selection-disabled-foreground`
   * text. The row shows it without this option while its control is disabled. It does not disable
   * the control.
   */
  readonly disabled?: boolean | undefined;
  /**
   * Whether a click on a SubSection's text, band or side padding toggles the control. Links,
   * buttons, fields and other focusable elements in it keep their own clicks. Leave it off when the
   * SubSection reveals fields under the control.
   */
  readonly subSectionSelectable?: boolean | undefined;
  /**
   * The row's root, `h.div` when left out. A class chained on it wins over the shell's, and its
   * attributes land on the row.
   */
  readonly element?: TagBuilder<Msg, RV, "div"> | undefined;
  /** The label row's content, such as `SelectionItem.Content` with a title, then `Actions`. */
  readonly children: View.Input<NoInfer<Msg>, RV>;
  /**
   * The bands below the label row, outside the label, each a `SelectionItem.SubSection`. A `null`
   * band draws nothing, and the row opens no band while none draws.
   */
  readonly subSections?: ReadonlyArray<View.Input<NoInfer<Msg>, RV>> | undefined;
};

/** The attributes the shell writes on its row: its slot and marker, and its role and state when they apply. */
type ShellAttributes = {
  "data-slot": string;
  "data-selection-item": "";
  role?: "listitem";
  "data-disabled"?: "";
};

const isDrawn = <Msg, R>(band: View.Input<Msg, R>): boolean =>
  band !== null && band !== undefined && band !== false && band !== "";

/**
 * The card row a selection control sits in. It reads the nearest selection group's layout for its
 * edges and role, and returns that reader's result.
 *
 * @template Msg - The message the row's content sends.
 * @template RV - What the content requires.
 * @param h - The consumer's view helper.
 * @param options - The row's slot, control, content and bands.
 * @returns The row.
 */
const Shell = <Msg, RV = never>(h: Html.H<Msg>, options: SelectionItemShellOptions<Msg, RV>) => {
  const position = options.controlPosition ?? "start";
  const selectable = options.subSectionSelectable === true;
  const bands = (options.subSections ?? []).filter(isDrawn);
  const hasSubSection = bands.length > 0;
  const rowCell = rowCellClass(hasSubSection);
  // The keys let a change of `controlPosition` move these parts, so a SubSection's field keeps its text.
  const slot = Item.Media(h.div.key("control").class(cn(rowCell, controlSlotClass)), {
    variant: "icon",
  }).attr("data-slot", "selection-item-control");
  const controlSlot = (position === "end" ? slot.onMount(LabelControl()) : slot).children(options.control);
  const rowCluster = h.div.key("row").class(cn(rowClusterClass, rowCell)).children(options.children);
  const spacer = h.span.key("spacer").attr("aria-hidden", "true");
  const subCluster = h.div
    .key("sub-sections")
    .class(subClusterClass)
    .children(...bands);
  // One reader serves every family's rows, so its key starts with the row's slot: an unkeyed
  // checkbox row and an unkeyed radio row in one view are then two paths.
  return SelectionLayoutReader(h, {
    key: options.key === undefined ? options.slot : `${options.slot}:${options.key}`,
    view: ({ layout }) => {
      const connectedStack = layout?.orientation !== "horizontal";
      const attributes: ShellAttributes = { "data-slot": options.slot, "data-selection-item": "" };
      if (layout?.list === true) attributes.role = "listitem";
      if (options.disabled === true) attributes["data-disabled"] = "";
      const root = styled(
        options.element ?? h.div,
        cn(
          outlineItemClass,
          selectionItemShellClass,
          labelTypeClass,
          firstLineClass,
          shellBoxClass,
          shellFillClass,
          shellColumnsClass[position],
          connectedStack ? connectedStackClass : ownCardClass,
          disabledShellClass
        ),
        attributes
      );
      const row = root.children(
        h.label
          .class(cn(labelClass, selectable ? null : labelRowTargetClass))
          .children(position === "end" ? [rowCluster, controlSlot] : [controlSlot, rowCluster]),
        hasSubSection
          ? h.div
              .attrs({ "data-slot": "selection-item-sub-sections", "data-selection-item-band": "" })
              .class(cn(subSectionBandClass, selectable ? selectableBandClass : null))
              .children(position === "end" ? [subCluster, spacer] : [spacer, subCluster])
          : null
      );
      // The routing's owner stays whether or not the row is selectable, so turning the option on or
      // off keeps the row's nodes.
      return SubSectionClicks(h, { view: (clicks) => (selectable ? clicks.root(row) : row) });
    },
  });
};

/**
 * A row's title, the option's name, in the `selection-item-title` slot at the label text size and
 * the theme's `--selection-title-weight`. A class chained on it wins.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @returns The builder, styled.
 */
const Title = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cn(ITEM_TITLE_CLASSES, selectionTitleClass), { "data-slot": "selection-item-title" });

/**
 * A row's supporting text, in the `selection-item-description` slot. It sits inside the label, so
 * it is part of the control's name, and it shows every line.
 *
 * @param element - The consumer's builder, such as `h.p`.
 * @returns The builder, styled.
 */
const Description = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cn(ITEM_DESCRIPTION_CLASSES, selectionDescriptionClass), {
    "data-slot": "selection-item-description",
  });

/**
 * A row's trailing content, such as a price or a badge, at least one first line of the row tall,
 * so one line of text centers on the title's first line when it sits beside the title.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @returns The builder, styled.
 */
const Actions = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cn(itemActionsClass, selectionActionsClass), { "data-slot": "item-actions" });

/**
 * A band below the row's label row, outside the label: Item's footer, with its `mode`. `hidden`
 * collapses it, clips it and makes it inert, and switching between `hidden` and `visible`
 * animates its height. Pass it in the shell's `subSections`. A SubSection with no children draws
 * nothing, so it opens no band.
 *
 * @template Msg - The message its content sends.
 * @template RV - What its content requires.
 * @param h - The consumer's view helper.
 * @param options - The `mode`, `default` when left out, and the children.
 * @returns The band, or `null` with no children.
 */
const SubSection = <Msg, RV = never>(
  h: Html.H<Msg>,
  options: {
    readonly mode?: SelectionItemSubSectionMode | undefined;
    readonly children: View.Input<NoInfer<Msg>, RV>;
  }
) => {
  const children = options.children;
  if (!isDrawn(children) || (Array.isArray(children) && children.length === 0)) return null;
  return Item.Footer(h, {
    element: h.div.attr("data-selection-item-sub-section", ""),
    mode: options.mode,
    children,
  });
};

/**
 * The selectable card row and its parts. CheckboxItem and a radio group's `radioItem` draw their
 * rows with `Shell`, and their content with the same parts.
 */
export const SelectionItem = { Shell, Title, Description, Content: Item.Content, Actions, SubSection };
