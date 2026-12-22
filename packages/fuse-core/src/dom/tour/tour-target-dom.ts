// Finding a step's element in the page. The session waits here for a step's element before it
// shows the step; nothing here touches React or the session state.

import { isShadowRoot } from "../dom-node";

/**
 * The attribute plain HTML marks a step's element with: `data-tour-step="<tourId>.<stepId>"`.
 *
 * @public
 */
export const TOUR_STEP_ATTRIBUTE = "data-tour-step";

/**
 * The element whose `data-tour-step` names `key`. The attribute holds a space-separated list, so
 * one element can serve several tours, and the match is by whole entry: `welcome.step-1` never
 * matches `welcome.step-10`.
 *
 * @param key - The step key, `"<tourId>.<stepId>"`.
 * @param tree - The document or shadow root to search, the document unless given.
 * @returns The first such element in tree order, or `null`.
 */
export function queryTourStepElement(key: string, tree: Document | ShadowRoot = document): Element | null {
  return tree.querySelector(`[${TOUR_STEP_ATTRIBUTE}~="${CSS.escape(key)}"]`);
}

/**
 * Whether a user could see `element`: it is connected, laid out with a size, and not hidden by
 * `display`, `visibility`, `content-visibility` or zero opacity.
 *
 * @param element - The element.
 * @returns Whether it is visible.
 */
export function isTourTargetVisible(element: Element): boolean {
  if (!element.isConnected) {
    return false;
  }
  // Safari before 17.4, inside Fuse's floor, has no `checkVisibility`. There the zero-size check
  // below covers `display: none`, and the computed style covers `visibility`.
  const shown =
    "checkVisibility" in element
      ? element.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
          contentVisibilityAuto: true,
        })
      : getComputedStyle(element).visibility !== "hidden";
  if (!shown) {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Whether at least 80% of `element`, or of the viewport when it is taller, lies inside the
 * viewport, so the session can show the step without scrolling.
 *
 * @param element - The element.
 * @returns Whether it is mostly in view.
 */
export function isMostlyInView(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  const height = window.innerHeight;
  const visible = Math.min(rect.bottom, height) - Math.max(rect.top, 0);
  return visible >= Math.min(rect.height, height) * 0.8;
}

/** Options for `waitForTourTarget`. */
export type WaitForTourTargetOptions = {
  /** How long to wait, in milliseconds. */
  readonly timeoutMs: number;
  /** Ends the wait early. */
  readonly signal: AbortSignal;
  /** The document or shadow root whose changes it follows, the document unless given. */
  readonly tree?: Document | ShadowRoot;
};

/**
 * Waits for `find` to return a visible element. It looks again at most once per frame while the
 * tree changes, through one `MutationObserver` on the tree's root, and gives up after `timeoutMs`.
 * While `find` returns an element that is not visible yet, it looks again on every frame, because an
 * element that fades in, such as one in a dialog that opens, changes nothing in the tree.
 *
 * @param find - Finds the element, or returns `null`.
 * @param options - The timeout and the abort signal.
 * @returns The element, or `null` on timeout or abort. It never rejects.
 */
export function waitForTourTarget(
  find: () => Element | null,
  { timeoutMs, signal, tree = document }: WaitForTourTargetOptions
): Promise<Element | null> {
  if (signal.aborted) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let frame = 0;
    const checkNextFrame = (): void => {
      if (frame === 0) {
        frame = requestAnimationFrame(check);
      }
    };
    const observer = new MutationObserver(checkNextFrame);
    const finish = (element: Element | null): void => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      resolve(element);
    };
    function check(): void {
      frame = 0;
      const found = find();
      if (found === null) {
        return;
      }
      if (isTourTargetVisible(found)) {
        finish(found);
      } else {
        checkNextFrame();
      }
    }
    const onAbort = (): void => {
      finish(null);
    };
    const timer = setTimeout(() => {
      const found = find();
      finish(found !== null && isTourTargetVisible(found) ? found : null);
    }, timeoutMs);
    signal.addEventListener("abort", onAbort);
    observer.observe(isShadowRoot(tree) ? tree : tree.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class", "hidden", TOUR_STEP_ATTRIBUTE],
    });
    check();
  });
}
