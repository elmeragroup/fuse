import { cdp } from "vitest/browser";

const PRESS_END_TYPES: ReadonlySet<string> = new Set([
  "pointerup",
  "pointercancel",
  "mouseup",
  "pointermove",
  "pointerout",
]);

/**
 * The test document's live listeners for the events that end a press, as Chromium's DevTools
 * protocol lists them. Vitest renders the test document in a frame, so the frame carries a marker
 * while the top page looks it up.
 */
async function livePressEndListeners(): Promise<number> {
  const frame = window.frameElement;
  if (frame === null) {
    throw new Error("expected the test document in a frame");
  }
  const session = cdp();
  frame.setAttribute("data-press-end-listeners", "");
  try {
    const { result } = await session.send("Runtime.evaluate", {
      expression: 'document.querySelector("[data-press-end-listeners]").contentDocument',
    });
    if (result.objectId === undefined) {
      throw new Error("expected the test document's remote object");
    }
    // The document belongs to another frame than the top page's context, and Chromium lists its
    // listeners only with `pierce`. `depth: 0` leaves out its descendants' listeners.
    const { listeners } = await session.send("DOMDebugger.getEventListeners", {
      objectId: result.objectId,
      depth: 0,
      pierce: true,
    });
    await session.send("Runtime.releaseObject", { objectId: result.objectId });
    return listeners.filter((listener) => PRESS_END_TYPES.has(listener.type)).length;
  } finally {
    frame.removeAttribute("data-press-end-listeners");
  }
}

/**
 * Starts counting the test document's listeners for `pointerup`, `pointercancel`, `mouseup`, `pointermove` and `pointerout`
 * above the ones live now. Chromium only.
 *
 * @returns Reads how many more such listeners are live than at the call.
 */
export async function watchPressEndListeners(): Promise<() => Promise<number>> {
  const baseline = await livePressEndListeners();
  return async () => (await livePressEndListeners()) - baseline;
}
