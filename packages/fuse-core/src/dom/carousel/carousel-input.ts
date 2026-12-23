/**
 * The one owner of the user's input lifetimes over a carousel viewport. It tracks when input that
 * can scroll it begins, and when every such input has ended. The engine asks it whether input is held, so a
 * scroll session goes live only on the user's own scroll and nothing settles under a held finger.
 *
 * Input begins on the viewport: a pointer down, a key down, or a wheel turn along its axis. Its end
 * can land anywhere, so while input is held the owner listens on the viewport's document in the
 * capture phase, which sees every release before any handler can stop it: a pointer up or cancel,
 * a touch end or cancel, a key up, and a lost pointer capture. The window losing focus ends all of
 * it, since its releases go to another window. Pointers are held one by one, by `pointerId`, so one
 * of two fingers lifting leaves the other held. A touch the browser takes for panning cancels its
 * pointer before the pan begins, so that cancel does not end touch input. The finger is still down
 * with no pointer, until a touch event reports no touches left. Where touch events do not exist,
 * nothing would report that, so the cancel ends that touch. A wheel turn has no end event. Its
 * scroll, if any, begins within two frames, since the compositor can deliver the first scroll event
 * a frame after the turn, so it ends then. A turn that arrives while one is held moves that end to
 * two frames after it, so a trackpad gesture is held once, from its first turn to two frames after
 * its last. The document listeners exist only while input is held, so an idle carousel adds none.
 *
 * On a Mac, a key released while Command is down sends no key up. Command's own release therefore
 * ends every held key. A key that is still down is held again from its next repeat.
 */
import { windowShowing } from "@elmeragroup/fuse-core/dom/dom-node";

import type { CarouselOrientation } from "./carousel-engine";

/** What the owner reports. */
export type CarouselInputListener = {
  /** Called when input that can scroll the viewport begins, while none was held or more of it. */
  readonly onInput: () => void;
  /** Called when every held input has ended. */
  readonly onRelease: () => void;
};

/** A running owner. */
export type CarouselInput = {
  /** Whether any input that can scroll the viewport is held. */
  readonly held: () => boolean;
  /** Stops listening. */
  readonly destroy: () => void;
};

/**
 * Creates the owner of a viewport's input lifetimes.
 *
 * @param viewport - The scroll container input begins on.
 * @param orientation - The axis it scrolls on, which says which wheel turns can scroll it.
 * @param listener - Where the owner reports.
 * @returns The owner. Call `destroy` when the viewport unmounts.
 */
