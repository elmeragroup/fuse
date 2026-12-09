import * as View from "effect/ui/View";

import { decorativeElement } from "./styled";

/**
 * Builds a timeline item with its visually hidden status text, such as "Completed", as its first
 * child, so a screen reader reads the status before the item's title, as React Fuse's item renders
 * it. A `forward` hook adds children only after the consumer's, which is upstream debt (#1434), so
 * the item is built here, after every hook on it, and the text goes in front of the children it
 * holds.
 *
 * @template Msg - The message the item's children send.
 * @template R - The item's requirements.
 * @param item - The item's builder, as its last `forward` hook receives it.
 * @param text - The status text.
 * @returns The built item.
 */
export const withStatusFirst = <Msg, R, E, N>(
  item: View.ElementBuilder<Msg, R, E, N>,
  text: string
): View.Element<Msg, R> => {
  const built = View.build(item, []);
  const status = View.build(decorativeElement("span").class("sr-only").children(`${text} `), []);
  return { ...built, children: [status, ...built.children] };
};
