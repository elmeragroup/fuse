/**
 * How far a focused element's outline reaches past each side of its scroll box's padding box, the
 * box the strip clips to. Oracle: the outline's extent from its computed width and offset.
 *
 * @param element - The focused element.
 * @param box - The scroll box that clips it.
 * @returns The overflow past the left, right, top and bottom edges, each 0 when it stays inside.
 */
export function outlineCut(element: HTMLElement, box: HTMLElement): readonly number[] {
  const style = getComputedStyle(element);
  const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
  const outline = element.getBoundingClientRect();
  const frame = box.getBoundingClientRect();
  const left = frame.left + box.clientLeft;
  const top = frame.top + box.clientTop;
  return [
    left - (outline.left - reach),
    outline.right + reach - (left + box.clientWidth),
    top - (outline.top - reach),
    outline.bottom + reach - (top + box.clientHeight),
  ].map((cut) => Math.max(0, cut));
}
