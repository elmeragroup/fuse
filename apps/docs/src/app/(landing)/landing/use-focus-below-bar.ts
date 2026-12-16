import { useEffect } from "react";
import type { RefObject } from "react";

import { isTypingTarget } from "../../../lib/typing-target";

/**
 * The least room, in px, the landing leaves between its sticky bar and a control it scrolls clear
 * of the bar: 0.5rem, enough for a focus outline drawn outside the control's box.
 */
export function barClearance(): number {
  return 0.5 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
}

/**
 * How far the popup that holds `control` grows up, carrying the control, once the page moves down.
 * A popup that opens above its trigger takes the room up to the window's top edge as its greatest
 * height, and its list scrolls what that cuts off. As the page moves down, that room grows. The
 * popup grows up with it and its list keeps its scroll position, so the control rises with the
 * popup's top edge until the list shows all it hid below the part it shows. Past that, the list
 * scrolls up instead, and the control moves with the page. A list opens scrolled to its selected
 * option, so part of what it hides can lie above.
 */
function cutOffAbove(control: Element): number {
  const popup = control.closest("[data-side=top]");
  let cut = 0;
  for (
    let element = control.parentElement;
    element !== null && popup?.contains(element) === true;
    element = element.parentElement
  ) {
    cut += element.scrollHeight - element.clientHeight - element.scrollTop;
  }
  return cut;
}

/**
 * How far the window must scroll to show `control` below `bar`, negative for a scroll up. The
 * region a control can show in runs from the bar's bottom edge, plus `barClearance`, down to the
 * window's bottom edge. It is 0 when the whole control lies in that region.
 */
function scrollToShow(bar: HTMLElement, control: Element): number {
  const cover = bar.getBoundingClientRect();
  const shown = control.getBoundingClientRect();
  const top = cover.bottom + barClearance();
  const bottom = window.innerHeight;
  if (shown.height > bottom - top) {
    // A control taller than the region, such as a tab panel, cannot show whole. It moves only
    // when a scroll to it stopped with its top edge behind the bar, give or take the pixel a
    // scroll position rounds to. With that edge above the window, the reader is partway down it.
    return shown.top >= cover.top - 1 && shown.top < top ? shown.top - top : 0;
  }
  if (shown.top < top) {
    return shown.top - top - cutOffAbove(control);
  }
  // Focus that returns with `preventScroll`, as it does to an overlay's invoker, can land on a
  // control the page has moved away from.
  return Math.max(shown.bottom - bottom, 0);
}

/**
 * The properties whose animation the hook waits for, as `getKeyframes` names them. A control that
 * another property moves still waits, since its box changes from frame to frame.
 */
const MOVES =
  /^(?:transform|translate|scale|rotate|top|right|bottom|left|inset|margin|padding|width|height|min|max|flex|grid)/u;

/**
 * Whether an animation or a transition can still move `control`, even while its box holds still,
 * as an entry that starts late does. It runs and ends, on the control or an element around it, and
 * animates a property that moves or resizes what it runs on. One elsewhere on the page, one of
 * paint alone, such as a fade or a color, and one that is paused or done move nothing. One that
 * repeats without end would hold the wait forever, and while it moves the control, the control's
 * box changes from frame to frame anyway.
 */
function isMoving(control: Element): boolean {
  return document.getAnimations().some(({ effect, playState }) => {
    return (
      playState === "running" &&
      effect instanceof KeyframeEffect &&
      effect.target?.contains(control) === true &&
      Number.isFinite(effect.getComputedTiming().endTime) &&
      effect.getKeyframes().some((keyframe) => Object.keys(keyframe).some((property) => MOVES.test(property)))
    );
  });
}

/**
 * The keys that scroll the page when no handler takes them. ArrowLeft and ArrowRight are not among
 * them, because the landing has no sideways page scroll.
 */
const SCROLL_KEYS = new Set([" ", "ArrowDown", "ArrowUp", "End", "Home", "PageDown", "PageUp"]);

/**
 * Whether an overlay locks the page's scroll. Base UI's lock hides the body's overflow, since the
 * landing's root element sets no overflow of its own. It engages a task after the overlay opens, so
 * a key before then still scrolls the page.
 */
function isScrollLocked(): boolean {
  return getComputedStyle(document.body).overflowY === "hidden";
}

