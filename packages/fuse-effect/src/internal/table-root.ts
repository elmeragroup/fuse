/**
 * Table's root, shared by `TableRoot` and DataTable: the `<table>` in its container, viewport and
 * focus indicator, and the viewport's scrolling stop. DataTable passes a weighted table's minimum
 * width, which React Fuse's DataTable passes through `WeightedTableMinWidthContext`, and `TableRoot`
 * passes none. The chart's table passes its own tab index, which `drawTableRoot` writes on the table
 * with `tabindex="-1"` on the viewport in the same render, as React Fuse's `TableContainer` does.
 */
import type * as Html from "effect/ui/html/Html";

import {
  tableContainerClass,
  tableFocusIndicatorClass,
  tableRootClass,
  tableViewportClass,
  weightedContainerClass,
  weightedViewportClass,
} from "@elmeragroup/fuse-core/components/table/table-classes";
import { windowShowing } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { listenerMount } from "./element-mount";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

/** The `overflow-x` values that let a box scroll. `visible` and `clip` never do. */
const SCROLLING_OVERFLOW: ReadonlySet<string> = new Set(["auto", "scroll"]);

let captionIds = 0;

/** The attributes the viewport's mount writes: the stop's, and `tabindex` for a table with its own. */
const STOP_ATTRIBUTES = ["tabindex", "role", "aria-labelledby", "aria-label"] as const;

/** The table's own attributes the viewport's stop reads. */
const NAME_ATTRIBUTES = ["tabindex", "aria-label", "aria-labelledby"] as const;

/** Whether the table overflows a viewport that scrolls, and its caption. */
type Measure = { readonly scrolls: boolean; readonly caption: HTMLTableCaptionElement | null };

/**
 * Writes the viewport's stop attributes from the last measure and the table's own name, and removes
 * the ones it does not write. A caption that names the stop gets a generated id when it has none. A
 * table with its own `tabindex` handles its own focus, and gets `tabindex="-1"` and nothing else.
 *
 * @param viewport - The `table-viewport` element.
 * @param measure - The last measure.
 * @param table - The table, whose own `tabindex`, `aria-label` and `aria-labelledby` it reads.
 */
const writeStop = (viewport: HTMLElement, measure: Measure, table: HTMLTableElement | null): void => {
  const handlesFocus = table?.hasAttribute("tabindex") === true;
  const label = table?.getAttribute("aria-label") ?? null;
  const ownLabelledBy = table?.getAttribute("aria-labelledby") ?? null;
  const stop = !handlesFocus && measure.scrolls;
  const { caption } = measure;
  const byCaption = stop && ownLabelledBy === null && label === null && caption !== null;
  if (byCaption && caption.id === "") caption.id = `fuse-table-caption-${String(++captionIds)}`;
  const labelledBy = ownLabelledBy ?? (byCaption ? caption.id : null);
  const wanted = {
    tabindex: handlesFocus ? "-1" : stop ? "0" : null,
    role: stop ? "group" : null,
    "aria-labelledby": stop ? labelledBy : null,
    "aria-label": stop ? label : null,
  } satisfies Record<(typeof STOP_ATTRIBUTES)[number], string | null>;
  for (const name of STOP_ATTRIBUTES) {
    const value = wanted[name];
    if (value === null) viewport.removeAttribute(name);
    else if (viewport.getAttribute(name) !== value) viewport.setAttribute(name, value);
  }
};

/**
 * The viewport's table: the first `<table>` inside it, which a consumer's `forward` hook may wrap in
 * elements of its own. A table nested in one of its cells comes after it in document order.
 */
const tableIn = (viewport: HTMLElement): HTMLTableElement | null =>
  viewport.querySelector<HTMLTableElement>("table");

/**
 * Keeps the viewport's stop: measures whether the table overflows the viewport, and finds its
 * caption, on the next animation frame after a resize or a content change, and writes the stop
 * from the last measure, and again at once when the table's own name or `tabindex` changes. A
 * table that replaces the viewport's child, such as one a `forward` hook gives a new key, takes
 * over the watch at once with its own caption, name and `tabindex`, and the next frame measures it.
 * The stop keeps the old overflow until then, so a focused viewport keeps its focus.
 *
 * @param viewport - The `table-viewport` element.
 * @returns A function that stops watching.
 */
