import type { Rule } from "@oxlint/plugins";

import { HTML_MODULE, VIEW_MODULE, importedFrom } from "../effect-ui.ts";

/** Effect UI's builder classes, by the module that exports them and the namespace the message names. */
const BUILDER_CLASSES = [
  { source: VIEW_MODULE, label: "View", names: new Set(["ElementBuilder", "ContainerBuilder"]) },
  { source: HTML_MODULE, label: "Html", names: new Set(["Element", "VoidElement"]) },
] as const;

/** Effect UI's View functions that narrow a builder as `instanceof` does. */
const GUARDS: ReadonlySet<string> = new Set(["isElementBuilder"]);

/**
 * A kit part types the builder it takes as `View.PartTarget<Tag>`, so a callable root such as
 * `h.div` keeps its chain type. A Fuse module that narrows it back with `instanceof` repeats a check,
 * and usually a cast, that `internal/styled.ts` holds once: its helpers decorate any builder and
 * read its tag and key. The config turns this rule off in that module.
 *
 * Scope: an `instanceof` whose right operand resolves to `effect/ui/View`'s `ElementBuilder` or
 * `ContainerBuilder`, or `effect/ui/html/Html`'s `Element` or `VoidElement`, and a call to
 * `effect/ui/View`'s `isElementBuilder`, its public form of the same check, or the function passed
 * as a callback, such as `items.filter(View.isElementBuilder)`, through a namespace or a named
 * import under any local name. A local class or function of the same name is not Effect UI's.
 */
export const noEffectElementBuilderCheck: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `instanceof` against an Effect UI builder class, and `View.isElementBuilder`, outside the builder bridge, `internal/styled.ts`.",
    },
    messages: {
      check:
        "Leave `instanceof {{name}}` to `internal/styled.ts`. Decorate the builder through `styled`, `attributed` or `withForward`, and read it through `builderTag` or `builderKey`.",
      guard:
        "Leave `{{name}}` to `internal/styled.ts`. Decorate the builder through `styled`, `attributed` or `withForward`, and read it through `builderTag` or `builderKey`.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const name = importedFrom(context, node.callee, VIEW_MODULE, GUARDS);
        if (name !== undefined) context.report({ node, messageId: "guard", data: { name: `View.${name}` } });
        // One passed as a callback, such as `items.filter(View.isElementBuilder)`, checks each item.
        for (const argument of node.arguments) {
          const passed = importedFrom(context, argument, VIEW_MODULE, GUARDS);
          if (passed !== undefined)
            context.report({ node: argument, messageId: "guard", data: { name: `View.${passed}` } });
        }
      },
      BinaryExpression(node) {
        if (node.operator !== "instanceof") return;
        for (const { source, label, names } of BUILDER_CLASSES) {
          const name = importedFrom(context, node.right, source, names);
          if (name === undefined) continue;
          context.report({
            node,
            messageId: "check",
            data: { name: `${label}.${name}` },
          });
          return;
        }
      },
    };
  },
};
