/**
 * The watch that keeps a select list's scroll arrows right when the list changes without scrolling
 * (#1169). Base UI and the Effect UI kit decide whether each scroll arrow shows when the popup
 * opens and when the list fires `scroll`. Base UI decides once more before it scrolls the list by
 * a hovered arrow. Options that load or go while the popup is open, and a box that grows or
 * shrinks, change how far the list scrolls, and such a change need not fire a `scroll`. An arrow
 * then stays missing, or stays drawn over a row, until the user scrolls. Base UI also hides both
 * arrows when the options of a popup over its trigger change. React Fuse's `Select.Content` and
 * fuse-effect's Select both watch their list here.
 */

/** The distance from an end of the list that Base UI and the kit both count as that end, in px. */
const TOLERANCE = 1;

/** Whether a list can scroll up and down, or whether its arrow for each way is drawn. */
export type ScrollEdges = {
  readonly up: boolean;
  readonly down: boolean;
};

/**
 * The ways `list` can scroll, by the rule Base UI applies to its arrows. The kit's rule differs
 * only for a list that scrolls 2px or less and sits nearer its end.
 */
function edgesOf(list: HTMLElement): ScrollEdges {
  const max = list.scrollHeight - list.clientHeight;
  if (max <= 0) {
    return { up: false, down: false };
  }
  const top = Math.min(Math.max(list.scrollTop, 0), max);
  const nearStart = top <= TOLERANCE;
  const nearEnd = max - top <= TOLERANCE;
  // Within the tolerance of both ends, a list counts as at the nearer one.
  const atStart = nearStart && (!nearEnd || top <= max - top);
  return { up: !atStart, down: atStart || !nearEnd };
}

/** The `scroll` events `watchScrollEdges` dispatched. */
const nudges = new WeakSet<Event>();

/**
 * Whether `event` is a `scroll` that `watchScrollEdges` dispatched, not one the list fired because
 * it scrolled.
 *
 * @param event - A `scroll` event on a watched list.
 * @returns Whether the watch dispatched it.
 */
export function isScrollEdgeNudge(event: Event): boolean {
  return nudges.has(event);
}

/** No end of a list. */
const NEITHER: ScrollEdges = { up: false, down: false };

/**
 * Scrolls `list` until its focused option is clear of each end in `ends` by the list's scroll
 * padding, which is the height of the arrow the renderer has drawn over that end. It moves the
 * list only when the whole option is in view, so a list the user scrolled away from the focused
 * option stays where it is, and so does one whose popup has focus.
 */
function clearFocusedOption(list: HTMLElement, ends: ScrollEdges): void {
  if (!ends.up && !ends.down) {
    return;
  }
  const option = list.querySelector('[role="option"]:focus');
  if (option === null) {
    return;
  }
  const box = list.getBoundingClientRect();
  const row = option.getBoundingClientRect();
  if (row.top < box.top - TOLERANCE || row.bottom > box.bottom + TOLERANCE) {
    return;
  }
  const style = getComputedStyle(list);
  const under = row.bottom - (box.bottom - Number.parseFloat(style.scrollPaddingBottom));
  const over = box.top + Number.parseFloat(style.scrollPaddingTop) - row.top;
  if (ends.down && under > 0) {
    list.scrollTop += under;
  } else if (ends.up && over > 0) {
    list.scrollTop -= over;
  }
}

