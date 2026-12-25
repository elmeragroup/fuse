/**
 * Keeps DataTableFilter's open overlay in one usable view when several views draw one state, such as
 * a phone bar and a desktop bar. `State.open` names the view that draws the overlay. A press names
 * its own view, so there is something to decide only when the state names no view, as after an
 * `EditRequested` without `view`, or a view that has left the page or is hidden. The pure `update`
 * cannot see that, so the views decide it from the page and send the answer as an `OpenChanged`.
 */
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import { isFocusRoot, isHTMLElement, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import type { FilterContext } from "./filter-context";
import type { Open } from "./filter-state";

/** The marker each view draws while an overlay is open. */
const MARKER = "[data-filter-placement]";

/** The bar's row beside a view's marker, which has a box while the view shows. */
const rowOf = (marker: Element): Element | null =>
  marker.parentElement?.querySelector('[data-slot="data-table-filter-bar-row"]') ?? null;

const isShown = (marker: Element): boolean => (rowOf(marker)?.getClientRects().length ?? 0) > 0;

let lastId = 0;
const ids = new WeakMap<NonNullable<Open>, number>();

/**
 * A name for one `open` object, which every view over the state reads and no other filter's does. A
 * server names it differently, and hydration writes the page's own name over that one.
 */
const idOf = (open: NonNullable<Open>): number => {
  const id = ids.get(open) ?? ++lastId;
  ids.set(open, id);
  return id;
};

/** Every marker in the marker's root, in page order, those of other filters among them. */
const markersBeside = (marker: HTMLElement): ReadonlyArray<HTMLElement> => {
  const root = marker.getRootNode();
  return isFocusRoot(root) ? [...root.querySelectorAll<HTMLElement>(MARKER)] : [marker];
};

/** Whether two markers are of views over one state. */
const shareState = (marker: HTMLElement, other: HTMLElement): boolean =>
  other.dataset.openId === marker.dataset.openId;

/**
 * The marker of the view that `open` names, if it is in the page. Views that each decode the state
 * for themselves hold equal `open` objects with different ids, so without a view over the same
 * object, one that draws an overlay under that name counts. Each view would otherwise take the
 * other to have left, and they would move the overlay back and forth without end.
 */
const holderOf = (marker: HTMLElement): HTMLElement | undefined => {
  const { openIn } = marker.dataset;
  if (openIn === undefined) return undefined;
  const named = markersBeside(marker).filter(
    (other) => other.dataset.view === openIn && other.dataset.openIn === openIn
  );
  return named.find((other) => shareState(marker, other)) ?? named[0];
};

/**
 * Lets the user go on typing in an overlay that moves into a view. Its inputs are new, and would take
 * focus in the first of them, with the caret before the text or the text selected. So as an input
 * takes focus, the one the user edited last gets it, with the caret after its text. That waits until
 * the kit has moved focus too, and Safari has put its own caret back.
 */
const goOnTyping = (box: HTMLElement): void => {
  const onFocus = ({ target }: FocusEvent) => {
    if (!isHTMLElementNamed(target, "input")) return;
    queueMicrotask(() => {
      const edited = box.querySelector("[data-last-edited]");
      const input = isHTMLElementNamed(edited, "input") ? edited : target;
      input.focus({ preventScroll: true });
      // A date input has no caret to set.
      if (input.selectionStart !== null) input.setSelectionRange(input.value.length, input.value.length);
    });
  };
  box.addEventListener("focusin", onFocus, { once: true });
};

/** Where an overlay goes: a view's `key`, or `undefined` for a view without one. */
type Move = { readonly view: string | undefined };

/**
 * Where the overlay moves, or nothing while one view that shows draws it. It moves to the first view
 * that shows. When none shows, it stays in the view it names, or moves to the first view when that
 * one has left the page. The first view to decide marks the chosen one, so the others send nothing.
 */
const moveOf = (marker: HTMLElement): ReadonlyArray<Move> => {
  const markers = markersBeside(marker).filter((other) => shareState(marker, other));
  const holder = holderOf(marker);
  const settled =
    marker.dataset.openIn === undefined
      ? markers.every((other) => other.dataset.view === marker.dataset.view)
      : holder !== undefined && isShown(holder);
  if (settled) return [];
  const chosen = markers.find(isShown) ?? (holder === undefined ? markers[0] : undefined);
  if (chosen === undefined || chosen.hasAttribute("data-chosen")) return [];
  chosen.setAttribute("data-chosen", "");
  // A view without a `key` is an app's only one, so nothing moved.
  const { parentElement, dataset } = chosen;
  if (marker.dataset.openIn !== undefined && dataset.view !== undefined && parentElement !== null) {
    goOnTyping(parentElement);
  }
  return [{ view: chosen.dataset.view }];
};

/**
 * Decides as the marker enters the page, before the host shows a popover or a menu takes focus, so
 * no second overlay opens first. A view that does not hold the overlay decides again when its own
 * bar or the holder's gets or loses its box, which a `display` change and a removal both do.
 */
const PlaceOverlay = Mount.makeStream(
  "Fuse.DataTableFilter.PlaceOverlay",
  { beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
  (marker: unknown) =>
    isHTMLElement(marker)
      ? Stream.concat(Stream.fromIterable(moveOf(marker)), laterMoves(marker))
      : Stream.empty
);

const laterMoves = (marker: HTMLElement): Stream.Stream<Move> => {
  const view = marker.ownerDocument.defaultView;
  const holder = holderOf(marker);
  if (view === null || marker.dataset.openIn === undefined || holder === marker) return Stream.empty;
  return Stream.callback<Move>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const boxes = new view.ResizeObserver(() => {
          for (const move of moveOf(marker)) Queue.offerUnsafe(queue, move);
        });
        for (const row of [rowOf(marker), holder === undefined ? null : rowOf(holder)]) {
          if (row !== null) boxes.observe(row);
        }
        return boxes;
      }),
      (boxes) => Effect.sync(() => boxes.disconnect())
    )
  );
};

/**
 * The view's marker while there is a placement to decide, or nothing. An app with one view and no
 * `key` draws none. A new `view` in the state draws a new marker, which decides afresh.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @returns The marker, or `null`.
 */
export const drawPlacement = <Row, Msg>(ctx: FilterContext<Row, Msg>) => {
  const { h, placement } = ctx;
  if (placement === null) return null;
  return h.span
    .key(`placement:${JSON.stringify(placement.open.view)}`)
    .attrs({
      hidden: "",
      "data-filter-placement": "",
      "data-view": placement.view,
      "data-open-id": String(idOf(placement.open)),
      "data-open-in": placement.open.view ?? undefined,
    })
    .onMount(PlaceOverlay().pipe(Mount.map(({ view }) => placement.moveTo(view))));
};
