/**
 * The input of DataTable's resize handle: its pointer drag, keys, clicks and a weighted column's
 * header observer, on the handle's element, ordered against the table's other handles by the table's
 * input owner. `data-table-resize.ts` runs it from the handle's mount, and its module JSDoc says how
 * the input behaves.
 */
import {
  dragTarget,
  keyTarget,
  ownEntry,
  PREVIEW_WIDTH,
  resizeKeyOf,
  sameEntries,
} from "@elmeragroup/fuse-core/components/data-table/column-resize";
import type { DragAxis, ResizeKey } from "@elmeragroup/fuse-core/components/data-table/column-resize";
import {
  colsOf,
  directionOf,
  dragAxisOf,
  freezeTable,
  observedColumnWidth,
  writePreviewWidth,
} from "@elmeragroup/fuse-core/dom/data-table/column-resize";
import { windowOf } from "@elmeragroup/fuse-core/dom/dom-node";

import { isComposingKey } from "./composing-key";
import type { SavedSizing } from "./data-table-model";
import {
  boundsOf,
  commitOf,
  ownerOf,
  resetScopeOf,
  sameLayout,
  scopeOf,
  startOf,
} from "./data-table-resize-layout";
import type { InputStart, Layout, ResizeArgs, Sizing, TableReading } from "./data-table-resize-layout";
import type { ResizeClaim, ResizeOwner, ResizeScope } from "./data-table-resize-owner";

/** What the handle's input reports to the handle. */
export type ResizeReports = {
  /** A press started a drag at the column's width. */
  readonly pressed: (size: number) => void;
  /** The drag previews a width. */
  readonly moved: (size: number) => void;
  /**
   * The drag ended, with the widths to commit, or `null` when it commits nothing, and a weighted
   * drag's saved widths at its press.
   */
  readonly released: (sizing: Sizing | null, saved: typeof SavedSizing.Type | null) => void;
  /** A key resized the column. */
  readonly keyed: (sizing: Sizing) => void;
  /** Enter or a double-click asked for a reset. */
  readonly reset: () => void;
  /** A weighted column's header cell measured this wide, in px at a 16px root. */
  readonly measured: (width: number) => void;
};

/** A resize handle's input, which the handle's mount runs while the handle is in the page. */
export type ResizeController = {
  /** Takes the handle's args from a new render. */
  readonly update: (next: ResizeArgs) => void;
  /** Removes the listeners, previews and waits, and frees the table's widths. */
  readonly dispose: () => void;
};

/** One pointer drag, from press to release. */
type Drag = {
  readonly pointerId: number;
  readonly startX: number;
  readonly start: InputStart;
  readonly axis: DragAxis;
  readonly table: HTMLTableElement | null;
  readonly cols: ReadonlyMap<string, HTMLElement>;
  readonly owner: ResizeOwner<TableReading>;
  readonly claim: ResizeClaim;
  /**
   * The column's bounds and the table's layout when the drag started, from the table's latest render,
   * which end the drag when they change.
   */
  readonly minSize: number;
  readonly maxSize: number;
  readonly layout: Layout;
  /** A weighted drag's saved entries at the press for the columns it measured. */
  readonly saved: ReadonlyMap<string, number | undefined> | undefined;
  size: number;
  moved: boolean;
  /** Removes a weighted drag's freeze, once the drag has frozen the table. */
  thaw: (() => void) | undefined;
};

/**
 * A press whose drag waits for a render before it starts: its pointer, the pointer's latest
 * `clientX`, which the drag moves to once it starts, and the end of its wait.
 */
type Pressing = {
  readonly _tag: "pressing";
  readonly pointerId: number;
  clientX: number;
  end: (() => void) | undefined;
};

/** The handle's pointer: no press, a press that waits for a render, or a drag in progress. */
type Pointer = { readonly _tag: "idle" } | Pressing | { readonly _tag: "dragging"; readonly drag: Drag };

const IDLE: Pointer = { _tag: "idle" };

/**
 * The handle's last drag end, key or reset, which holds its widths until the render it causes: the
 * first whose `settled` count reaches the one here. An ended drag's previews stay until then.
 */
type Rendering = {
  readonly owner: ResizeOwner<TableReading>;
  readonly claim: ResizeClaim;
  readonly settled: number;
  readonly drag: Drag | undefined;
};

/** What a key or a double-click does when a drag holds its widths: nothing. */
const ignore = (): void => undefined;

