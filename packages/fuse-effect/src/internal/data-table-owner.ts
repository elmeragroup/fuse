/**
 * DataTable's owner: a headless part the table's view draws inside its reader. It presses the rows
 * that press, and closes a row menu the view stops drawing. Its row mount sits in a layer of its
 * own, as `Positioner`'s do, so a consumer's `onMount` on the same row keeps its slot. It learns
 * which menus the view draws from the readers it collects, as the kit's `TooltipProvider` learns
 * which tooltips show.
 */
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { isElement, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { landsOnRegion, pressesRegion } from "@elmeragroup/fuse-core/dom/own-click";

/**
 * The kit's overlay layers a row can hold, since the kit draws a menu inside the row where React
 * Fuse portals it: a top-layer popover, which holds a menu's popup or its backdrop, and the blocker
 * a modal menu, select or dialog draws in its positioner.
 */
const KIT_LAYERS = "[popover], [data-menu-blocker], [data-select-blocker], [data-dialog-blocker]";

/** Whether `target` sits in a kit layer the row holds. A layer around the table does not count. */
const inRowLayer = (target: EventTarget | null, row: HTMLElement): boolean => {
  const layer = isElement(target) ? target.closest(KIT_LAYERS) : null;
  return layer !== null && row.contains(layer);
};

const OwnerMessage = UiSchema.TaggedEnum({
  PressedRow: { rowId: Schema.String },
  /** What the readers reported changed: the menu the State holds open and the menus drawn. */
  CollectedRowMenus: { requested: Schema.NullOr(Schema.String), drawn: Schema.Array(Schema.String) },
});

/**
 * The owner's mount on a row that presses. It reports each click that presses the row.
 *
 * A click presses the row when core's `pressesRegion` takes it, which leaves the row's links,
 * buttons, checkboxes and other controls their own clicks, and a click that ends a text selection
 * in the row, outside every kit layer the row holds. A pointer's press must also begin on the row
 * itself. A press that began on a control or a kit layer in the row is the control's or the
 * layer's, though its click lands on an ancestor they share with where the pointer rose: the press
 * that opens a row's menu rises on the menu's backdrop, and the press outside an open menu begins
 * on that backdrop and rises on the row once the menu has closed. Only a primary press that clicks
 * counts as a start. A click with no pointer behind it, such as a key's or a script's, presses by
 * its target alone.
 */
const RowOwner = Mount.makeStream(
  "Fuse.DataTable.Row",
  { args: { rowId: Schema.String } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (row: unknown, { rowId }) =>
    isHTMLElement(row)
      ? Stream.callback<typeof OwnerMessage.Type>((queue) => {
          // Where a primary press began: on the row itself, on a control or kit layer in it, or
          // nowhere since the last click, cancel or context menu.
          let began: "row" | "control" | "none" = "none";
          const down = (event: PointerEvent) => {
            if (!event.isPrimary || event.button !== 0) return;
            began = landsOnRegion(event.target, row) && !inRowLayer(event.target, row) ? "row" : "control";
          };
          const forget = () => {
            began = "none";
          };
          const press = (event: MouseEvent) => {
            const start = event.detail === 0 ? "none" : began;
            began = "none";
            if (
              start !== "control" &&
              !event.defaultPrevented &&
              pressesRegion(event.target, row) &&
              !inRowLayer(event.target, row)
            ) {
              Queue.offerUnsafe(queue, OwnerMessage.PressedRow({ rowId }));
            }
          };
          return Effect.acquireRelease(
            Effect.sync(() => {
              row.addEventListener("pointerdown", down, true);
              row.addEventListener("pointercancel", forget, true);
              row.addEventListener("contextmenu", forget, true);
              row.addEventListener("click", press);
            }),
            () =>
              Effect.sync(() => {
                row.removeEventListener("pointerdown", down, true);
                row.removeEventListener("pointercancel", forget, true);
                row.removeEventListener("contextmenu", forget, true);
                row.removeEventListener("click", press);
              })
          );
        })
      : Stream.empty
);

/** What the owner emits: a row press, and a row whose actions menu the table no longer shows. */
export const DataTableOwnerEvents = UiSchema.TaggedEnum({
  RowPressed: { rowId: Schema.String },
  RowMenuLost: { rowId: Schema.String },
});

/**
 * What a table's reader reports to its owner: the row whose actions menu the State holds open, or
 * `null`, from the reader around the table's whole view, and each row menu the view draws.
 */
export const RowMenuReport = UiSchema.TaggedEnum({
  Requested: { rowId: Schema.NullOr(Schema.String) },
  Drawn: { rowId: Schema.String },
});
type RowMenuReport = typeof RowMenuReport.Type;

/**
 * The table's owner, as a headless part. `row` goes on each row that presses.
 *
 * It collects what its readers report: the row menu the State holds open, and the row menus the
 * last render drew. When the open menu is not among them, as when its row left the page, the data
 * has not sent the row yet, or the consumer stopped drawing the menu, it emits `RowMenuLost` once
 * for that row. The view closes the menu with the `OverlayOpenChanged` intent a close sends, so
 * the menu's return does not reopen it, as React Fuse's menu starts closed when it mounts again.
 */
export const DataTableOwner = Html.component({
  name: "FuseDataTableOwner",
  model: Schema.Struct({
    /** The row whose menu the owner last asked to close, until the State no longer holds it open. */
    asked: Schema.NullOr(Schema.String),
  }),
  message: OwnerMessage,
  events: DataTableOwnerEvents,
  shares: {
    value: () => ({}),
    collects: {
      schema: RowMenuReport,
      onChange: (reports) =>
        OwnerMessage.CollectedRowMenus({
          requested: reports.find((report) => report._tag === "Requested")?.rowId ?? null,
          drawn: reports.flatMap((report) => (report._tag === "Drawn" ? [report.rowId] : [])),
        }),
    },
  },
  restore: false,
}).make({
  init: () => ({ asked: null }),
  update: {
    PressedRow: ($, { rowId }) => $.emit(DataTableOwnerEvents.RowPressed({ rowId })),
    CollectedRowMenus: ($, { requested, drawn }) => {
      if (requested === null || drawn.includes(requested)) {
        return $.model.asked === null ? $.model : $.evolve({ asked: null });
      }
      // A consumer that keeps the menu open hears no second close.
      return $.model.asked === requested
        ? $.model
        : $.evolve({ asked: requested }).emit(DataTableOwnerEvents.RowMenuLost({ rowId: requested }));
    },
  },
  parts: (p) => ({
    row: p.part((b, rowId: string) => b.onMount(RowOwner({ rowId }))),
  }),
});

/**
 * A reader of the table's owner around part of the table's view, which reports `report` to it: the
 * menu the State holds open around the whole view, and a drawn menu around each row menu.
 */
export const RowMenuReader = Html.component({
  name: "FuseDataTableRowMenuReader",
  props: Schema.Struct({ report: RowMenuReport }),
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: {
    // The owner is always above: the table's view draws every reader inside it.
    table: {
      provider: DataTableOwner,
      optional: true,
      report: (_model, props): RowMenuReport => props.report,
    },
  },
  restore: false,
}).make({ init: () => ({}), update: ($) => $.model, parts: () => ({}) });
