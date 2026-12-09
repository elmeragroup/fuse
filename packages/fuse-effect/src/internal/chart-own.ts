// What belongs to one chart's figure and not to a chart nested inside it, such as a chart drawn in
// another chart's tooltip. A cartesian, scatter or live figure is a `chart` slot and a polar figure
// carries `data-polar`, so the nearest figure of either kind owns a node.
import { TOOLTIP_POSITIONER } from "@elmeragroup/fuse-core/components/chart/chart-tooltip-popup";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { isElement, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

/** Every chart family's figure. */
const FIGURE = '[data-slot="chart"], [data-polar]';

/**
 * The figure of any family that owns a node: the nearest one around it, or the node when it is one.
 *
 * @param node - The node.
 * @returns The figure, or null outside every chart.
 */
export const figureOf = (node: Element): Element | null => node.closest(FIGURE);

/**
 * How many charts of any family enclose the figure, 0 for the outermost, as React Fuse's
 * `ChartOwnScope` counts them.
 */
export const depthOf = (figure: Element): number => {
  let depth = 0;
  for (
    let node = figure.parentElement === null ? null : figureOf(figure.parentElement);
    node !== null;
    node = node.parentElement === null ? null : figureOf(node.parentElement)
  ) {
    depth += 1;
  }
  return depth;
};

/**
 * Whether a node belongs to this figure, and not to a chart of either family nested in it, such as a
 * pie in a cartesian chart's tooltip.
 *
 * @param figure - The chart's figure.
 * @param node - The node.
 * @returns Whether the figure owns it.
 */
export const ownedBy = (figure: Element, node: Element): boolean => figureOf(node) === figure;

/**
 * The figure's own elements under a selector, in page order, without a nested chart's.
 *
 * @param figure - The chart's figure.
 * @param within - The element to search, the figure or its frame.
 * @param selector - The elements' selector.
 * @returns The elements.
 */
export const ownElements = (figure: Element, within: Element, selector: string): Element[] =>
  [...within.querySelectorAll(selector)].filter((node) => ownedBy(figure, node));

/**
 * The tooltip popup an event target sits in, when the popup is this figure's own.
 *
 * @param figure - The chart's figure.
 * @param target - The event's target or related target.
 * @returns The popup, or null outside this figure's popup.
 */
export const ownPopup = (figure: Element | null, target: EventTarget | null): Element | null => {
  if (figure === null || !isElement(target)) return null;
  const popup = target.closest(partSelector("tooltip"));
  return popup?.parentElement != null && ownedBy(figure, popup.parentElement) ? popup : null;
};

/**
 * The figure's own tooltip positioner, not a nested chart's.
 *
 * @param figure - The chart's figure.
 * @param within - The element to search, the figure or its frame.
 * @returns The positioner, or null while the view draws none.
 */
export const ownPositioner = (figure: Element, within: Element = figure): HTMLElement | null => {
  for (const node of within.querySelectorAll(`[data-slot="${TOOLTIP_POSITIONER["data-slot"]}"]`)) {
    if (isHTMLElement(node) && node.parentElement !== null && ownedBy(figure, node.parentElement))
      return node;
  }
  return null;
};

/** The figure's chrome, which no runtime draws a part from: its surface's options and its tooltip. */
const CHROME = `[data-slot="chart-surface"], [data-slot="${TOOLTIP_POSITIONER["data-slot"]}"]`;

/**
 * Whether a node sits in this figure's own chrome, such as the option a key step hands focus to or
 * the tooltip's text on a hover step, so a parts observer skips its records. The chrome of a chart
 * this one sits in, such as the tooltip of a chart whose popup shows this one, is not its own.
 *
 * @param figure - The chart's figure.
 * @param node - The record's target.
 * @returns Whether the node is the figure's chrome.
 */
export const inChrome = (figure: Element, node: Element): boolean => {
  const chrome = node.closest(CHROME);
  return chrome !== null && ownedBy(figure, chrome);
};

/**
 * One device pixel's rounding, as the kit's Mount snaps the coordinates it writes.
 *
 * @param value - A coordinate in CSS pixels.
 * @param dpr - The device pixel ratio.
 * @returns The coordinate on the nearest device pixel.
 */
export const snapToPixel = (value: number, dpr: number): number => Math.round(value * dpr) / dpr;