/**
 * Watches `list` until the returned call. When its options or its box change and the arrows drawn
 * no longer match the ways it can scroll, the watch dispatches a `scroll` event on it, which makes
 * Base UI or the kit decide its arrows again. The owner's scroll handler runs as for a scroll, so a
 * popup still growing over its trigger grows as on a scroll.
 *
 * The watch moves the list in one case only, to keep the focused option clear of an arrow that
 * comes over it. When the list gains a way to scroll, the watch looks for the arrow at that end.
 * If the renderer already draws it and the list scrolled since the last check, as when a listener
 * on the list added the options while the list scrolled, the check that finds the gain acts.
 * Otherwise the watch remembers the end as it dispatches, and the later check that finds the
 * arrow drawn acts. A gain that neither path covers, as when a popup over its trigger grows while
 * it opens, moves nothing, so the selected option stays on the trigger's line. The check acts on a focused
 * option that is whole in view and reaches into the list's scroll padding at that end, which is
 * the arrow's height. It scrolls the list by the overlap, and the list fires a `scroll` of its
 * own for that. A focused option already clear of the arrow causes no scroll. The watch forgets a
 * remembered end at that check, and also when the list scrolls or can no longer scroll that way.
 * At an end whose arrow never comes, as in a list opened by touch in Base UI or one composed
 * without arrows, the watch does not scroll the focused option. Base UI's or the kit's own scroll
 * handler may still move the list when it hears the dispatched event.
 *
 * The watch observes the list's subtree only, so it sees an arrow that `content` draws inside the
 * list as soon as it shows. For an arrow a consumer composes beside the list, the watch scrolls
 * the focused option clear only at the list's next change.
 *
 * The dispatched event does not bubble. Every `scroll` listener on the list hears it, and so does
 * a capture listener on an ancestor. `isScrollEdgeNudge` tells it from a scroll. React Fuse keeps
 * it from `Select.Content`'s `onScroll` only. fuse-effect filters nothing, because the kit's own
 * listener needs the event on the list.
 *
 * A change that leaves the arrows matching dispatches nothing. The watch dispatches once for one
 * mismatch between the ways the list can scroll and the arrows drawn. It dispatches for the same
 * mismatch again only after a check found the arrows matching or mismatched another way, or the
 * list scrolled. A list whose arrows never match, such as one opened by touch in Base UI or one
 * composed without arrows, therefore gets one event and no more while further changes leave the
 * mismatch the same. Each renderer calls the watch when the list attaches and calls the result
 * when it detaches.
 *
 * @param list - The scrolling list, which holds the options.
 * @param drawn - Reads which arrows the renderer draws for `list` now.
 * @returns Stops the watch.
 */
export function watchScrollEdges(list: HTMLElement, drawn: (list: HTMLElement) => ScrollEdges): () => void {
  // The ways the list could scroll at the last check or scroll. The first check only records
  // them, so the open counts as no gain.
  let before: ScrollEdges | undefined;
  // The mismatch the watch last dispatched for, until the arrows match or the list scrolls.
  let dispatched: string | undefined;
  // The ends the list gained at a dispatch. Each stays until its arrow is drawn, the list can no
  // longer scroll that way, or the list scrolls.
  let awaited = NEITHER;
  // Whether the list scrolled since the last check.
  let scrolledSince = false;
  const check = (): void => {
    const edges = edgesOf(list);
    const arrows = drawn(list);
    const gained = { up: before?.up === false && edges.up, down: before?.down === false && edges.down };
    before = edges;
    // An end the list gained since a scroll may have its arrow drawn already, when a listener on
    // the list added the options during the `scroll` and the renderer decided the arrows in it.
    // A gain with no scroll before it, as while a popup opens, has to wait for a dispatch.
    const gainedInScroll = scrolledSince;
    scrolledSince = false;
    const arrived = {
      up: (awaited.up || (gainedInScroll && gained.up)) && arrows.up,
      down: (awaited.down || (gainedInScroll && gained.down)) && arrows.down,
    };
    awaited = { up: awaited.up && edges.up && !arrows.up, down: awaited.down && edges.down && !arrows.down };
    clearFocusedOption(list, arrived);
    if (edges.up === arrows.up && edges.down === arrows.down) {
      dispatched = undefined;
      return;
    }
    const mismatch = JSON.stringify([edges, arrows]);
    if (mismatch === dispatched) {
      return;
    }
    dispatched = mismatch;
    awaited = { up: awaited.up || gained.up, down: awaited.down || gained.down };
    const nudge = new Event("scroll");
    nudges.add(nudge);
    list.dispatchEvent(nudge);
  };
  const scrolled = (event: Event): void => {
    // A capture listener also hears a scroll inside an option, which leaves the list as it was.
    if (event.target === list && !nudges.has(event)) {
      before = edgesOf(list);
      dispatched = undefined;
      awaited = NEITHER;
      scrolledSince = true;
    }
  };
  // A listener on the list may add options when the list scrolls, as one that loads more at the
  // list's end does. A capture listener on the list runs before the others on it, so `before`
  // holds the ways the list scrolled when it fired the event, and the next check counts the end
  // those options gave it as gained.
  list.addEventListener("scroll", scrolled, { capture: true });
  const box = new ResizeObserver(check);
  box.observe(list);
  // Options sit in groups too, so the watch covers the list's whole subtree. Base UI and the kit
  // mark an arrow they show `data-visible`, and a check after that mark changes finds the arrows
  // matching, so the next change that hides them counts as a new mismatch. The same check scrolls
  // the focused option clear of an arrow the list was waiting for.
  const options = new MutationObserver(check);
  options.observe(list, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-visible"],
  });
  return () => {
    list.removeEventListener("scroll", scrolled, { capture: true });
    box.disconnect();
    options.disconnect();
  };
}
