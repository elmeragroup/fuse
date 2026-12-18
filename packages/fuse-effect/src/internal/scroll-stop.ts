import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { containsAcrossShadowRoots } from "@elmeragroup/fuse-core/dom/dom-node";
import { watchScrollStop } from "@elmeragroup/fuse-core/dom/scroll-stop";

/**
 * Makes a scrolling region a keyboard stop only while it overflows (#1567), as React Fuse's
 * `Sheet.Body` and `ListDetail` pane are: `tabindex="0"` while it scrolls, and `rest` otherwise,
 * where `null` removes the attribute. A region that carries a `tabindex` of its own when it mounts,
 * other than `rest`, keeps it, as a consumer's `tabIndex` wins in React Fuse.
 *
 * With `holder`, the stop also waits until focus has been inside the element it names. The kit's
 * Dialog and Drawer hand their opening focus to the first stop in the popup, where React Fuse's
 * Base UI focuses the popup, so the sheet body takes no stop until the opening focus has landed,
 * and the opening focus goes where it went before the body took a stop.
 *
 * @param rest - The region's `tabindex` while it fits: `"-1"` for a region that takes focus from
 * script, or `null` for none.
 * @param holder - Finds the element focus must reach first, such as the region's dialog.
 * @returns The install for an element mount, which returns what stops the watch.
 */
export const scrollStop =
  (rest: "-1" | null, holder?: (region: HTMLElement) => HTMLElement | null) =>
  (region: HTMLElement): (() => void) => {
    const own = region.getAttribute("tabindex");
    if (own !== null && own !== rest) return () => undefined;
    const write = (value: string | null): void => {
      if (value === null) region.removeAttribute("tabindex");
      else if (region.getAttribute("tabindex") !== value) region.setAttribute("tabindex", value);
    };
    const gate = holder?.(region) ?? null;
    const focusedIn = (): boolean => {
      if (gate === null) return true;
      const active = activeElementFrom(gate);
      return active !== null && containsAcrossShadowRoots(gate, active);
    };
    let reached = focusedIn();
    let scrolls = false;
    const update = (): void => {
      write(scrolls && reached ? "0" : rest);
    };
    const onFocusIn = (): void => {
      if (reached) return;
      reached = true;
      update();
    };
    gate?.addEventListener("focusin", onFocusIn);
    const watch = watchScrollStop(region, (next) => {
      scrolls = next;
      update();
    });
    return () => {
      watch.stop();
      gate?.removeEventListener("focusin", onFocusIn);
      write(rest);
    };
  };