/**
 * Whether `event` scrolls the page: a scroll key that no handler took, while no overlay locks the
 * page's scroll. A field takes the arrows to move its caret or its value, and Space to type, as a
 * button takes Space as a press. macOS sends End, Home, Page Up and Page Down in a single-line field
 * to the page.
 */
function scrollsPage({ key, defaultPrevented, target }: KeyboardEvent): boolean {
  if (!SCROLL_KEYS.has(key) || defaultPrevented || isScrollLocked()) {
    return false;
  }
  if (key === " ") {
    return !isTypingTarget(target, "button");
  }
  return !(key.startsWith("Arrow") && isTypingTarget(target));
}

/**
 * Keeps keyboard focus in the landing's page content in view below the sticky bar. The browser
 * counts a control behind the bar as visible, so focus that moves there scrolls nothing, and the
 * browser's own scroll to a focused control can stop with the control behind the bar. After a
 * move of focus that follows a key, this scrolls the window by the least distance that shows the
 * control between the bar and the window's bottom edge. A control taller than that region is not
 * shown whole. It moves only when the bar hides its top edge.
 *
 * It follows focus in `main` alone, which leaves out the bar's own controls and the overlays that
 * render outside the page content. The page ends below the footer, so no footer control can sit
 * behind the bar. The Dashboard's overlays render in `main` and scroll with the page, so a control
 * in one of them counts.
 *
 * A pointer press can give a text field `:focus-visible`, so the hook tracks key presses itself
 * and forgets them on `pointerdown` and on the window's `blur`. A press then moves nothing under
 * the pointer, and the focus a window gives back to its control leaves the page where the reader
 * scrolled it.
 *
 * It measures once the control has come to rest: its box is the same in two frames in a row, and
 * no animation moves it. WebKit scrolls an inner pane to the control a frame after `focusin`, so
 * the first measure waits for the frame after it. A scroll moves the control's box, so after one
 * it waits for rest again, by which time a popup has taken its new position. It ends when a
 * control at rest needs less than a pixel of scroll, or once the control has lost focus, as it
 * does to a control removed from the page. The next move of focus, a wheel, a pointer press, the
 * window's `blur` and a key that scrolls the page end it early, so a reader who scrolls while it
 * waits keeps the page where they put it. A key typed into a field does not, so a reader can type
 * before the field shows.
 *
 * @param bar - The sticky bar's element.
 */
export function useFocusBelowBar(bar: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let frame = 0;
    let lastInputWasKey = false;
    const stop = (): void => {
      cancelAnimationFrame(frame);
    };
    const onKeyDown = (): void => {
      lastInputWasKey = true;
    };
    // This runs after the key's own handlers. A handler that takes a key, to flip a switch or to
    // move focus along a list, prevents its scroll.
    const onKeyHandled = (event: KeyboardEvent): void => {
      if (scrollsPage(event)) {
        stop();
      }
    };
    const onOtherInput = (): void => {
      lastInputWasKey = false;
      stop();
    };
    const onFocusIn = ({ target }: FocusEvent): void => {
      stop();
      if (!lastInputWasKey || !(target instanceof Element) || target.closest("main") === null) {
        return;
      }
      let last: DOMRect | undefined;
      const read = (): void => {
        // A control that lost focus without another taking it, as one removed from the page does,
        // has no place to show.
        if (document.activeElement !== target) {
          return;
        }
        const box = target.getBoundingClientRect();
        const atRest =
          last !== undefined && box.top === last.top && box.bottom === last.bottom && !isMoving(target);
        last = box;
        if (atRest) {
          const top = bar.current === null ? 0 : scrollToShow(bar.current, target);
          // The window stops only on whole pixels, so a control on a half pixel can come no closer.
          if (Math.abs(top) < 1) {
            return;
          }
          window.scrollBy({ top, behavior: "instant" });
        }
        frame = requestAnimationFrame(read);
      };
      frame = requestAnimationFrame(read);
    };
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keydown", onKeyHandled);
    document.addEventListener("pointerdown", onOtherInput, true);
    document.addEventListener("wheel", stop, { capture: true, passive: true });
    window.addEventListener("blur", onOtherInput);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keydown", onKeyHandled);
      document.removeEventListener("pointerdown", onOtherInput, true);
      document.removeEventListener("wheel", stop, true);
      window.removeEventListener("blur", onOtherInput);
      document.removeEventListener("focusin", onFocusIn);
      stop();
    };
  }, [bar]);
}
