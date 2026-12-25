// A chart tooltip's outside press and its Escape from outside the plot, as React Fuse's tooltip takes
// them. The popup part carries the mount, so it listens while the view draws the popup and acts while
// the popup is open. A press on the plot or on the popup, which sits inside the figure, stays with the
// chart.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Dismissal from "effect/ui/kit/Dismissal";
import * as Mount from "effect/ui/Mount";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { figureOf } from "./chart-own";

/**
 * Whether a press lands on its target's scrollbar, as Base UI's outside press tells one in
 * `floating-ui-react/hooks/useDismiss.js`. The target is `html` or `body`, or has an `overflow` of
 * `auto` or `scroll` on that axis, and holds more than its client box. The press lies past that
 * box, on the left under RTL for a vertical scrollbar.
 *
 * @param event - The press.
 * @returns Whether it is on a scrollbar.
 */
const onScrollbar = (event: PointerEvent): boolean => {
  const { target } = event;
  if (!isHTMLElement(target)) return false;
  const root = /^(html|body)$/.test(target.nodeName.toLowerCase());
  const style = getComputedStyle(target);
  const scrolls = /auto|scroll/;
  const scrollsX =
    (root || scrolls.test(style.overflowX)) &&
    target.clientWidth > 0 &&
    target.scrollWidth > target.clientWidth;
  const scrollsY =
    (root || scrolls.test(style.overflowY)) &&
    target.clientHeight > 0 &&
    target.scrollHeight > target.clientHeight;
  const onY =
    scrollsY &&
    (style.direction === "rtl"
      ? event.offsetX <= target.offsetWidth - target.clientWidth
      : event.offsetX > target.clientWidth);
  return onY || (scrollsX && event.offsetY > target.clientHeight);
};

const DismissalArgs = Schema.Struct({
  /** Whether the popup shows a point. */
  open: Schema.Boolean,
});

/**
 * Asks to dismiss the active point on Escape, and on a primary press outside the chart's figure,
 * while the popup is open. It emits whether a press outside asked, because the point may open again
 * on the pointer's return only then.
 *
 * The plot handles Escape itself only while one of its options has focus, which a hover never moves
 * there and a tap does not always. For the rest, the open popup joins the kit's `Dismissal` stack for
 * Escape alone, as the kit's `Tooltip` does.
 *
 * For a press outside, mouse and pen ask on `pointerdown`. Touch waits for the press's own click, so
 * a scroll does not dismiss, as the kit's `Dismissal` does, and neither does a keyboard click after a
 * tap that made no click. The mount listens for presses beside the kit's stack, not on it, because
 * that stack hands a press to its topmost layer alone and a chart tooltip is not a modal layer. A
 * Popover open over the chart then still gets its own outside press. A press on an element's
 * scrollbar does not dismiss, as Base UI's outside press skips it. Unlike the stack, the mount counts
 * a press on a toast as outside.
 */
export const TrackTooltipDismissal = Mount.makeStream(
  "Fuse.Chart.TooltipDismissal",
  { args: DismissalArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (popup: unknown, args, changes) => {
    if (!isHTMLElement(popup)) return Stream.empty;
    let open = args.open;
    // The pointer of the touch press outside that waits for its click.
    let touch: number | null = null;
    const document = popup.ownerDocument;
    const presses = Stream.callback<boolean>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controller = new AbortController();
          const capture = { capture: true, signal: controller.signal };
          // The popup sits in its positioner, which the figure holds. The path holds nodes inside a
          // shadow root that the event's target leaves out.
          const away = (event: Event): boolean => {
            const figure = popup.parentElement === null ? null : figureOf(popup.parentElement);
            return open && figure !== null && !event.composedPath().includes(figure);
          };
          document.addEventListener(
            "pointerdown",
            (event) => {
              touch = null;
              if (event.button !== 0 || !event.isPrimary || !away(event) || onScrollbar(event)) return;
              if (event.pointerType === "touch") touch = event.pointerId;
              else Queue.offerUnsafe(queue, true);
            },
            capture
          );
          document.addEventListener(
            "pointercancel",
            (event) => {
              if (event.pointerId === touch) touch = null;
            },
            capture
          );
          document.addEventListener(
            "click",
            (event) => {
              // A keyboard click has no detail.
              if (touch === null || event.detail === 0) return;
              touch = null;
              if (away(event)) Queue.offerUnsafe(queue, true);
            },
            capture
          );
          return controller;
        }),
        (controller) => Effect.sync(() => controller.abort())
      )
    );
    const settings = changes.pipe(
      Stream.tap((next) =>
        Effect.sync(() => {
          open = next.open;
          if (!open) touch = null;
        })
      )
    );
    const escapes = changes.pipe(
      Stream.map((next) => next.open),
      Stream.changes,
      Stream.switchMap((shows) =>
        shows ? Dismissal.trackDismissal(popup, { reasons: ["escape-key"] }) : Stream.empty
      ),
      Stream.map(() => false)
    );
    return Stream.mergeAll([presses, escapes, Stream.drain(settings)], { concurrency: "unbounded" });
  }
);
