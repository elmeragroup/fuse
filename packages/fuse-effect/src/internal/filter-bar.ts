/**
 * DataTableFilter's bar: the Trigger, the chip strip and Clear inside the kit's `Toolbar`, one Tab
 * stop with arrow-key roving. Each chip is a toolbar group of its segments: the Subject, the
 * Operator, a Select, the Value, a trigger of the shared value popover, and Remove.
 */
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { Toolbar as KitToolbar } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { isToggleOn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { chipIcons, summarize } from "@elmeragroup/fuse-core/components/data-table-filter/filter-summary";
import { createStripPress } from "@elmeragroup/fuse-core/dom/data-table-filter/strip-press";
import { scrollStripOnWheel } from "@elmeragroup/fuse-core/dom/data-table-filter/strip-wheel";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "../button";
import { Funnel, X, XCircle } from "../icons";
import type { SelectParts } from "../select";
import { elementMount, mountPart } from "./element-mount";
import type { ChipFilter, FilterContext } from "./filter-context";
import type { MenuParts, PopoverParts } from "./filter-overlay-frame";
import { Intent } from "./filter-state";
import { drawOperatorSelect } from "./filter-value-list";
import { nodesOf, replaceNodes, walkNodes } from "./view-tree";

/**
 * What a part draws: one node, which may hold a kit component, or nothing.
 *
 * @template Msg - The message the view sends.
 */
export type Drawn<Msg> = View.Content<Msg, never> | null;

/** The kit toolbar's parts. */
export type ToolbarParts = Component.Headless.Parts<typeof KitToolbar>;

/**
 * A ghost Button for a Select's trigger, as React Fuse's operator renders its Select trigger as a
 * ghost Button: Fuse's Select writes its own trigger recipe, which this Button's class replaces.
 * The class is written by a hook registered before every recipe's, so it runs last and wins.
 *
 * @template Msg - The message the view sends.
 * @param h - The view helper.
 * @param extra - The part's own classes.
 * @param disabled - Whether the bar disables it.
 * @returns The Button.
 */
export const ghostTriggerButton = <Msg>(h: Html.H<Msg>, extra: string, disabled = false) =>
  Button(h, {
    variant: "ghost",
    size: "sm",
    props: disabledProps(disabled),
    element: h.button.forward((node) =>
      node.attr("class", cn(buttonVariants({ variant: "ghost", size: "sm" }), extra))
    ),
  });

/**
 * A disabled bar's Button props: disabled and still focusable, as Base UI's toolbar items stay in
 * the order. The kit toolbar's own mark gives way to the Button's state, so each Button carries it.
 *
 * @param disabled - Whether the bar is disabled.
 * @returns The props, or none.
 */
const disabledProps = (disabled: boolean) =>
  disabled ? { disabled: true, focusableWhenDisabled: true } : undefined;

/** The Button's own marks, which the Select's trigger part writes over. */
export const GHOST_BUTTON_MARKS = { "data-size": "sm", "data-skeleton-part": "button" } as const;

/** The toolbar item of the Trigger. */
const TRIGGER_ITEM = "trigger";

/** The toolbar item of Clear. */
const CLEAR_ITEM = "clear";

/** A chip's toolbar group and its segments' items. */
const chipGroup = (fieldId: string): string => `chip:${fieldId}`;
const operatorItem = (fieldId: string): string => `operator:${fieldId}`;
const valueItem = (fieldId: string): string => `value:${fieldId}`;
const removeItem = (fieldId: string): string => `remove:${fieldId}`;

/**
 * Whether a chip shows only its name and Remove: a toggle that is on, unless its value popover is
 * open, where it keeps its whole sentence until the popover closes.
 */
const showsNameOnly = <Row>(chip: ChipFilter<Row>, editing: string | null): boolean =>
  isToggleOn(chip.field, chip.value) && editing !== chip.id;

/** One toolbar item, as the kit's toolbar lists it. */
type ToolbarItem = { readonly value: string; readonly group?: string; readonly disabled?: boolean };

/** A chip's segment, which a chip template draws. */
type Segment = "subject" | "operator" | "value" | "remove";

/** The part a stand-in node holds the place of in a composition. */
type Slot<Row, Msg> =
  | { readonly kind: "trigger"; readonly label: string | undefined }
  | { readonly kind: "chips"; readonly chips: ReadonlyMap<string, ReadonlyArray<View.Node<Msg, never>>> }
  | { readonly kind: "clear" }
  | { readonly kind: "segment"; readonly segment: Segment; readonly chip: ChipFilter<Row> };

/** Each stand-in a composition drew, and the part it holds the place of. */
type StandIns<Row, Msg> = ReadonlyMap<View.Node<Msg, unknown>, Slot<Row, Msg>>;

/**
 * A bar's composition, evaluated once: its nodes with a stand-in wherever it draws a part, what
 * each stand-in holds the place of, and the toolbar's items and groups in the order the nodes draw
 * the parts.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type BarLayout<Row, Msg> = {
  readonly nodes: ReadonlyArray<View.Node<Msg, never>>;
  readonly standIns: StandIns<Row, Msg>;
  readonly items: ReadonlyArray<ToolbarItem>;
  readonly groups: ReadonlyArray<{ readonly value: string }>;
};

/**
 * Visits each stand-in in `nodes`, in the order the nodes draw them, through what `walkNodes`
 * reaches. A part inside a headless child's `view` or a `fallback` is not drawn.
 */
const visitStandIns = <Row, Msg, R>(
  nodes: ReadonlyArray<View.Node<Msg, R>>,
  standIns: StandIns<Row, Msg>,
  visit: (slot: Slot<Row, Msg>) => void
): void => {
  walkNodes(nodes, (node) => {
    const slot = standIns.get(node);
    if (slot === undefined) return "enter";
    visit(slot);
    return "skip";
  });
};

/**
 * `nodes` with each stand-in replaced by what `draw` gives for its part, through what `walkNodes`
 * reaches. A node that holds no stand-in stays the same object.
 */
const fillStandIns = <Row, Msg, R>(
  nodes: ReadonlyArray<View.Node<Msg, R>>,
  standIns: StandIns<Row, Msg>,
  draw: (slot: Slot<Row, Msg>) => Drawn<Msg>
): ReadonlyArray<View.Node<Msg, R>> =>
  replaceNodes(nodes, (node) => {
    const slot = standIns.get(node);
    return slot === undefined ? undefined : nodesOf(draw(slot));
  });

/**
 * Evaluates a bar's composition once, with parts that each draw a stand-in node, so the toolbar's
 * items come from the layout the composition returns: a template that builds a chip's Operator and
 * leaves it out keeps it out of the roving too. The bar then fills the same layout with its parts.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param compose - The bar's content from its parts.
 * @returns The layout.
 */
export const layoutBar = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  compose: (bar: BarParts<Row, Msg>) => View.Input<Msg, never>
): BarLayout<Row, Msg> => {
  const standIns = new Map<View.Node<Msg, never>, Slot<Row, Msg>>();
  const standIn = (slot: Slot<Row, Msg>) => {
    // A stand-in that reaches the page, from a headless child's `view` or a `fallback`, draws nothing.
    const node: View.Node<Msg, never> = View.toNode(ctx.h.span.attr("hidden", ""));
    standIns.set(node, slot);
    return node;
  };
  const segment = (chip: ChipFilter<Row>, part: Segment) => standIn({ kind: "segment", segment: part, chip });
  const chipParts = (chip: ChipFilter<Row>): ChipParts<Row, Msg> => {
    const named = showsNameOnly(chip, ctx.editing);
    return {
      chip,
      subject: () => segment(chip, "subject"),
      operator: () => (named ? null : segment(chip, "operator")),
      value: () => (named ? null : segment(chip, "value")),
      remove: () => segment(chip, "remove"),
    };
  };
  const nodes = nodesOf(
    compose({
      trigger: (options = {}) => standIn({ kind: "trigger", label: options.label }),
      chips: (options = {}) =>
        standIn({
          kind: "chips",
          chips: new Map(
            ctx.chips.map((chip) => [chip.id, nodesOf((options.chip ?? defaultChip)(chipParts(chip)))])
          ),
        }),
      clear: () => (ctx.filters.length === 0 ? null : standIn({ kind: "clear" })),
    })
  );
  const items: Array<ToolbarItem> = [];
  const groups: Array<{ readonly value: string }> = [];
  const visit = (slot: Slot<Row, Msg>): void => {
    switch (slot.kind) {
      case "trigger":
        items.push({ value: TRIGGER_ITEM });
        return;
      case "clear":
        items.push({ value: CLEAR_ITEM });
        return;
      case "chips":
        for (const chip of ctx.chips) {
          groups.push({ value: chipGroup(chip.id) });
          visitStandIns(slot.chips.get(chip.id) ?? [], standIns, visit);
        }
        return;
      case "segment": {
        const group = chipGroup(slot.chip.id);
        if (slot.segment === "operator") {
          items.push({ value: operatorItem(slot.chip.id), group, disabled: slot.chip.ghost });
        } else if (slot.segment === "value") items.push({ value: valueItem(slot.chip.id), group });
        else if (slot.segment === "remove") items.push({ value: removeItem(slot.chip.id), group });
        return;
      }
    }
  };
  visitStandIns(nodes, standIns, visit);
  return { nodes, standIns, items, groups };
};

