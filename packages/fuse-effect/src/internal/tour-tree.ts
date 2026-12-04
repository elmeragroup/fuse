// The document or shadow root a `Tour` finds its steps' elements in: the tree its own parts are
// drawn in, as the kit's `Positioning` looks up the popup's anchor in the popup's tree. The owner
// draws no element of its own, so the parts of the `Tour` and of its readers mark the tree under the
// name the owner shares.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Mount from "effect/ui/Mount";

import { isFocusRoot, isNode } from "@elmeragroup/fuse-core/dom/dom-node";

let named = 0;

/**
 * A new name for one `Tour`'s tree.
 *
 * @returns The name, unique in the page.
 */
export const nextTourTree = (): string => {
  named += 1;
  return `fuse-tour-${String(named)}`;
};

/** The nodes each tree's parts are drawn as, by the tree's name. */
const marked = new Map<string, Set<Node>>();

/**
 * The tree the parts marked under `name` are in, or the document while none is drawn.
 *
 * @param name - The name the `Tour` shares.
 * @returns The document or the shadow root.
 */
export const tourTree = (name: string): Document | ShadowRoot => {
  for (const node of marked.get(name) ?? []) {
    const root = node.getRootNode();
    if (node.isConnected && isFocusRoot(root)) return root;
  }
  return document;
};

/**
 * Marks the part it is mounted on as drawn in the tree of the `Tour` that `tree` names, until the
 * part leaves the page.
 */
export const MarkTourTree = Mount.make(
  "FuseTourTree",
  { args: { tree: Schema.String } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, { tree }, changes) =>
    isNode(node)
      ? Effect.sync(() => {
          const nodes = marked.get(tree) ?? new Set<Node>();
          nodes.add(node);
          marked.set(tree, nodes);
          return nodes;
        }).pipe(
          // A tour's name never changes, so the changes only keep the mark until the part unmounts.
          Effect.flatMap((nodes) =>
            Stream.runDrain(changes).pipe(
              Effect.ensuring(
                Effect.sync(() => {
                  nodes.delete(node);
                  if (nodes.size === 0) marked.delete(tree);
                })
              )
            )
          ),
          Effect.as(Component.noop)
        )
      : Effect.succeed(Component.noop)
);
