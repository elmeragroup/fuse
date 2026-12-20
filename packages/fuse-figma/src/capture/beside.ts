/**
 * The elements a renderer draws beside a cell's root, as Popover draws its arrow after its scrolling
 * popup, and their move into the root while the capture and the probe measure them. Both functions
 * run in the page and reach nothing outside their own bodies, so Playwright takes each as a page
 * function and DevTools takes each as the source of `Runtime.callFunctionOn`. The read (`readCell`),
 * the capture's measurement and the probe all find the elements through {@link besidesOf}.
 */

/**
 * Find the elements beside a root: for each selector, the first element of the document that
 * matches it, where that element is a later sibling of the root. A selector that matches nothing
 * there, as in a cell drawn without the arrow, adds nothing, and an element two selectors match
 * comes once.
 *
 * @param root - The cell's root.
 * @param selectors - The selectors from the document of the elements beside the root, in order.
 * @returns The elements beside the root, in the selectors' order.
 */
export function besidesOf(root: Element, selectors: readonly string[]): Element[] {
  const found: Element[] = [];
  for (const selector of selectors) {
    const each = root.ownerDocument.querySelector(selector);
    if (
      each !== null &&
      each.parentNode === root.parentNode &&
      (root.compareDocumentPosition(each) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
      !found.includes(each)
    ) {
      found.push(each);
    }
  }
  return found;
}

/**
 * Move the elements beside a root to the end of the root, in order, where the capture lays them out
 * as the root's last children, and return what puts them back. The undo restores them in the
 * reverse order, so each goes back before the sibling it had, which is already back in place.
 *
 * @param root - The cell's root.
 * @param besides - The elements beside it, as {@link besidesOf} finds them.
 * @returns What puts each element back where it was.
 */
export function moveBesideIn(root: Element, besides: readonly Element[]): () => void {
  const homes = besides.map((each) => ({ each, parent: each.parentNode, next: each.nextSibling }));
  root.append(...besides);
  return () => {
    for (const { each, parent, next } of [...homes].reverse()) {
      parent?.insertBefore(each, next);
    }
  };
}
