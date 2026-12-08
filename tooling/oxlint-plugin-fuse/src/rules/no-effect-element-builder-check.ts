import type { Rule } from "@oxlint/plugins";

import { HTML_MODULE, VIEW_MODULE, importedFrom } from "../effect-ui.ts";

/** Effect UI's builder classes, by the module that exports them and the namespace the message names. */
const BUILDER_CLASSES = [
  { source: VIEW_MODULE, label: "View", names: new Set(["ElementBuilder", "ContainerBuilder"]) },
  { source: HTML_MODULE, label: "Html", names: new Set(["Element", "VoidElement"]) },
] as const;

/**
 * A kit part types the builder it takes as `View.PartTarget<Tag>`, so a callable root such as
 * `h.div` keeps its chain type. A Fuse module that narrows it back with `instanceof` repeats a check,
 * and usually a cast, that `internal/styled.ts` holds once: its helpers decorate any builder and
 * read its tag and key. The config turns this rule off in that module.
 *
 * Scope: an `instanceof` whose right operand resolves to `effect/ui/View`'s `ElementBuilder` or
 * `ContainerBuilder`, or `effect/ui/html/Html`'s `Element` or `VoidElement`, through a namespace or
 * a named import under any local name. A local class of the same name is not Effect UI's.
 */
export const noEffectElementBuilderCheck: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `instanceof` against an Effect UI builder class outside the builder bridge, `internal/styled.ts`.",
    },
    messages: {
      check:
        "Leave `instanceof {{name}}` to `internal/styled.ts`. Decorate the builder through `styled`, `attributed`, `removeAttrs` or `withForward`, and read it through `builderTag` or `builderKey`.",
    },
    schema: [],
  },
  create(context) {
    return {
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
