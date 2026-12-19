// The inline style a chart part writes on the consumer's element: its own custom properties, under
// whatever style the consumer gave the element. `underStyle` and `withOwnStyle` live in `styled.ts`,
// which other parts share, and this module passes them on to the charts.
export { underStyle, withOwnStyle } from "./styled";

/**
 * A custom property list as an inline style, each value written as React writes one, and a value
 * left undefined written not at all.
 *
 * @param properties - Each property's name and value, in the order the style lists them.
 * @returns The style.
 */
export const styleOf = (properties: ReadonlyArray<readonly [string, string | number | undefined]>): string =>
  properties.flatMap(([name, value]) => (value === undefined ? [] : [`${name}:${String(value)}`])).join(";");
