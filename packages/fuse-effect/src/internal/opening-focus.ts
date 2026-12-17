import { isElement, windowShowing } from "@elmeragroup/fuse-core/dom/dom-node";

import { listenerMount, mountPart } from "./element-mount";

// The kit's Dialog and Drawer focus with preventScroll. Remove this module and its uses in Dialog
// and Sheet when the kit scrolls the first focus into view (#1557).
const ScrollOpeningFocus = listenerMount(
  "Fuse.ScrollOpeningFocus",
  (popup) => {
    const { ownerDocument } = popup;
    const view = windowShowing(ownerDocument);
    if (view === null) return () => undefined;
    const reveal = ({ target }: FocusEvent) => {
      windowShowing(ownerDocument)?.cancelAnimationFrame(frame);
      if (isElement(target) && target !== popup) {
        target.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
    const disarm = () => popup.removeEventListener("focusin", reveal, true);
    // The kit can skip focus, for example when another dialog opens above this one.
    const finish = () => {
      if (popup.hasAttribute("data-starting-style")) frame = view.requestAnimationFrame(finish);
      else disarm();
    };
    // The popup mount queues this frame before the portal hands off focus. Child mounts
    // and their microtasks have had a chance to focus a control by then.
    let frame = view.requestAnimationFrame(() => {
      if (popup.matches(":focus-within:not(:focus)")) return;
      popup.addEventListener("focusin", reveal, { capture: true, once: true });
      frame = view.requestAnimationFrame(finish);
    });
    return () => {
      windowShowing(ownerDocument)?.cancelAnimationFrame(frame);
      disarm();
    };
  },
  { beforeCommit: true }
);

/**
 * Scrolls into view the control the kit focuses as a popup opens. Its `root` goes on an open popup
 * that takes the opening focus. It skips a popup that already holds focus inside, so a control a
 * child focuses on mount keeps the scroll position.
 */
export const OpeningFocus = mountPart("FuseOpeningFocus", ScrollOpeningFocus);
