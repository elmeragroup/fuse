import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

/**
 * Each run of text in `label` drawn in a `<span>` keyed by `state`, and each element as it is. The
 * kit's `View.build` joins adjacent text into one run first, so `["Delete ", count, " items"]` is
 * one span and one flex item. A run of only whitespace stays bare, so it adds no flex item and no
 * gap. It builds the consumer's label, which ConfirmButton draws whole as the button's children, to
 * find the runs of text in it.
 *
 * @template Msg - The message the label sends.
 * @param h - The consumer's view helper.
 * @param label - The label.
 * @param state - The state the label is drawn in, which keys each span.
 * @returns The label's nodes.
 */
export const labelNodes = <Msg>(
  h: Html.H<Msg>,
  label: View.Input<Msg>,
  state: "rest" | "armed"
): ReadonlyArray<View.Input<Msg>> =>
  View.build(h.span, [label]).children.map((node, index) =>
    node._tag === "Text" && node.text.trim() !== ""
      ? h.span.key(`${state}-${String(index)}`).children(node.text)
      : node
  );
