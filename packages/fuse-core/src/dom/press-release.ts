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

/** The events that end a press, as both a document and its window dispatch them. */
type PressEndEvents = Pick<
  GlobalEventHandlersEventMap,
  "pointerup" | "pointercancel" | "pointermove" | "pointerout" | "click" | "dragstart"
>;

/** A document or its window, whose captured events end a press. */
type PressEndTarget = {
  addEventListener<K extends keyof PressEndEvents>(
    type: K,
    listener: (event: PressEndEvents[K]) => void,
    options: AddEventListenerOptions
  ): void;
};

/**
 * When a press that ends with no click calls its `onEnd`: `"at-once"`, inside the event that ends
 * it, or `"next-task"`, in the task after that event, as after a click.
 */
export type AbandonedEnd = "at-once" | "next-task";

/** A press that `trackPress` follows, until it ends or its caller stops it. */
export type TrackedPress = {
  /**
   * Whether the pointerdown `down` may replace this press: every press may, except while this one
   * is still down and `down` is another pointer's, such as a second finger's.
   */
  readonly yieldsTo: (down: PointerEvent) => boolean;
  /** Aborts once the press ends or stops, so a caller can tie listeners of its own to the press. */
  readonly signal: AbortSignal;
  /** Stops following the press without calling its `onEnd`. A press that has ended ignores it. */
  readonly stop: () => void;
};

/**
 * Follows the primary press that `down` starts until it ends, and then calls `onEnd` once. While
 * the press is down, only events of its own pointer move it on. The press ends:
 *
 * - in the task after its click, so the click's own handlers and the form submission it starts run
 *   first. A mouse release sends its click in the pointerup's task. A touch sends its compat
 *   mousedown, the focus it moves and its click a task or more after the pointerup, later still in a
 *   browser that waits out a double-tap, and iPad Safari defers an Apple Pencil tap's the same way,
 *   so a touch or pen release waits for its click, `TAP_CLICK_WAIT_MS` at most. A mouse release with
 *   no click, such as one on another element, ends in the task after it.
 * - at its pointercancel, or at a native drag of the pressed node, which never clicks and which
 *   Safari can start without a pointercancel.
 * - at the first move `target` sees with the primary button up while the press is down, after a
 *   release over another frame or outside the window that never reached `target`.
 * - when the pointer leaves the document while pressed, since it may release there and stay
 *   there. A touch leaves the document right after its pointerup, so only a pressed pointer counts.
 *
 * At these last three, which bring no click, `abandoned` says when `onEnd` runs.
 *
 * The listeners capture on `target`, the document or its window, which a caller picks for which
 * listeners of the page run first.
 *
 * @param target - The document or window whose events end the press.
 * @param down - The press's pointerdown.
 * @param onEnd - Runs once when the press ends.
 * @param abandoned - When `onEnd` runs for a press that ends with no click.
 * @returns The tracked press.
 */
export function trackPress(
  target: PressEndTarget,
  down: PointerEvent,
  onEnd: () => void,
  abandoned: AbandonedEnd
): TrackedPress {
  const press: ReleasedPress = {
    pointerId: down.pointerId,
    pointerType: down.pointerType,
    path: down.composedPath(),
  };
  const listening = new AbortController();
  let phase:
    | { readonly _tag: "down" }
    | { readonly _tag: "up"; readonly timer: ReturnType<typeof setTimeout> } = {
    _tag: "down",
  };

  const stop = (): void => {
    if (phase._tag === "up") {
      clearTimeout(phase.timer);
    }
    listening.abort();
  };
  const end = (): void => {
    if (listening.signal.aborted) {
      return;
    }
    stop();
    onEnd();
  };
  // Ends the press after `wait`, unless another end comes first.
  const endAfter = (wait: number): void => {
    if (phase._tag === "up") {
      clearTimeout(phase.timer);
    }
    phase = { _tag: "up", timer: setTimeout(end, wait) };
  };
  const abandon = (): void => {
    if (abandoned === "at-once") end();
    else endAfter(0);
  };
  const own = (event: PointerEvent): boolean => event.pointerId === press.pointerId;

  const capture = { capture: true, signal: listening.signal };
  target.addEventListener(
    "pointerup",
    (event) => {
      if (own(event) && phase._tag === "down")
        endAfter(event.pointerType === "mouse" ? 0 : TAP_CLICK_WAIT_MS);
    },
    capture
  );
  target.addEventListener(
    "pointercancel",
    (event) => {
      if (own(event)) abandon();
    },
    capture
  );
  target.addEventListener(
    "pointermove",
    (event) => {
      if (own(event) && phase._tag === "down" && (event.buttons & 1) === 0) abandon();
    },
    capture
  );
  target.addEventListener(
    "pointerout",
    (event) => {
      if (own(event) && phase._tag === "down" && leavesDocument(event)) abandon();
    },
    capture
  );
  target.addEventListener(
    "click",
    (event) => {
      if (phase._tag === "up" && isPressClick(press, event)) endAfter(0);
    },
    capture
  );
  target.addEventListener("dragstart", abandon, capture);

  return {
    yieldsTo: (next) => listening.signal.aborted || phase._tag === "up" || own(next),
    signal: listening.signal,
    stop,
  };
}
