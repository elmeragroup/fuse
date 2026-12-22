// A legend toggle's highlight, once the toggle has left the page.
import { isElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { ownedBy } from "./chart-own";

/** A legend toggle's button. */
const TOGGLE = '[data-slot="chart-legend-toggle"]';

/**
 * Follows the toggle that last highlighted its series. The browser sends an element that leaves the
 * page no `pointerleave`, so the series would stay highlighted. This follows the element and not
 * its key, since a key can stay in the chart, or come back, after its toggle has gone.
 *
 * @param figure - The chart's figure.
 * @param left - Called when the toggle has left the page.
 * @param signal - Stops following.
 * @returns The check, for a chart to run once its parts may have changed.
 */
export const watchHighlightedToggle = (
  figure: Element,
  left: () => void,
  signal: AbortSignal
): (() => void) => {
  let toggle: Element | null = null;
  const highlighted = ({ target }: Event) => {
    if (isElement(target) && target.matches(TOGGLE) && ownedBy(figure, target)) toggle = target;
  };
  // Neither event bubbles, and both pass the figure on their way down to the toggle.
  const options = { capture: true, signal };
  figure.addEventListener("pointerenter", highlighted, options);
  figure.addEventListener("focus", highlighted, options);
  return () => {
    if (toggle === null || toggle.isConnected) return;
    toggle = null;
    left();
  };
};
