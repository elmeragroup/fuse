/**
 * Fuse's virtual command list for Effect UI: the rows of a virtualized `Command`, drawn by the kit's
 * `VirtualList`, which renders only the rows in view.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit's `VirtualList`, in place of React Fuse's TanStack virtualizer. The search's
 *   `list` part is the listbox and the scroll element, the kit's `viewport`, and an inner
 *   `role="presentation"` element is the kit's `list`, which holds the rows at their offsets with
 *   `layout: "absolute"`, as React Fuse's inner element does. `CommandVirtualList` returns the kit
 *   call's own result.
 * - Rows: `row` draws one filtered item, usually with the search's `item` part. Each row is keyed
 *   by its value, takes `aria-posinset` and `aria-setsize` from the kit, and is measured, so rows of
 *   any height stack without gaps. A row's height before it is measured is `itemSize`, 32px, the
 *   dense row, when left out.
 * - Highlight: the kit's `Autocomplete` is told the list is virtualized, so it does not scroll the
 *   highlight itself. The list scrolls the highlighted row into view, to its nearest edge, each time
 *   the highlight moves, so a jump past the rendered rows, such as the arrows wrapping or the first
 *   match after typing, brings it into view. A wheel scroll moves no highlight, so it scrolls freely,
 *   and the highlighted row stays mounted at its offset outside the window, as React Fuse keeps it,
 *   so `aria-activedescendant` names an element and Enter runs that row.
 * - Focus: the listbox keeps the kit list's `tabindex="-1"` over the viewport's `0`, which the kit
 *   writes while the rows overflow, so the list adds no Tab stop and focus stays in the input.
 * - Padding: the list keeps `Command.List`'s padding, the small surface gap, on its scroll element,
 *   where React Fuse's virtualizer adds the same padding to its scroll space.
 * - First measure: the kit's list observes only itself when it mounts, and finds its viewport, its
 *   rows and the elements beside it on its first sync. That sync comes from a forked fiber, so a
 *   frame can run first, and then it comes from the list's first resize notification. The viewport
 *   it starts observing there sits above the list, and the browser reports the notification it
 *   cannot deliver as a "ResizeObserver loop" error. The list rewrites its own `style` in a
 *   microtask after it mounts, so the kit's mutation observer runs the first sync before that
 *   notification; see the upstream report.
 *
 * **Decided differences from React Fuse**
 *
 * - A pointer that highlights a row partly out of view scrolls it fully into view, since the list
 *   scrolls on every highlight change; Base UI scrolls on the keyboard's only.
 * - The composition errors are types: `CommandVirtualList` takes only a virtualized search's parts,
 *   and a virtualized search has no `list` part. A cast that hands this list the parts of a
 *   search that is not virtualized throws a `CommandCompositionError` instead, as React Fuse's
 *   `virtual-list-without-virtualized` does.
 */
import * as Effect from "effect/Effect";
import * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { VirtualList, VirtualListScrollTarget } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";

import { CommandCompositionError } from "./command";
import type { CommandItem, CommandVirtualSource } from "./command";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** React Fuse's dense row height, the estimate for a row the list has not measured, in px. */
const DENSE_ROW = 32;

/**
 * Rewrites the kit list's `style` with its own value in a microtask after the list mounts. The kit
 * attaches its observers in the same commit, and its mutation observer watches the list's `style`,
 * so the rewrite runs the kit's sync, which starts observing the viewport, the rows and the list's
 * neighbors before the list's first resize notification.
 */
const SyncBeforeFirstResize = Mount.make(
  "Fuse.CommandVirtualList.SyncBeforeFirstResize",
  {},
  (list: HTMLDivElement) =>
    Effect.sync(() => {
      const rewrite = () => {
        const style = list.getAttribute("style");
        if (list.isConnected && style !== null) list.setAttribute("style", style);
      };
      (list.ownerDocument.defaultView ?? window).queueMicrotask(rewrite);
      return Component.noop;
    })
);

/**
 * Options for `CommandVirtualList`.
 *
 * @template Msg - The message the palette's view sends.
 * @template R - What the rows require.
 */
export type CommandVirtualListOptions<Msg, R> = {
  /** The list's identity among its parent's children. */
  readonly key?: string | undefined;
  /** The parts of a virtualized `Command`. */
  readonly command: {
    /**
     * The virtualized search's source. The parts of any other search lack the key, so the types
     * reject them; a cast that hands over `undefined` throws.
     */
    readonly virtual: CommandVirtualSource | undefined;
    readonly items: ReadonlyArray<CommandItem>;
  };
  /** Classes for the listbox, merged after `Command.List`'s recipe. */
  readonly class?: string | undefined;
  /** A row's height before it is measured, in px. The dense row, 32px, when left out. */
  readonly itemSize?: number | undefined;
  /** How many rows are rendered beyond each edge of the view. 8 when left out, as in React Fuse. */
  readonly overscan?: number | undefined;
  /** Draws one filtered item at its index, usually as the search's `item` part. */
  readonly row: (item: CommandItem, index: number) => TagBuilder<Msg, R, "div">;
};

/**
 * The rows of a virtualized `Command`, on the kit's `VirtualList`. It draws the search's listbox as
 * the scroll element and only the rows in view inside it. It returns the kit call's own result.
 *
 * @template Msg - The message the palette's view sends.
 * @template R - What the rows require.
 * @param h - The consumer's view helper.
 * @param options - The search's parts, the row function and the list's settings.
 * @returns The kit virtual list.
 */
export const CommandVirtualList = <Msg, R = never>(
  h: Html.H<Msg>,
  options: CommandVirtualListOptions<Msg, R>
) => {
  const { command, row } = options;
  const source = command.virtual;
  if (source === undefined)
    throw new CommandCompositionError(
      "CommandVirtualList must be used in a virtualized search. Add `virtualized` to the Command that holds the search."
    );
  const { items } = command;
  const highlighted = source.highlightedIndex;
  return VirtualList<Msg, R>(h, {
    key: options.key,
    props: {
      count: items.length,
      keys: items.map((item) => item.value),
      itemSize: options.itemSize ?? DENSE_ROW,
      overscan: options.overscan ?? 8,
      layout: "absolute",
      // One request per highlight, so the list scrolls when the highlight moves and not otherwise.
      scrollTo:
        highlighted < 0
          ? undefined
          : {
              target: VirtualListScrollTarget.Index({ index: highlighted }),
              align: "nearest",
              id: `${String(highlighted)}:${items[highlighted]?.value ?? ""}`,
            },
    },
    view: (list) => {
      // The window, and the highlighted row wherever it is, so `aria-activedescendant` always names
      // an element. Rows are placed absolutely, so one row past the window sits at its own offset.
      const mounted =
        highlighted < 0 || highlighted >= items.length || list.items.includes(highlighted)
          ? list.items
          : [...list.items, highlighted].toSorted((a, b) => a - b);
      return (
        list
          .viewport(
            source.kitList(
              styled(h.div.class(options.class), source.listClass, { "data-slot": "command-list" })
            )
          )
          // The viewport writes `tabindex="0"` while the rows overflow, for a list with no focusable
          // rows. Focus stays in the search's input, so the listbox keeps the kit list's `-1`.
          .attr("tabindex", "-1")
          .children(
            items.length === 0
              ? null
              : list.list(h.div.attr("role", "presentation").onMount(SyncBeforeFirstResize())).children(
                  mounted.map((index) => {
                    const item = items[index];
                    return item === undefined
                      ? null
                      : list.item({ element: row(item, index).key(item.value), index });
                  })
                )
          )
      );
    },
  });
};