export function createCarouselInput(
  viewport: HTMLElement,
  orientation: CarouselOrientation,
  listener: CarouselInputListener
): CarouselInput {
  const doc = viewport.ownerDocument;
  const vertical = orientation === "vertical";
  const view = doc.defaultView;
  const touchEvents = view !== null && "ontouchstart" in view;
  // What is held: the pointers down, by `pointerId`, whether a touch the browser took for panning
  // is still down without its pointer, the keys down, by physical key, and a wheel turn.
  const pointers = new Map<number, "touch" | "other">();
  let panning = false;
  const keys = new Set<string>();
  let wheelFrame: number | null = null;
  // The release listeners of the input held now, removed together by aborting.
  let releases: AbortController | null = null;
  const passive = { passive: true } as const;

  function held(): boolean {
    return pointers.size > 0 || panning || keys.size > 0 || wheelFrame !== null;
  }

  /** Runs a change to what is held, and reports the input beginning or all of it ending. */
  function change(apply: () => void, began: boolean): void {
    const before = held();
    apply();
    const after = held();
    if (!before && after) {
      listen();
    }
    if (began) {
      listener.onInput();
    }
    if (before && !after) {
      unlisten();
      listener.onRelease();
    }
  }

  function endAll(): void {
    change(() => {
      pointers.clear();
      panning = false;
      keys.clear();
      dropWheel();
    }, false);
  }

  /** Forgets a held wheel turn, canceling its frame while the window still shows the document. */
  function dropWheel(): void {
    if (wheelFrame !== null) {
      windowShowing(doc)?.cancelAnimationFrame(wheelFrame);
      wheelFrame = null;
    }
  }

  function onPointerDown(event: PointerEvent): void {
    change(() => pointers.set(event.pointerId, event.pointerType === "touch" ? "touch" : "other"), true);
  }

  function onPointerUp(event: PointerEvent): void {
    change(() => pointers.delete(event.pointerId), false);
  }

  function onPointerCancel(event: PointerEvent): void {
    change(() => {
      // A touch canceled for panning is still down; a touch event says when every finger is up.
      if (pointers.delete(event.pointerId) && event.pointerType === "touch" && touchEvents) {
        panning = true;
      }
    }, false);
  }

  function onTouchEnd(event: TouchEvent): void {
    if (event.touches.length === 0) {
      change(() => {
        panning = false;
        // Every finger is up, those whose pointer was canceled and any whose lift came first.
        for (const [id, kind] of pointers) {
          if (kind === "touch") {
            pointers.delete(id);
          }
        }
      }, false);
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    change(() => keys.add(event.code), true);
  }

  function onKeyUp(event: KeyboardEvent): void {
    change(() => {
      if (event.key === "Meta") {
        keys.clear();
      } else {
        keys.delete(event.code);
      }
    }, false);
  }

  function onLostCapture(event: PointerEvent): void {
    // A touch loses capture as the browser takes it for panning, which its cancel already covers.
    if (event.pointerType !== "touch") {
      change(() => pointers.delete(event.pointerId), false);
    }
  }

  function onWheel(event: WheelEvent): void {
    // Any movement along the axis scrolls it, a diagonal turn's included. Shift turns a vertical
    // wheel sideways, onto a horizontal carousel's axis and off a vertical one's.
    const along = vertical
      ? event.deltaY !== 0 && !event.shiftKey
      : event.deltaX !== 0 || (event.shiftKey && event.deltaY !== 0);
    const shown = windowShowing(doc);
    if (!along || shown === null) {
      return;
    }
    change(() => {
      // A turn while the last one is held extends its hold to two frames from now, so a trackpad
      // gesture, which turns every frame or so, stays one held input with one release at its end,
      // rather than releasing and taking the document listeners again every other frame.
      dropWheel();
      // An animation frame runs only while its window shows the document that requested it.
      wheelFrame = shown.requestAnimationFrame(() => {
        wheelFrame = shown.requestAnimationFrame(() => {
          change(() => {
            wheelFrame = null;
          }, false);
        });
      });
    }, true);
  }

  function listen(): void {
    // An iframe's window may show another document by the time input ends, and any call on it
    // throws once that document is cross-origin. Aborting the signal removes the listeners without
    // a call on the window.
    releases = new AbortController();
    const { signal } = releases;
    const capture = { capture: true, passive: true, signal } as const;
    doc.addEventListener("pointerup", onPointerUp, capture);
    doc.addEventListener("pointercancel", onPointerCancel, capture);
    doc.addEventListener("lostpointercapture", onLostCapture, capture);
    doc.addEventListener("touchend", onTouchEnd, capture);
    doc.addEventListener("touchcancel", onTouchEnd, capture);
    doc.addEventListener("keyup", onKeyUp, capture);
    view?.addEventListener("blur", endAll, { passive: true, signal });
  }

  function unlisten(): void {
    releases?.abort();
    releases = null;
  }

  viewport.addEventListener("pointerdown", onPointerDown, passive);
  viewport.addEventListener("keydown", onKeyDown, passive);
  viewport.addEventListener("wheel", onWheel, passive);

  return {
    held,
    destroy() {
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("keydown", onKeyDown);
      viewport.removeEventListener("wheel", onWheel);
      dropWheel();
      pointers.clear();
      panning = false;
      keys.clear();
      unlisten();
    },
  };
}
