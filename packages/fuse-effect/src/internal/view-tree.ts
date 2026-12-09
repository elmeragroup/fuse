/**
 * Walks the nodes a view builds before the runtime draws them, as DataTable finds a table a
 * consumer's hooks wrapped and DataTableFilter finds the parts a bar's composition placed. A walk
 * goes through elements' children and through what a child component's parent passed for its slots,
 * which the parent's view holds. It does not go into a headless child's `view` or a `fallback`,
 * which are functions the runtime runs later, so a node inside one is not found.
 */
import * as View from "effect/ui/View";

/**
 * The nodes view input draws: holes dropped, text as a text node, a builder built.
 *
 * @template Msg - The message the view sends.
 * @template R - The view's requirements.
 * @param input - The view input.
 * @returns The nodes.
 */
export const nodesOf = <Msg, R>(input: View.Input<Msg, R>): ReadonlyArray<View.Node<Msg, R>> =>
  View.children([input]);

/**
 * Calls `visit` on each node in document order. The walk goes inside a node only when `visit`
 * returns `"enter"`.
 *
 * @template Msg - The message the view sends.
 * @template R - The view's requirements.
 * @param nodes - The nodes.
 * @param visit - Sees a node and says whether the walk goes inside it.
 */
export const walkNodes = <Msg, R>(
  nodes: ReadonlyArray<View.Node<Msg, R>>,
  visit: (node: View.Node<Msg, R>) => "enter" | "skip"
): void => {
  for (const node of nodes) {
    if (visit(node) === "skip") continue;
    if (node._tag === "Element") walkNodes(node.children, visit);
    else if (node._tag === "Child") {
      for (const input of Object.values(node.slots ?? {})) walkNodes(nodesOf(input), visit);
    }
  }
};

/**
 * `nodes` with each node `replace` takes swapped for the nodes it returns, in document order. A
 * node `replace` leaves, with `undefined`, is walked inside. A node that holds no replaced node
 * stays the same object, as does the array when none of `nodes` changed.
 *
 * @template Msg - The message the view sends.
 * @template R - The view's requirements.
 * @param nodes - The nodes.
 * @param replace - The nodes that take a node's place, or `undefined` to keep it.
 * @returns The nodes with the replacements.
 */
export const replaceNodes = <Msg, R>(
  nodes: ReadonlyArray<View.Node<Msg, R>>,
  replace: (node: View.Node<Msg, R>) => ReadonlyArray<View.Node<Msg, R>> | undefined
): ReadonlyArray<View.Node<Msg, R>> => {
  const replaced = nodes.flatMap((node): ReadonlyArray<View.Node<Msg, R>> => {
    const swapped = replace(node);
    if (swapped !== undefined) return swapped;
    switch (node._tag) {
      case "Element": {
        const children = replaceNodes(node.children, replace);
        return children === node.children ? [node] : [{ ...node, children }];
      }
      case "Child": {
        const slots = Object.entries(node.slots ?? {}).map(([name, input]) => {
          const inner = nodesOf(input);
          const done = replaceNodes(inner, replace);
          return [name, done === inner ? input : done] as const;
        });
        return slots.every(([name, input]) => node.slots?.[name] === input)
          ? [node]
          : [{ ...node, slots: Object.fromEntries(slots) }];
      }
      case "Text":
      case "Outlet":
        return [node];
    }
  });
  return replaced.length === nodes.length && replaced.every((node, index) => node === nodes[index])
    ? nodes
    : replaced;
};
