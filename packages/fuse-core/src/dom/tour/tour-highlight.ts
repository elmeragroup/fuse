// The box a tour draws over a step's element: the lit hole of a spotlight or the outline of a ring.
// Each renderer draws the box and calls `followTourHighlight` while it is mounted.

/**
 * Follows `element` with `node`, a box that ignores the pointer. It follows the element through
 * scrolling, resizing and layout shifts by reading the element's box every frame and writing it as
 * the `--tour-highlight-*` properties when it changed, with no easing. It closes to a point in the
 * middle of the viewport for a centered step, whose `element` is `null`.
 *
 * @param node - The box.
 * @param element - The step's element, or `null` for a centered step.
 * @param padding - The space the box leaves around the element, in pixels.
 * @returns A function that stops following.
 */
export function followTourHighlight(node: HTMLElement, element: Element | null, padding: number): () => void {
  let frame = 0;
  let written = "";
  // The element moves with scrolling, resizing and layout shifts that nothing announces, such as a
  // late image or an opening banner, so every frame reads its box and writes it only when it changed.
  const measure = (): void => {
    // An element that left the page, such as a Beacon that unmounts when its tip ends, keeps its last
    // box while the highlight fades, as the popup's anchor does.
    if (element !== null && !element.isConnected && written !== "") {
      return;
    }
    const box =
      element === null || !element.isConnected
        ? new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0)
        : element.getBoundingClientRect();
    const grow = element === null ? 0 : padding;
    const geometry = `${box.left - grow} ${box.top - grow} ${box.width + grow * 2} ${box.height + grow * 2}`;
    if (geometry === written) {
      return;
    }
    written = geometry;
    const radius = element === null ? 0 : Number.parseFloat(getComputedStyle(element).borderTopLeftRadius);
    node.style.setProperty("--tour-highlight-x", `${box.left - grow}px`);
    node.style.setProperty("--tour-highlight-y", `${box.top - grow}px`);
    node.style.setProperty("--tour-highlight-w", `${box.width + grow * 2}px`);
    node.style.setProperty("--tour-highlight-h", `${box.height + grow * 2}px`);
    node.style.setProperty("--tour-highlight-r", `${(Number.isFinite(radius) ? radius : 0) + grow}px`);
  };
  const follow = (): void => {
    measure();
    frame = requestAnimationFrame(follow);
  };
  follow();
  return () => {
    cancelAnimationFrame(frame);
  };
}
