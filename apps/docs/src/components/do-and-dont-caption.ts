import { Children, cloneElement, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import { afterBoldLead, capitalized, readBoldLead, readLead } from "../lib/do-and-dont";

/** An element whose children the caption reads, such as a list item or a bold run. */
type Parent = ReactElement<{ children?: ReactNode }>;

/**
 * The captions of a comparison's cards: the items of the list a `<DoAndDont>` pairs with its demo,
 * in order, each without its lead word, links and code kept. Generation holds each item to one line
 * of text whose lead word, when it has one, is followed by a word, which may sit in a link or
 * emphasis. The caption uppercases that word.
 *
 * @param items - The list's children: its items, and the line breaks between them.
 * @returns One caption per item.
 */
export function listCaptions(items: ReactNode): readonly ReactNode[] {
  return Children.toArray(items).filter(isParent).map(caption);
}

/** Whether a node is an element with children, such as a list item, and not the text between them. */
function isParent(node: ReactNode): node is Parent {
  return isValidElement<{ children?: ReactNode }>(node);
}

/** A list item as its card's caption. */
function caption(item: Parent): ReactNode {
  const nodes = Children.toArray(item.props.children);
  const [first, ...rest] = nodes;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- React's child type: a run of text is a string, anything else an element
  if (typeof first === "string") {
    const lead = readLead(first);
    if (lead === null) return nodes;
    return lead.rest === "" ? capitalizedStart(rest) : [lead.rest, ...rest];
  }
  if (!isParent(first) || first.type !== "strong") return nodes;
  const { children: bold } = first.props;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- React's child type: a bold lead word is a string
  if (typeof bold !== "string" || readBoldLead(bold) === null) return nodes;
  const [next, ...after] = rest;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- React's child type: a run of text is a string
  if (typeof next !== "string") return capitalizedStart(rest);
  const text = afterBoldLead(next);
  return text === "" ? capitalizedStart(after) : [text, ...after];
}

/** The nodes with the first letter they reach uppercase, inside a link or emphasis when one comes first. */
function capitalizedStart(nodes: readonly ReactNode[]): readonly ReactNode[] {
  const [first, ...rest] = nodes;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- React's child type: a run of text is a string
  if (typeof first === "string") return [capitalized(first), ...rest];
  if (!isParent(first)) return nodes;
  return [cloneElement(first, {}, ...capitalizedStart(Children.toArray(first.props.children))), ...rest];
}