/** Removes a drag's previews and, for a weighted drag, the freeze. */
const clearPreview = (drag: Drag, columnId: string): void => {
  if (drag.start.snapshot === undefined) {
    drag.cols.get(columnId)?.style.removeProperty(PREVIEW_WIDTH);
    return;
  }
  for (const col of drag.cols.values()) col.style.removeProperty(PREVIEW_WIDTH);
  drag.thaw?.();
  drag.thaw = undefined;
};

/** A drag's saved entries as `ColumnSizingCommitted` carries them, `null` for a column with none. */
const savedRecord = (saved: ReadonlyMap<string, number | undefined>): typeof SavedSizing.Type =>
  Object.fromEntries([...saved].map(([id, entry]) => [id, entry ?? null]));

/**
 * Watches a weighted column's header cell, whose width follows the container, and reports each
 * width it measures in px at a 16px root. `follow` starts or stops the watch as the column takes a
 * share or stops.
 */
const watchHeaderWidth = (node: HTMLElement, report: (width: number) => void) => {
  let observer: ResizeObserver | undefined;
  return {
    follow: (weighted: boolean) => {
      observer?.disconnect();
      observer = undefined;
      const cell = node.closest("th");
      // A window without `ResizeObserver`, such as jsdom's, keeps announcing TanStack's width.
      const view: { readonly ResizeObserver?: typeof ResizeObserver } = windowOf(node);
      const Observer = view.ResizeObserver;
      if (!weighted || cell === null || Observer === undefined) return;
      observer = new Observer(([entry]) => {
        const width = observedColumnWidth(entry);
        if (width !== undefined) report(width);
      });
      observer.observe(cell, { box: "border-box" });
    },
    dispose: () => {
      observer?.disconnect();
    },
  };
};

/**
 * Creates the input of one resize handle on its element: its pointer drag, keys, clicks and a
 * weighted column's cell observer, ordered against the table's other handles by the table's owner.
 * It reports a drag's start, moves and end, a key's commit and a reset, and on a weighted column
 * the header cell's width. See `data-table-resize.ts`'s module JSDoc.
 *
 * @param node - The handle's element.
 * @param initial - The handle's args from the render that mounted it.
 * @param report - What the input reports to the handle.
 * @returns The input, which the mount updates on each render and disposes when the handle goes.
 */
