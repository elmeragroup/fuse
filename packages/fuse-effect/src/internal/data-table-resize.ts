/**
 * DataTable's resize handle: a headless component whose `root` part makes the consumer's `h.div` a
 * focusable vertical `separator` at a sized header cell's end, as React Fuse's
 * `DataTable.ResizeHandle` is.
 *
 * Its mount owns the input. A pointer drag previews the width on the `<col>` through
 * `PREVIEW_WIDTH`, which the host keeps through a render, so no row draws during the drag, and the
 * release sends one `Committed`. The handle's own model holds the previewed width, which it
 * announces, so a move draws the handle alone. The release's previews stay until the render the
 * release causes. The handle and, when the consumer takes the commit, the table render in one flush,
 * so the column then shows the width the State holds: the new one, or the old one when the consumer
 * declines it. Arrows, Home and End commit at once, and Enter and a double-click send `Reset`.
 * On a weighted table each input measures the header cells, and the first resize saves every shown
 * column's px width, as core's `boundedSnapshot` bounds them. A weighted drag's commit carries the
 * saved widths at its press, so `update` saves nothing over a width the app saved since.
 *
 * The drawn table's input owner, `data-table-resize-owner.ts`, orders the input of its handles: a
 * drag holds its widths until it ends, and a drag that moved, a key's commit or a reset holds them
 * until the render it causes. Input on held widths is ignored during a drag and waits for the render.
 * Input that waited names its widths and measures them when it starts, from that render's layout and
 * column bounds, which can reach it before its own handle's props do. A press that waits keeps its
 * pointer's latest position, and its drag starts there.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { boundsAt, resizeKeyOf } from "@elmeragroup/fuse-core/components/data-table/column-resize";
import { formatNumberCell } from "@elmeragroup/fuse-core/components/data-table/data-table-format";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { dataTableStrings } from "@elmeragroup/fuse-core/components/data-table/intl/index";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { SupportedLocaleSchema } from "../locale-provider";
import { ColumnSizing, SavedSizing } from "./data-table-model";
import { createResizeController } from "./data-table-resize-controller";
import type { ResizeReports } from "./data-table-resize-controller";
import { Bounds, boundedColumn, Layout } from "./data-table-resize-layout";

const { resizeHandle } = dataTableVariants();

/** What the handle takes: its column, the table's layout and widths, and its locale. */
const HandleProps = Schema.Struct({
  columnId: Schema.String,
  /** The handle's accessible name, such as "Resize Subject column". */
  label: Schema.String,
  locale: SupportedLocaleSchema,
  /** The column's width as TanStack reads it. */
  size: Schema.Finite,
  ...Bounds.fields,
  /** Whether the column takes a weighted share, so its width follows the container. */
  weighted: Schema.Boolean,
  /**
   * The table's layout. A key on a pixel table moves from its column's px track, and each input on
   * a weighted table measures against its tracks.
   */
  layout: Layout,
  /** The table's saved widths, which a commit merges into. */
  sizing: ColumnSizing,
});

/** What the handle reports, for the table's view to send as intents. */
const HandleEvents = UiSchema.TaggedEnum({
  /**
   * The widths in px to save, by column id, and for a weighted drag the saved widths at its press,
   * which the commit must still find.
   */
  Committed: { sizing: ColumnSizing, saved: Schema.NullOr(SavedSizing) },
  /** Enter or a double-click: drop the column's saved width. */
  Reset: {},
});

const HandleMessage = UiSchema.TaggedEnum({
  /** A press started a drag at the column's width. */
  Pressed: { size: Schema.Finite },
  /** The drag previews a width. */
  Moved: { size: Schema.Finite },
  /**
   * The drag ended, with the widths to commit, or `null` when it commits nothing, and a weighted
   * drag's saved widths at its press.
   */
  Released: { sizing: Schema.NullOr(ColumnSizing), saved: Schema.NullOr(SavedSizing) },
  /** A key resized the column. */
  Keyed: { sizing: ColumnSizing },
  /** Enter or a double-click. */
  ResetAsked: {},
  /** A weighted column's header cell measured this wide. */
  Measured: { width: Schema.Finite },
  /**
   * A key, click or double-click the handle keeps from the handlers around it. The host delivers an
   * event to the innermost element whose handler sends a message, so this message stops it there.
   */
  Claimed: {},
});
type HandleMessage = typeof HandleMessage.Type;

/** The controller's reports as the handle's messages, offered to `send`. */
const reportsTo = (send: (message: HandleMessage) => void): ResizeReports => ({
  pressed: (size) => {
    send(HandleMessage.Pressed({ size }));
  },
  moved: (size) => {
    send(HandleMessage.Moved({ size }));
  },
  released: (sizing, saved) => {
    send(HandleMessage.Released({ sizing, saved }));
  },
  keyed: (sizing) => {
    send(HandleMessage.Keyed({ sizing }));
  },
  reset: () => {
    send(HandleMessage.ResetAsked());
  },
  measured: (width) => {
    send(HandleMessage.Measured({ width }));
  },
});

