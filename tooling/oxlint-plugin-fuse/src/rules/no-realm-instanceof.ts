import type { Rule } from "@oxlint/plugins";

import { nameChain } from "../ast-names.ts";
import { unwrap } from "../ast-walk.ts";

/**
 * A DOM constructor a node or an event comes from, read from the running window: bare, or from
 * `globalThis`, `window` or `self`. Each window has its own copy of each. The group is its name.
 */
const RUNNING_WINDOW_CONSTRUCTOR =
  /^(?:(?:globalThis|window|self)\.)?(Node|Element|Text|Comment|Document|DocumentFragment|ShadowRoot|Window|HTML\w*Element|SVG\w*Element|MathMLElement|\w*Event)$/u;

/**
 * `node instanceof HTMLElement` compares against the running window's constructor, so it is false
 * for a node from a same-origin frame, and a mount that checks its host that way does nothing there.
 * Fuse code checks nodes and events through core's `dom/dom-node.ts`, which reads the node type or
 * the node's own window. A constructor read from a window, `view.HTMLElement`, is that check's own
 * form and is not reported.
 *
 * Scope: the right operand names a DOM node, element or event constructor, bare or read from
 * `globalThis`, `window` or `self`, which are the running window too. `View.ElementBuilder`, other
 * member expressions and classes of Fuse's own are not reported.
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
        const name = RUNNING_WINDOW_CONSTRUCTOR.exec(nameChain(unwrap(node.right))?.join(".") ?? "")?.[1];
        if (name !== undefined) context.report({ node, messageId: "realm", data: { name } });
      },
    };
  },
};
