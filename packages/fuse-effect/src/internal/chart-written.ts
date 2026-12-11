// The options a part's view writes on its element, such as a reference line's form, which the
// runtime that draws the part reads back. Each element's value decodes once per attribute text, so a
// frame reads the same object until the view writes the attribute again.
import * as Option from "effect/Option";

type Read<T> = { readonly text: string; readonly value: T | undefined };

/**
 * Creates a reader of one attribute that decodes each element's text once and hands back the same
 * value while the text holds.
 *
 * @param attribute - The attribute the view writes.
 * @param decode - The text's decode.
 * @returns The reader: the element's value, or `undefined` when it writes none or none decodes.
 */
export const createWrittenReader = <T>(
  attribute: string,
  decode: (text: string) => Option.Option<T>
): ((node: Element) => T | undefined) => {
  const reads = new WeakMap<Element, Read<T>>();
  return (node) => {
    const text = node.getAttribute(attribute);
    if (text === null) return undefined;
    const held = reads.get(node);
    if (held?.text === text) return held.value;
    const value = Option.getOrUndefined(decode(text));
    reads.set(node, { text, value });
    return value;
  };
};
