/**
 * DataTableFilter's bar with its overlays: the add menu around the kit's `Toolbar`, and the value
 * popover every chip's Value opens, drawn in the toolbar's row beside the chips, so the toolbar's
 * redraw never takes an anchor from an open overlay.
 */
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { Toolbar as KitToolbar } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import type * as View from "effect/ui/View";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import {
  overlayPositionerClass,
  overlayResizingPopupClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { popoverShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/popover";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { drawLayout, layoutBar } from "./filter-bar";
import type { BarParts } from "./filter-bar";
import { BarFocusKeeper } from "./filter-bar-focus";
import type { FilterContext } from "./filter-context";
import { drawEditor } from "./filter-editors";
import { fieldOf } from "./filter-fields";
import { AddMenu, MenuFocus } from "./filter-menu";
import { FilterPopover } from "./filter-overlay-frame";
import type { PopoverParts } from "./filter-overlay-frame";
import { drawPlacement } from "./filter-placement";
import { Intent } from "./filter-state";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

/**
 * What `bar` takes.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The bar element's requirements.
 */
export type BarOptions<Row, Msg, R> = {
  /** The consumer's `h.div`, drawn as the toolbar. `h.div` when left out. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The toolbar's name. The dictionary's "Filters" when left out; an `aria-label` on `element` wins. */
  readonly label?: string | undefined;
  /**
   * Whether to disable the Trigger, each chip's buttons and Clear. Delete and Backspace leave a
   * disabled chip in place.
   */
  readonly disabled?: boolean | undefined;
  /**
   * The bar's content from its parts: the Trigger, the chip strip and Clear when left out. The bar
   * stays one line high however many filters it holds. The chips sit in one strip that scrolls
   * sideways, and Clear follows the last chip, or sits at the bar's end once the chips overflow.
   * The arrow keys move through the parts it draws, in the order it draws them. Draw each part
   * among the elements it returns or in a slot of a component it calls: a part inside a headless
   * child's `view` or a `fallback` is not drawn.
   */
  readonly children?: ((bar: BarParts<Row, Msg>) => View.Input<Msg, never>) | undefined;
};

/** The parts every bar draws when its `children` leave them out. */
const defaultBar = <Row, Msg>(bar: BarParts<Row, Msg>): View.Input<Msg, never> => [
  bar.trigger(),
  bar.chips(),
  bar.clear(),
];

/**
 * Sends the field id of an open chip overlay as it mounts. The bar draws it only on a render that
 * draws no chip for that overlay, keyed by the field, so each orphaned overlay is sent once.
 */
const EndOrphanedOverlay = Mount.makeStream(
  "Fuse.DataTableFilter.EndOrphanedOverlay",
  { args: { fieldId: Schema.String } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, and this mount reads only its args
  (_node: unknown, args) => Stream.make(args.fieldId)
);

/**
 * The field of the open value popover or operator list whose chip this render does not draw, such
 * as one whose filter a host dropped, or `null`.
 */
const orphanedOverlay = <Row, Msg>(ctx: FilterContext<Row, Msg>): string | null => {
  const open = ctx.state.open;
  if (open?.kind === "chip") return ctx.editing === null ? open.fieldId : null;
  if (open?.kind !== "chipOperator") return null;
  return ctx.chips.some((chip) => chip.id === open.fieldId) ? null : open.fieldId;
};

/**
 * Ends an orphaned chip overlay on the render that drops its chip, before anything can draw the
 * chip again, so a filter a host restores does not reopen it.
 */
const drawOverlayEnd = <Row, Msg>(ctx: FilterContext<Row, Msg>) => {
  const fieldId = orphanedOverlay(ctx);
  return fieldId === null
    ? null
    : ctx.h.span
        .key(`orphaned:${fieldId}`)
        .attr("hidden", "")
        .onMount(
          EndOrphanedOverlay({ fieldId }).pipe(
            Mount.map((ended) => ctx.toMsg(Intent.Discarded({ fieldId: ended })))
          )
        );
};

/**
 * The value popover's content for the chip whose value popover is open: the editor, anchored below
 * the whole chip.
 *
 * The key keeps the renderer from reusing the add menu's positioner for this portal, or this portal
 * for the positioner, when one opens while the other plays its exit. A reused positioner keeps the
 * menu's offset, which moves the popover off its chip. A reused portal ends the popover while the kit
 * still has it open, so focus goes back to the chip and the menu closes.
 */
const drawValueContent = <Row, Msg>(ctx: FilterContext<Row, Msg>, popover: PopoverParts) => {
  const { h } = ctx;
  const open = ctx.state.open;
  const field = ctx.editing === null ? undefined : fieldOf(ctx.map, ctx.editing);
  const editor =
    open?.kind === "chip" && field !== undefined
      ? drawEditor(ctx, { place: "popover", popover, session: open, field })
      : null;
  return popover
    .portal(h.div.key("value-popover"))
    ?.children(
      popover
        .positioner(
          h.div
            .attr("data-slot", "data-table-filter-positioner")
            .class(cn(overlayPositionerClass, slots.positioner()))
        )
        .children(
          popover
            .popup(
              h.div
                .attrs({ "data-slot": "data-table-filter-value-content", "data-kind": field?.kind })
                .class(cn(selfFocusRingClass, overlayResizingPopupClass, popoverShellClass, slots.content()))
            )
            .children(
              popover
                .viewport(h.div.attr("data-slot", "data-table-filter-viewport").class(slots.viewport()))
                .children(editor)
            )
        )
    );
};

/**
 * Draws the bar and its overlays for one render.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The bar element's requirements.
 * @param ctx - The render's context.
 * @param options - The bar's element, name, disabled state and content.
 * @returns The add menu around the popover and the toolbar.
 */
export const drawBar = <Row, Msg, R>(ctx: FilterContext<Row, Msg>, options: BarOptions<Row, Msg, R> = {}) => {
  const { h, toMsg } = ctx;
  const disabled = options.disabled ?? false;
  const empty = ctx.filters.length === 0;
  const compose = options.children ?? defaultBar;
  const layout = layoutBar(ctx, compose);
  const chipOf = (triggerId: string | null) =>
    ctx.chips.find((chip) => triggerId !== null && ctx.ids.value(chip.id) === triggerId);
  return AddMenu(ctx, disabled, (menu, menuContent) =>
    FilterPopover(h, {
      key: "value",
      props: {
        open: ctx.editing !== null,
        // The popover anchors to the whole chip, while focus return follows the Value that opened it.
        // A closing popover keeps the trigger it last had, so focus goes back to that Value.
        triggerId: ctx.editing === null ? undefined : ctx.ids.value(ctx.editing),
        anchor: ctx.editing === null ? undefined : ctx.ids.chip(ctx.editing),
        side: "bottom",
        align: "start",
        sideOffset: 4,
        collisionPadding: 8,
      },
      onEmit: {
        RequestedOpen: ({ triggerId }) => {
          const chip = chipOf(triggerId);
          return chip === undefined
            ? undefined
            : toMsg(Intent.OpenChanged({ open: { kind: "chip", fieldId: chip.id, operatorOpen: false } }));
        },
        RequestedClose: () => (ctx.editing === null ? undefined : toMsg(Intent.OpenChanged({ open: null }))),
        Settled: () => undefined,
      },
      // The overlays stand beside the toolbar, not in it: the kit's toolbar takes focus back to its
      // item when focus inside it rests on anything else. The box around them takes no room.
      view: (popover) =>
        h.div
          .class("contents")
          .onMount(MenuFocus())
          .children(
            KitToolbar(h, {
              key: "bar",
              props: { items: layout.items, groups: layout.groups, disabled },
              view: (toolbar) => {
                const bar = styled(options.element ?? h.div, slots.bar(), {
                  "data-slot": "data-table-filter-bar",
                });
                const named =
                  bar.elementAttrs["aria-label"] === undefined
                    ? bar.attr("aria-label", options.label ?? ctx.format("filters"))
                    : bar;
                return toolbar.root(named.attr("data-empty", empty ? "true" : undefined)).children(
                  BarFocusKeeper(h, {
                    view: (keeper) =>
                      keeper
                        .root(h.div.attr("data-slot", "data-table-filter-bar-row").class(slots.barRow()))
                        .children(drawLayout(ctx, { toolbar, menu, popover }, disabled, layout)),
                  })
                );
              },
            }),
            menuContent,
            drawValueContent(ctx, popover),
            drawOverlayEnd(ctx),
            drawPlacement(ctx)
          ),
    })
  );
};
