// The inline style a chart part writes on the consumer's element: its own custom properties, under
// whatever style the consumer gave the element.

/** Writes `own` before the consumer's inline style, so a declaration of the consumer's wins. */
export const underStyle = (own: string, consumer: string | undefined): string =>
  consumer === undefined || consumer.trim() === "" ? own : `${own};${consumer}`;
