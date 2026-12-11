// The inline style a chart part writes on the consumer's element: its own custom properties, under
// whatever style the consumer gave the element.
import type * as View from "effect/ui/View";

import { withForward } from "./styled";

/** Writes `own` before the consumer's inline style, so a declaration of the consumer's wins. */
export const underStyle = (own: string, consumer: string | undefined): string =>
  consumer === undefined || consumer.trim() === "" ? own : `${own};${consumer}`;

/**
 * A custom property list as an inline style, each value written as React writes one, and a value
 * left undefined written not at all.
 *
 * @param properties - Each property's name and value, in the order the style lists them.
 * @returns The style.
 */
export const styleOf = (properties: ReadonlyArray<readonly [string, string | number | undefined]>): string =>
  properties.flatMap(([name, value]) => (value === undefined ? [] : [`${name}:${String(value)}`])).join(";");

/**
 * The consumer's element with the part's own custom properties under the consumer's style.
 *
 * @param element - The consumer's element.
 * @param own - The part's own style.
 * @returns The element, which writes both.
 */
export const withOwnStyle = <B extends View.PartTarget<string>>(
  element: B,
  own: string
): ReturnType<B["attr"]> =>
  withForward(element, (node) => ({ attrs: { style: underStyle(own, node.elementAttrs.style) } }));