const watchStop = (viewport: HTMLElement): (() => void) => {
  let table = tableIn(viewport);
  let last: Measure = { scrolls: false, caption: null };
  const write = (): void => writeStop(viewport, last, table);
  write();
  const view = viewport.ownerDocument.defaultView;
  // Without either observer, as in jsdom, the table gets no stop, as in React Fuse.
  if (table === null || view === null || !("ResizeObserver" in view) || !("MutationObserver" in view))
    return () => undefined;
  /** The frame a measure waits for, with the document whose window scheduled it. */
  let frame: { readonly id: number; readonly document: Document } | null = null;
  const measure = (): void => {
    frame = null;
    const scrolls =
      viewport.scrollWidth > viewport.clientWidth &&
      SCROLLING_OVERFLOW.has(view.getComputedStyle(viewport).overflowX);
    last = { scrolls, caption: table?.caption ?? null };
    write();
  };
  const schedule = (): void => {
    frame ??= { id: view.requestAnimationFrame(measure), document: view.document };
  };
  const sizes = new view.ResizeObserver(schedule);
  // The table's own name and `tabindex` may come from the consumer's `forward`, which runs after
  // `TableRoot` builds the viewport, so the mount reads them from the mounted table.
  const names = new view.MutationObserver(write);
  const watchTable = (watched: HTMLTableElement): void => {
    sizes.observe(watched);
    names.observe(watched, { attributes: true, attributeFilter: [...NAME_ATTRIBUTES] });
  };
  sizes.observe(viewport);
  watchTable(table);
  /** Moves the watch to the table now in the viewport, with its caption, and writes the stop. */
  const retarget = (next: HTMLTableElement | null): void => {
    if (table !== null) sizes.unobserve(table);
    names.disconnect();
    table = next;
    last = { scrolls: last.scrolls, caption: next?.caption ?? null };
    if (next !== null) watchTable(next);
    write();
  };
  // `id` is for the caption's, which names the stop.
  const content = new view.MutationObserver(() => {
    const next = tableIn(viewport);
    if (next !== table) retarget(next);
    schedule();
  });
  content.observe(viewport, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style", "id"],
  });
  schedule();
  return () => {
    sizes.disconnect();
    content.disconnect();
    names.disconnect();
    // Through the window that scheduled the frame, which no longer shows the viewport's document
    // once the consumer moves the table into another document.
    if (frame !== null) windowShowing(frame.document)?.cancelAnimationFrame(frame.id);
  };
};

/**
 * The viewport's tab stop. The mount measures the overflow and writes the stop's attributes from
 * the measure and from the mounted table's own name and `tabindex`, so a renamed table's stop
 * follows it. It is the one writer of those attributes on the viewport it watches, and it keeps
 * its state on that viewport, so two tables in one view need no `key`. It sends nothing, and the
 * watch lasts until the viewport goes. A table drawn with a `tableTabIndex` gets no watch; see
 * `drawTableRoot`.
 */
const WatchScrollStop = listenerMount("Fuse.Table.WatchScrollStop", watchStop);

/**
 * The table in its container, viewport and focus indicator, as `TableRoot` draws it.
 *
 * A weighted table's container carries its minimum width as `--_table-min-width` and the weighted
 * classes: the box after the viewport gives a host that sizes to its content that minimum, and the
 * viewport is an inline-size container, so the weighted `<col>` widths can read `100cqi`. A drag
 * that sets `data-resizing` on the table and its viewport lifts both, as in React Fuse.
 *
 * @template Msg - The message the table's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param element - The consumer's `h.table`.
 * @param options - `weightedMinWidth`, a weighted DataTable's minimum width in px, and
 * `tableClass`, a sized DataTable's layout class, which the table's own class wins over. Both are
 * `undefined` for any other table. `tableTabIndex` is the tab index of a table that handles its
 * own focus on every render, such as the chart's table. `drawTableRoot` writes it on the table and
 * `tabindex="-1"` on the viewport. Without it, the viewport's mount manages the stop's attributes
 * from the overflow and from the mounted table's own `tabindex`.
 * @returns The `<table>` builder, drawn inside its container when it is built.
 */
export const drawTableRoot = <Msg, R>(
  h: Html.H<Msg>,
  element: TagBuilder<Msg, R, "table">,
  {
    weightedMinWidth,
    tableClass,
    tableTabIndex,
  }: {
    readonly weightedMinWidth: number | undefined;
    readonly tableClass: string | undefined;
    readonly tableTabIndex?: "0" | "-1" | undefined;
  }
): TagBuilder<Msg, R, "table"> => {
  const weighted = weightedMinWidth !== undefined;
  const viewport = h.div
    .attr("data-slot", "table-viewport")
    .class(cn(tableViewportClass, weighted && weightedViewportClass));
  // Chromium makes a scrolling box with no `tabindex` a stop of its own, so a table that handles
  // its own focus gets the viewport's `-1` in the server's HTML, not from a mount after adoption.
  // The mount would write the same `-1` and no stop role, name or caption id, so it gets none.
  const table = tableTabIndex === undefined ? element : element.attr("tabindex", tableTabIndex);
  const scroller =
    tableTabIndex === undefined ? viewport.onMount(WatchScrollStop()) : viewport.attr("tabindex", "-1");
  const container = h.div
    .attr("data-slot", "table-container")
    .class(cn(tableContainerClass, weighted && weightedContainerClass));
  return styled(table, cn(tableRootClass, tableClass), { "data-slot": "table" }).forward((node) =>
    (weighted
      ? container.attr("style", `--_table-min-width:${String(weightedMinWidth)}px`)
      : container
    ).children(
      scroller.children(node),
      // While the viewport has focus it isolates, so a framed body, a sticky cell or a table's own
      // z-index stacks inside it, and this later sibling paints the outline above them.
      h.span
        .attrs({ "aria-hidden": "true", "data-slot": "table-focus-indicator" })
        .class(tableFocusIndicatorClass)
    )
  );
};