export const createResizeController = (
  node: HTMLElement,
  initial: ResizeArgs,
  report: ResizeReports
): ResizeController => {
  let args = initial;
  let pointer: Pointer = IDLE;
  let rendering: Rendering | undefined;
  /**
   * The `settled` count the handle's model reaches once it takes every report sent so far. The render
   * of an earlier report, such as a click's release, shows a lower one.
   */
  let settled = initial.settled;
  /** The ends of the handle's waiting input, which go with the handle. */
  const waits = new Set<() => void>();
  const header = watchHeaderWidth(node, report.measured);

  const tableOf = (): HTMLTableElement | null => node.closest("table");
  const scope = (owner: ResizeOwner<TableReading>) => scopeOf(owner, args.columnId);

  /** Sends a report that raises the model's `settled` count. */
  const reportSettled = (send: () => void) => {
    settled += 1;
    send();
  };

  /** Holds `claim` until the render the report the handle sent now causes. */
  const awaitRender = (owner: ResizeOwner<TableReading>, claim: ResizeClaim, ended: Drag | undefined) => {
    claim.stage = "render";
    rendering = { owner, claim, settled, drag: ended };
  };

  /** Ends the wait for a render: clears an ended drag's previews and frees its widths. */
  const settle = () => {
    const current = rendering;
    if (current === undefined) return;
    rendering = undefined;
    if (current.drag !== undefined) clearPreview(current.drag, args.columnId);
    current.owner.release(current.claim);
  };

  /** Ends the drag in progress. A release with a change commits it; any other end does not. */
  const endDrag = (ended: Drag, outcome: "commit" | "cancel") => {
    pointer = IDLE;
    const changed = ended.saved !== undefined && !sameEntries(ended.saved, ended.owner.reading().sizing);
    const sizing =
      outcome === "commit" && ended.moved && !changed
        ? commitOf(ended.size, ended.start, args.columnId)
        : null;
    reportSettled(() => {
      report.released(sizing, sizing === null || ended.saved === undefined ? null : savedRecord(ended.saved));
    });
    // A drag that moved keeps its previews until the release renders, with the table's new
    // widths when the consumer takes the commit.
    if (ended.moved) awaitRender(ended.owner, ended.claim, ended);
    else ended.owner.release(ended.claim);
  };

  /**
   * Ends the drag in progress without a commit, as when the handle goes or the drag's bounds or
   * layout change: removes its previews, runs `before` and frees the table's widths.
   */
  const abortDrag = (before: () => void) => {
    if (pointer._tag !== "dragging") return;
    const { drag } = pointer;
    pointer = IDLE;
    clearPreview(drag, args.columnId);
    before();
    drag.owner.release(drag.claim);
  };

  /**
   * Starts a drag from the press at `startX`, once nothing holds its widths, from the table's latest
   * render.
   */
  const startDrag = (
    pointerId: number,
    startX: number,
    table: HTMLTableElement | null,
    owner: ResizeOwner<TableReading>
  ): Drag => {
    const start = startOf(table, owner, args);
    const { minSize, maxSize } = boundsOf(owner, args);
    const drag: Drag = {
      pointerId,
      startX,
      start,
      axis: dragAxisOf(node),
      table,
      cols: colsOf(table),
      owner,
      claim: owner.claim(scope(owner), "drag"),
      minSize,
      maxSize,
      layout: owner.reading().layout,
      saved:
        start.snapshot === undefined
          ? undefined
          : new Map([...start.snapshot.keys()].map((id) => [id, ownEntry(owner.reading().sizing, id)])),
      size: start.size,
      moved: false,
      thaw: undefined,
    };
    pointer = { _tag: "dragging", drag };
    report.pressed(start.size);
    return drag;
  };

  /**
   * Runs `input` once no render holds the widths `scopeFor` names, read from the table's latest
   * render each time the owner checks, or `drop` when a drag holds them.
   *
   * @returns A function that ends the wait, or `undefined` when `input` or `drop` ran now.
   */
  const whenIdle = (
    scopeFor: (owner: ResizeOwner<TableReading>) => ResizeScope,
    input: (table: HTMLTableElement | null, owner: ResizeOwner<TableReading>) => void,
    drop: () => void
  ): (() => void) | undefined => {
    const table = tableOf();
    const owner = ownerOf(node, table, args);
    const held = owner.heldBy(scopeFor(owner));
    if (held === "drag") {
      drop();
      return undefined;
    }
    if (held === undefined) {
      input(table, owner);
      return undefined;
    }
    const end = owner.whenFree(
      () => scopeFor(owner),
      () => {
        waits.delete(end);
        input(table, owner);
      },
      () => {
        waits.delete(end);
        drop();
      }
    );
    waits.add(end);
    return end;
  };

  /** Moves the drag in progress to the pointer's `clientX`. */
  const moveTo = (current: Drag, clientX: number) => {
    const size = dragTarget(
      {
        startSize: current.start.size,
        bounds: current.start.bounds,
        weighted: current.start.snapshot !== undefined,
        moved: current.moved,
        axis: current.axis,
      },
      clientX - current.startX
    );
    if (!current.moved) {
      if (size === current.start.size) return;
      current.moved = true;
      // A weighted table lays out as a pixel table for the drag, every column at the width the drag
      // would commit for it.
      if (current.start.snapshot !== undefined) {
        if (current.table !== null) current.thaw = freezeTable(current.table);
        for (const [id, width] of current.start.snapshot) {
          writePreviewWidth(current.cols.get(id), width);
        }
      }
    }
    if (size === current.size) return;
    current.size = size;
    writePreviewWidth(current.cols.get(args.columnId), size);
    report.moved(size);
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary) return;
    // No text selection starts, and the press never reaches the sort button or the row.
    event.preventDefault();
    if (pointer._tag !== "idle") return;
    // A drag of the same widths, this handle's or a weighted table's other handle's, holds them
    // until it ends.
    const owner = ownerOf(node, tableOf(), args);
    if (owner.heldBy(scope(owner)) === "drag") return;
    try {
      node.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone, as after a synthetic event.
    }
    // `preventDefault` also cancels the press's focus, which the arrow keys need.
    node.focus({ preventScroll: true });
    const { pointerId, clientX } = event;
    // Widths that wait for a render keep the drag until then, and it starts from what the render
    // shows, at the pointer's latest position.
    const press: Pressing = { _tag: "pressing", pointerId, clientX, end: undefined };
    pointer = press;
    press.end = whenIdle(
      scope,
      (table, tableOwner) => {
        pointer = IDLE;
        const started = startDrag(pointerId, clientX, table, tableOwner);
        if (press.clientX !== clientX) moveTo(started, press.clientX);
      },
      () => {
        pointer = IDLE;
      }
    );
  };

  const move = (event: PointerEvent) => {
    if (pointer._tag === "pressing" && event.pointerId === pointer.pointerId) {
      pointer.clientX = event.clientX;
      return;
    }
    if (pointer._tag !== "dragging" || event.pointerId !== pointer.drag.pointerId) return;
    moveTo(pointer.drag, event.clientX);
  };

  /** Ends the drag, or the waiting press, of the pointer that let go. */
  const lift = (event: PointerEvent, outcome: "commit" | "cancel") => {
    if (pointer._tag === "dragging" && event.pointerId === pointer.drag.pointerId) {
      endDrag(pointer.drag, outcome);
    } else if (pointer._tag === "pressing" && event.pointerId === pointer.pointerId) {
      pointer.end?.();
      pointer = IDLE;
    }
  };
  const up = (event: PointerEvent) => {
    lift(event, "commit");
  };
  const cancel = (event: PointerEvent) => {
    lift(event, "cancel");
  };

  /**
   * Sends a reset and holds the widths it changes until its render. A reset that gives the column
   * its weight back holds every column's, though it ran beside another column's pixel drag, as React
   * Fuse's reset does.
   */
  const reset = (owner: ResizeOwner<TableReading>) => {
    reportSettled(report.reset);
    awaitRender(owner, owner.claim(resetScopeOf(owner, args.columnId), "render"), undefined);
  };

  /** Resizes by a key, and holds the widths until the render of its commit. */
  const resizeBy = (resizeKey: ResizeKey, direction: 1 | -1) => {
    whenIdle(
      scope,
      (table, owner) => {
        const start = startOf(table, owner, args);
        const next = keyTarget(resizeKey, start.size, start.bounds, direction);
        if (next === "reset") {
          reset(owner);
          return;
        }
        const sizing = commitOf(next, start, args.columnId);
        if (sizing === null) return;
        reportSettled(() => {
          report.keyed(sizing);
        });
        awaitRender(owner, owner.claim(scope(owner), "render"), undefined);
      },
      ignore
    );
  };

  const key = (event: KeyboardEvent) => {
    // A chord with Alt, Control or Meta is a browser or system shortcut, and an input method that is
    // composing owns its keys, Enter included.
    if (event.altKey || event.ctrlKey || event.metaKey || isComposingKey(event)) return;
    const resizeKey = resizeKeyOf(event.key);
    if (resizeKey === undefined) return;
    // A key the handle handles stays with it: it cancels the key's default, such as End's scroll to
    // the page's end, and the handle's own handler keeps it from the handlers around the handle, such
    // as a form's Enter-to-submit or a header's sort key.
    event.preventDefault();
    event.stopPropagation();
    resizeBy(resizeKey, directionOf(node));
  };

  // Keeps a click on the handle from the header around it, such as a click-to-sort header.
  const click = (event: MouseEvent) => {
    event.stopPropagation();
  };
  const doubleClick = (event: MouseEvent) => {
    event.stopPropagation();
    whenIdle(
      scope,
      (_table, owner) => {
        reset(owner);
      },
      ignore
    );
  };

  ownerOf(node, tableOf(), args).read({ layout: args.layout, sizing: args.sizing });
  // One signal removes every listener the handle adds.
  const listening = new AbortController();
  const { signal } = listening;
  node.addEventListener("pointerdown", down, { signal });
  node.addEventListener("pointermove", move, { signal });
  node.addEventListener("pointerup", up, { signal });
  node.addEventListener("pointercancel", cancel, { signal });
  node.addEventListener("lostpointercapture", cancel, { signal });
  node.addEventListener("keydown", key, { signal });
  node.addEventListener("click", click, { signal });
  node.addEventListener("dblclick", doubleClick, { signal });
  header.follow(args.weighted);

  return {
    update: (next) => {
      const previous = args;
      args = next;
      ownerOf(node, tableOf(), next).read({ layout: next.layout, sizing: next.sizing });
      if (next.weighted !== previous.weighted) header.follow(next.weighted);
      // The render the handle's last input caused shows the widths the State holds.
      if (rendering !== undefined && next.settled >= rendering.settled) settle();
      if (pointer._tag !== "dragging") return;
      const { drag } = pointer;
      // A drag bounded the column at its press, and a weighted drag measured every shown column.
      // When the bounds or the weighted layout change, the drag ends without a commit instead of
      // writing stale widths.
      if (
        next.minSize !== drag.minSize ||
        !Object.is(next.maxSize, drag.maxSize) ||
        (drag.start.snapshot !== undefined && !sameLayout(next.layout, drag.layout))
      ) {
        abortDrag(() => {
          reportSettled(() => {
            report.released(null, null);
          });
        });
      }
    },
    dispose: () => {
      listening.abort();
      header.dispose();
      for (const end of waits) end();
      waits.clear();
      // A handle that goes mid-drag, as when the column stops resizing, removes its preview and
      // frees the table's widths.
      abortDrag(ignore);
      pointer = IDLE;
      settle();
    },
  };
};