/**
 * The mount's args: the handle's props, and how many of its drags, keys and resets the handle's
 * model has taken, so the mount knows the render that follows each one.
 */
const HandleArgs = Schema.Struct({ ...HandleProps.fields, settled: Schema.Natural });
type HandleArgs = typeof HandleArgs.Type;

/** The handle's input as a mount, which runs `createResizeController` while the handle is in the page. */
const HandleInput = Mount.makeStream(
  "Fuse.DataTable.ResizeHandle",
  { args: HandleArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, initial, changes) =>
    isHTMLElement(node)
      ? Stream.callback<HandleMessage>((queue) =>
          Effect.gen(function* () {
            const controller = yield* Effect.acquireRelease(
              Effect.sync(() =>
                createResizeController(
                  node,
                  initial,
                  reportsTo((message) => {
                    Queue.offerUnsafe(queue, message);
                  })
                )
              ),
              (made) => Effect.sync(made.dispose)
            );
            yield* Stream.runForEach(changes, (next) => Effect.sync(() => controller.update(next))).pipe(
              Effect.forkScoped
            );
          })
        )
      : Stream.empty
);

/**
 * The resize handle of one column, as a headless component. Its `root` part takes the consumer's
 * `h.div`. It emits `Committed` with the widths to save and `Reset`, which the table's view sends as
 * `ColumnSizingCommitted` and `ColumnSizeReset`.
 */
export const ResizeHandle = Html.component({
  name: "FuseDataTableResizeHandle",
  props: HandleProps,
  model: Schema.Struct({
    /** The width a pointer drag previews, which the handle announces until the drag ends. */
    preview: Schema.NullOr(Schema.Finite),
    /** The rendered width of a weighted column's header cell, which follows the container. */
    measured: Schema.NullOr(Schema.Finite),
    /** How many drags, keys and resets the handle has taken, which tells the mount the render after each. */
    settled: Schema.Natural,
  }),
  message: HandleMessage,
  events: HandleEvents,
  restore: false,
}).make({
  init: () => ({ preview: null, measured: null, settled: 0 }),
  update: {
    Pressed: ($, { size }) => $.evolve({ preview: size }),
    Moved: ($, { size }) => $.evolve({ preview: size }),
    Released: ($, { sizing, saved }) => {
      const next = $.evolve({ preview: null, settled: $.model.settled + 1 });
      return sizing === null ? next : next.emit(HandleEvents.Committed({ sizing, saved }));
    },
    Keyed: ($, { sizing }) =>
      $.evolve({ settled: $.model.settled + 1 }).emit(HandleEvents.Committed({ sizing, saved: null })),
    ResetAsked: ($) => $.evolve({ settled: $.model.settled + 1 }).emit(HandleEvents.Reset()),
    Measured: ($, { width }) => $.evolve({ measured: width }),
    Claimed: ($) => $.model,
  },
  parts: (p, model) => {
    const { props } = p;
    // A weighted column announces TanStack's width until its cell has been measured, as on the
    // server. The bounds and the keys use the exact width, and only the announced text rounds.
    const rendered = props.weighted ? (model.measured ?? props.size) : props.size;
    const bounds = boundsAt(boundedColumn(props), rendered);
    const shown = model.preview ?? rendered;
    const strings = new LocalizedStringFormatter(props.locale, dataTableStrings);
    return {
      root: p.part("div", (b) =>
        b
          .attrs({
            role: "separator",
            "aria-orientation": "vertical",
            "aria-label": props.label,
            // A measured width may pass a bound by a fraction of a px. The value stays within the
            // bounds, and the text names the width the user sees.
            "aria-valuenow": String(Math.min(shown, bounds.max)),
            "aria-valuemin": String(bounds.min),
            // Always set: ARIA reads an omitted maximum as 100.
            "aria-valuemax": String(bounds.max),
            "aria-valuetext": strings.format("columnWidth", {
              width: formatNumberCell(props.locale, shown, { maximumFractionDigits: 0 }),
            }),
            tabindex: "0",
            "data-slot": "data-table-resize-handle",
            "data-resizing": model.preview === null ? undefined : "",
          })
          .class(resizeHandle())
          // The mount acts on these; a message here keeps them from the handlers around the handle.
          .on("keydown", ({ key, alt, ctrl, meta, composing }) =>
            alt || ctrl || meta || composing || resizeKeyOf(key) === undefined
              ? undefined
              : HandleMessage.Claimed()
          )
          .on("click", HandleMessage.Claimed())
          .on("dblclick", HandleMessage.Claimed())
          .onMount(HandleInput({ ...props, settled: model.settled }))
      ),
    };
  },
});