/** A chip's segments when its template leaves them out: Subject, Operator, Value and Remove. */
const defaultChip = <Row, Msg>(parts: ChipParts<Row, Msg>): View.Input<Msg, never> => [
  parts.subject(),
  parts.operator(),
  parts.value(),
  parts.remove(),
];

/**
 * The chip strip's press and scrolling, as a headless part, as React Fuse's
 * `DataTableFilter.Chips` handles them: a vertical wheel turn scrolls the strip sideways until it
 * reaches an end, a control that keyboard focus reaches scrolls into view clear of the faded ends,
 * and a pointer press reserves space for each chip until its click, even if an editor closes
 * and removes a ghost or applies a draft that shrinks the pressed chip.
 */
const ChipStrip = mountPart(
  "FuseDataTableFilterChipStrip",
  elementMount("Fuse.DataTableFilter.ScrollChipStrip", (strip) => {
    const stopWheel = scrollStripOnWheel(strip);
    const press = createStripPress();
    const onPointerDown = (event: PointerEvent) => {
      press.startPointer(event, strip);
      for (const chip of strip.children) {
        if (isHTMLElement(chip)) press.holdChip(chip);
      }
    };
    const onMouseDown = (event: MouseEvent) => {
      press.recordMouseDown(event, strip);
    };
    const onClick = (event: MouseEvent) => {
      press.takeClick(event);
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      if (target === null || press.takeFocus(target) || !isHTMLElement(target)) return;
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    strip.addEventListener("pointerdown", onPointerDown, true);
    strip.addEventListener("mousedown", onMouseDown, true);
    strip.addEventListener("click", onClick, true);
    strip.addEventListener("focusin", onFocus);
    strip.addEventListener(REVEAL_EVENT, press.releaseHold);
    return () => {
      stopWheel?.();
      press.dispose();
      strip.removeEventListener("pointerdown", onPointerDown, true);
      strip.removeEventListener("mousedown", onMouseDown, true);
      strip.removeEventListener("click", onClick, true);
      strip.removeEventListener("focusin", onFocus);
      strip.removeEventListener(REVEAL_EVENT, press.releaseHold);
    };
  })
);

/** What a chip sends its strip before it scrolls into view, so a held press lets the chips go. */
const REVEAL_EVENT = "fuse-data-table-filter-reveal";

/**
 * Scrolls a chip into view as its value popover opens on it, and again for each `request` code
 * makes for it while it is open, since the strip may hide it. Its Value follows, for a chip wider
 * than the strip. A press the strip holds lets the chips go first, so the scroll measures their
 * own widths, as React Fuse's Root does.
 */
const RevealEdited = Mount.makeStream(
  "Fuse.DataTableFilter.RevealEditedChip",
  { args: { request: Schema.Int } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
  (chip: unknown, _args, requests) =>
    isHTMLElement(chip)
      ? requests.pipe(
          Stream.tap(() =>
            Effect.sync(() => {
              chip.dispatchEvent(new Event(REVEAL_EVENT, { bubbles: true }));
              const value = chip.querySelector('[data-slot="data-table-filter-value"]');
              for (const element of [chip, value]) {
                if (isHTMLElement(element) && element.getClientRects().length > 0) {
                  element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
                }
              }
            })
          ),
          Stream.drain
        )
      : Stream.empty
);

/** A chip's parts, which a chip template draws in its own order. */
export type ChipParts<Row, Msg> = {
  /** The chip: its field, its value and whether it is a ghost. */
  readonly chip: ChipFilter<Row>;
  /** The field's icon and name, static text. */
  readonly subject: () => Drawn<Msg>;
  /** The operator list, or nothing on a toggle that is on. */
  readonly operator: () => Drawn<Msg>;
  /** The value summary that opens the value popover, or nothing on a toggle that is on. */
  readonly value: () => Drawn<Msg>;
  /** The button that removes the chip. */
  readonly remove: () => Drawn<Msg>;
};

/** The bar's parts, which a composed bar draws in its own order. */
export type BarParts<Row, Msg> = {
  /** The button that opens the add menu, an icon named "Filter", or a labeled button with `label`. */
  readonly trigger: (options?: { readonly label?: string | undefined }) => Drawn<Msg>;
  /**
   * The chip strip, one chip per filter. `chip` draws a chip's segments, the Subject, Operator,
   * Value and Remove when left out.
   */
  readonly chips: (options?: {
    readonly chip?: ((chip: ChipParts<Row, Msg>) => View.Input<Msg, never>) | undefined;
  }) => Drawn<Msg>;
  /** The button that removes every filter, or nothing while none is applied. */
  readonly clear: () => Drawn<Msg>;
};

/** The overlays' parts the bar's triggers stack on. */
export type BarOverlays = {
  readonly toolbar: ToolbarParts;
  readonly menu: MenuParts;
  readonly popover: PopoverParts;
};

/**
 * Whether a key on a chip's segment removes the chip: Delete or Backspace, on an enabled chip.
 */
const removesChip = (key: string, disabled: boolean): boolean =>
  !disabled && (key === "Delete" || key === "Backspace");

/**
 * The bar's layout for one render, with its parts in place of the stand-ins.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param overlays - The toolbar, the add menu and the value popover.
 * @param disabled - Whether the bar is disabled.
 * @param layout - The bar's composition, from `layoutBar`.
 * @returns The bar's nodes.
 */
export const drawLayout = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  { toolbar, menu, popover }: BarOverlays,
  disabled: boolean,
  layout: BarLayout<Row, Msg>
): ReadonlyArray<View.Node<Msg, never>> => {
  const { h, toMsg, format } = ctx;
  const empty = ctx.filters.length === 0;
  const open = ctx.state.open;

  const chipParts = (chip: ChipFilter<Row>, select: SelectParts<Msg> | undefined): ChipParts<Row, Msg> => {
    const named = showsNameOnly(chip, ctx.editing);
    const removed = () => toMsg(Intent.Removed({ fieldId: chip.id }));
    const deleteKey = ({ key }: { readonly key: string }) =>
      removesChip(key, disabled || chip.ghost) ? removed() : undefined;
    return {
      chip,
      subject: () =>
        h.span
          .attr("data-slot", "data-table-filter-subject")
          .class(slots.subject())
          .children(
            chip.field.icon === undefined
              ? null
              : h.span.attr("aria-hidden", "true").class("contents").children(chip.field.icon(h)),
            h.span.class(slots.subjectText()).children(chip.field.label)
          ),
      operator: () =>
        select === undefined
          ? null
          : select
              .trigger(
                toolbar.button({
                  element: ghostTriggerButton(
                    h,
                    cn(slots.segment(), slots.operator()),
                    disabled || chip.ghost
                  ),
                  value: operatorItem(chip.id),
                })
              )
              .attrs({
                ...GHOST_BUTTON_MARKS,
                "data-slot": "data-table-filter-operator",
                "data-operator": chip.value.operator,
                "aria-label": format("operatorLabel", { field: chip.field.label }),
              })
              .on("keydown", deleteKey, { preventDefault: true })
              .children(select.value(h.span)),
      value: () => {
        if (named) return null;
        const value = chip.value;
        const summary = summarize(value, chip.field, ctx.locale, {
          moreValues: (count) => format("moreValues", { count }),
          quoted: (text) => format("quoted", { text }),
          yes: format("yes"),
          no: format("no"),
        });
        const icons = chipIcons(value, chip.field);
        return popover
          .trigger({
            disabled,
            element: toolbar.button({
              element: Button(h, {
                variant: "ghost",
                size: "sm",
                props: disabledProps(disabled),
                element: h.button
                  .attr("id", ctx.ids.value(chip.id))
                  .class(cn(slots.segment(), slots.value())),
              }),
              value: valueItem(chip.id),
            }),
          })
          .attrs({
            "data-slot": "data-table-filter-value",
            "data-count": String(value.values.length),
            "aria-description": summary.full === summary.text ? undefined : summary.full,
          })
          .on("keydown", deleteKey, { preventDefault: true })
          .children(
            icons.length === 0
              ? null
              : h.span
                  .attrs({ "aria-hidden": "true" })
                  .class(slots.valueIcons())
                  .children(
                    icons.map((option) =>
                      h.span
                        .key(option.value)
                        .class("contents")
                        .children(option.icon?.(h) ?? null)
                    )
                  ),
            h.span.class(slots.valueText()).children(summary.text),
            ...(summary.more === undefined
              ? []
              : [" ", h.span.class(slots.valueMore()).children(summary.more)])
          );
      },
      remove: () =>
        toolbar
          .button({
            element: Button(h, {
              variant: "ghost",
              size: "icon-sm",
              props: disabledProps(disabled),
              onPress: removed(),
              element: h.button.class(slots.segment()),
            }),
            value: removeItem(chip.id),
          })
          .attrs({
            "data-slot": "data-table-filter-remove",
            "aria-label": format("removeFilter", { field: chip.field.label }),
          })
          // A press on Remove ends the chip's editor before it blurs, so the removal is the one write.
          // A disabled Remove does nothing, so a press on it is an ordinary outside press.
          .on("pointerdown", () => (disabled ? undefined : toMsg(Intent.Discarded({ fieldId: chip.id }))))
          .on("keydown", deleteKey, { preventDefault: true })
          .children(X(h)),
    };
  };

  /** A chip template's nodes with its segments in place. */
  const fillChip = (nodes: ReadonlyArray<View.Node<Msg, never>>, parts: ChipParts<Row, Msg>) =>
    fillStandIns(nodes, layout.standIns, (slot) => (slot.kind === "segment" ? parts[slot.segment]() : null));

  const drawChip = (chip: ChipFilter<Row>, nodes: ReadonlyArray<View.Node<Msg, never>>) => {
    const group = toolbar.group({
      element: h.div
        .attrs({
          id: ctx.ids.chip(chip.id),
          "data-slot": "data-table-filter-chip",
          "data-kind": chip.field.kind,
          "data-field": chip.id,
          "data-operator": chip.value.operator,
          "data-ghost": chip.ghost ? "" : undefined,
          "aria-label": format("chip", { field: chip.field.label }),
        })
        .class(slots.chip()),
      value: chipGroup(chip.id),
    });
    // Each opening of the chip's value popover reveals the chip once, and each request again.
    const revealed =
      open?.kind === "chip" && open.fieldId === chip.id
        ? group.onMount(RevealEdited({ request: open.reveal }))
        : group;
    if (showsNameOnly(chip, ctx.editing)) {
      return revealed.key(chip.id).children(fillChip(nodes, chipParts(chip, undefined)));
    }
    const applied = chip.value;
    const listOpen = open?.kind === "chipOperator" && open.fieldId === chip.id;
    // The operator's Select draws around the chip, so the chip's segments keep their order and its
    // last one its corner.
    return drawOperatorSelect(ctx, {
      key: chip.id,
      field: chip.field,
      fieldId: chip.id,
      filter: applied,
      operator: applied.operator,
      open: listOpen,
      align: "start",
      disabled: chip.ghost || disabled,
      openChanged: (opens) =>
        toMsg(Intent.OpenChanged({ open: opens ? { kind: "chipOperator", fieldId: chip.id } : null })),
      picked: (operator) => {
        const range = chip.field.kind === "number" ? ctx.facets.range(chip.id) : undefined;
        return toMsg(Intent.OperatorChanged({ fieldId: chip.id, operator, upper: range?.[1] }));
      },
      view: (list, select) => revealed.children(list, fillChip(nodes, chipParts(chip, select))),
    });
  };

  const trigger = (labelText: string | undefined): Drawn<Msg> => {
    const label = format("filter");
    const iconOnly = labelText === undefined;
    return menu
      .trigger({
        element: toolbar.button({
          element: Button(h, {
            variant: "outline",
            size: iconOnly ? "icon-sm" : "sm",
            props: disabledProps(disabled),
            element: h.button.attr("id", ctx.ids.trigger).class(slots.trigger()),
          }),
          value: TRIGGER_ITEM,
        }),
      })
      .attrs({
        "data-slot": "data-table-filter-trigger",
        "data-empty": empty ? "true" : undefined,
        "aria-label": iconOnly ? label : undefined,
        // The menu's popup holds a dialog around its search and list, as React Fuse's does, and the
        // open Trigger points at it first.
        "aria-haspopup": "dialog",
        "aria-controls": open?.kind === "add" || open?.kind === "field" ? ctx.ids.addDialog : undefined,
      })
      .children(iconOnly ? Funnel(h) : labelText);
  };
  const chips = (templates: ReadonlyMap<string, ReadonlyArray<View.Node<Msg, never>>>): Drawn<Msg> =>
    ChipStrip(h, {
      view: (strip) =>
        strip
          .root(h.div.attr("data-slot", "data-table-filter-chips").class(slots.chips()))
          .children(ctx.chips.map((chip) => drawChip(chip, templates.get(chip.id) ?? []))),
    });
  const clear = (): Drawn<Msg> =>
    empty
      ? null
      : toolbar
          .button({
            element: Button(h, {
              variant: "ghost",
              size: "sm",
              props: disabledProps(disabled),
              onPress: toMsg(Intent.Cleared()),
              element: h.button.class(slots.clear()),
            }),
            value: CLEAR_ITEM,
          })
          .attrs({ "data-slot": "data-table-filter-clear", "aria-label": format("clearFilters") })
          // A press on Clear ends every editor before it blurs, so the clear is the one write.
          .on("pointerdown", () => (disabled ? undefined : toMsg(Intent.Discarded({ fieldId: null }))))
          .children(
            XCircle(h, { element: h.svg.class(slots.clearIcon()) }),
            h.span.class(slots.clearLabel()).children(format("clearFilters"))
          );
  return fillStandIns(layout.nodes, layout.standIns, (slot): Drawn<Msg> => {
    switch (slot.kind) {
      case "trigger":
        return trigger(slot.label);
      case "chips":
        return chips(slot.chips);
      case "clear":
        return clear();
      case "segment":
        return null;
    }
  });
};

/**
 * The plain outline Clear outside the bar, such as in a table's empty state, or nothing while no
 * filter is applied.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param label - The button's text, the dictionary's "Clear filters" when left out.
 * @returns The button, or `null`.
 */
export const plainClear = <Row, Msg>(ctx: FilterContext<Row, Msg>, label: string | undefined) =>
  ctx.filters.length === 0
    ? null
    : Button(ctx.h, {
        variant: "outline",
        size: "sm",
        onPress: ctx.toMsg(Intent.Cleared()),
      })
        .attr("data-slot", "data-table-filter-clear")
        .on("pointerdown", () => ctx.toMsg(Intent.Discarded({ fieldId: null })))
        .children(label ?? ctx.format("clearFilters"));
