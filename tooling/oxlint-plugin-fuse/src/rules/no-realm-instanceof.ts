import type { Rule } from "@oxlint/plugins";

import { unwrap } from "../ast-walk.ts";

/** The DOM constructors a node or an event comes from: each window has its own copy of each. */
const DOM_CONSTRUCTOR =
  /^(?:Node|Element|Text|Comment|Document|DocumentFragment|ShadowRoot|Window|HTML\w*Element|SVG\w*Element|MathMLElement|\w*Event)$/u;

/**
 * `node instanceof HTMLElement` compares against the running window's constructor, so it is false
 * for a node from a same-origin frame, and a mount that checks its host that way does nothing there.
 * Fuse code checks nodes and events through core's `dom/dom-node.ts`, which reads the node type or
 * the node's own window. A constructor read from a window, `view.HTMLElement`, is that check's own
 * form and is not reported.
 *
 * Scope: the right operand is a bare identifier naming a DOM node, element or event constructor.
 * `View.ElementBuilder` and other member expressions, and classes of Fuse's own, are not reported.
 */
export const noRealmInstanceof: Rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Forbid `instanceof` against a DOM constructor; check through core's `dom/dom-node.ts`.",
    },
    messages: {
      realm:
        "`instanceof {{name}}` is false for a node or an event from a same-origin frame. Check it through core's `dom/dom-node.ts`, such as `isHTMLElement`, `isHTMLElementNamed`, `isElement`, `isNode` or `isKeyboardEvent`.",
    },
    schema: [],
  },
  create(context) {
    return {
      BinaryExpression(node) {
        if (node.operator !== "instanceof") return;
        const right = unwrap(node.right);
        if (right.type === "Identifier" && DOM_CONSTRUCTOR.test(right.name))
          context.report({ node, messageId: "realm", data: { name: right.name } });
      },
    };
  },
};
