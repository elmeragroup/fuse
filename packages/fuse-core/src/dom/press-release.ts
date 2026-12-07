import { isHTMLElement, isNode, isPointerEvent } from "./dom-node";

/**
 * How long a touch press waits for its click once the touch lifts. A browser sends a tap's compat
 * mousedown, mouseup and click after the pointerup. Chromium sent them 5ms later in this package's
 * tests, and a browser that keeps double-tap zoom first waits out its double-tap delay, which this
 * bound covers. It is a cleanup timeout, not a measured browser delay. A click later than that
 * comes after the press ends.
 */
export const TAP_CLICK_WAIT_MS = 500;

/** A released press whose click may still come. */
type ReleasedPress = {
  /** The pointer that pressed. */
  readonly pointerId: number;
  /** Whether the press is a touch, whose click carries a pointer id of its own. */
  readonly pointerType: string;
  /** The press's path, on which its click lands. */
  readonly path: ReadonlyArray<EventTarget>;
};

/**
 * Whether `click` is the click that `press`'s release brought: trusted, from a pointer, and landing
 * on the pressed path. A mouse or pen click carries the press's pointer id. A touch's compat click
 * may not, since WebKit sends a touch's pointerup with id 0 and its click with id 1. A click that is
 * no `PointerEvent`, in an engine without them, carries no id. It reads `PointerEvent` from the
 * target's window, so a click in a same-origin frame keeps its id check. A keyboard click, with a
 * `detail` of 0, a consumer's `click()` and another pointer's click are not the press's click. The
 * caller checks that the press has been released.
 *
 * @param press - The released press.
 * @param click - The click.
 * @returns Whether the click is the press's.
 */
export function isPressClick(press: ReleasedPress, click: MouseEvent): boolean {
  const { target } = click;
  if (!click.isTrusted || click.detail === 0 || target === null) return false;
  if (!press.path.includes(target)) return false;
  return (
    press.pointerType === "touch" ||
    !(isNode(target) && isPointerEvent(click, target)) ||
    click.pointerId === press.pointerId
  );
}

/** The elements that can show another document, which a pointer moving into them enters. */
const FRAME_HOSTS: ReadonlySet<string> = new Set(["iframe", "frame", "object", "embed"]);

/**
 * Whether the pointerout `out` takes the pointer out of its document. Chromium names the iframe
 * the pointer moves into, and a pointer that leaves the window names nothing.
 *
 * @param out - The pointerout.
 * @returns Whether the pointer left the document.
 */
export function leavesDocument(out: PointerEvent): boolean {
  const next = out.relatedTarget;
  return next === null || (isHTMLElement(next) && FRAME_HOSTS.has(next.localName));
}
