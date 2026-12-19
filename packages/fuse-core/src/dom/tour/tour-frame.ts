// The one frame loop a tour reads its step's element in. `followTourHighlight` and `watchTourRoom`
// both follow the element every frame, because a page moves it in ways nothing announces, such as a
// late image or an opening banner. They share this loop, which reads each element's box once a frame.

/** One follower of an element: where it finds the element, and what it does with its box. */
type Follower = {
  readonly element: () => Element | null;
  readonly onFrame: (box: DOMRect | null) => void;
};

const followers = new Set<Follower>();
let frame = 0;

/** The element's box, read once per element per frame, or `null` while it is not on the page. */
function boxOf(element: Element | null, read: Map<Element, DOMRect>): DOMRect | null {
  if (element === null || !element.isConnected) {
    return null;
  }
  const known = read.get(element);
  if (known !== undefined) {
    return known;
  }
  const box = element.getBoundingClientRect();
  read.set(element, box);
  return box;
}

function tick(): void {
  const read = new Map<Element, DOMRect>();
  for (const follower of [...followers]) {
    if (followers.has(follower)) {
      follower.onFrame(boxOf(follower.element(), read));
    }
  }
  frame = followers.size === 0 ? 0 : requestAnimationFrame(tick);
}

/**
 * Calls `onFrame` with the element's box now and on every animation frame after, until the returned
 * function stops it. Every follower of the same element gets the box from one read per frame.
 *
 * @param element - Returns the element to follow, or `null` while there is none.
 * @param onFrame - Called with the element's box, or `null` while `element` returns `null` or an
 *   element no longer on the page.
 * @returns A function that stops following.
 */
export function followTourElement(
  element: () => Element | null,
  onFrame: (box: DOMRect | null) => void
): () => void {
  const follower: Follower = { element, onFrame };
  followers.add(follower);
  onFrame(boxOf(element(), new Map()));
  if (frame === 0) {
    frame = requestAnimationFrame(tick);
  }
  return () => {
    followers.delete(follower);
    if (followers.size === 0 && frame !== 0) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}
