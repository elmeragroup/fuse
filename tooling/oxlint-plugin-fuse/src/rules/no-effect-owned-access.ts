import type { ESTree, Rule } from "@oxlint/plugins";

import { propertyKeyName } from "../ast-names.ts";
import { makeOriginResolver, namesViewType } from "../effect-ui.ts";
import type { Origin } from "../effect-ui.ts";

/** The field Effect UI keeps each headless part's layer in, on a builder and on an element. */
const OWNED = "owned";

/** The origins of a builder or a node, whose `owned` is Effect UI's. */
const VIEW_VALUES: ReadonlySet<Origin> = new Set(["fresh", "part", "consumer", "node"]);

/**
 * A builder's or an element's `owned` field holds the layers the parts of headless components
 * added: their handlers, mounts and token lists. Effect UI merges them when it builds the element.
 * A Fuse module that reads them depends on how many parts the consumer stacked and in which order,
 * and acts on layers that are not its own. A part adds its own layer through `p.part`.
 *
 * Scope: a static member read of `owned`, such as `node.owned` or `node["owned"]`, and an `owned`
 * key in a destructuring pattern, off a value `makeOriginResolver` in `effect-ui.ts` places as a
 * builder or a built node, or a binding typed as a view value. An `owned` field of any other
 * value, such as a record's `row.owned`, passes.
 */
export const noEffectOwnedAccess: Rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Forbid reading the `owned` layers of an Effect UI builder or element.",
    },
    messages: {
      owned:
        "Leave `owned` to Effect UI: it holds every headless part's layer. Add behavior in a layer of your own through `p.part`, or decorate the element through `internal/styled.ts`.",
    },
    schema: [],
  },
  create(context) {
    const originOf = makeOriginResolver(context);
    /** Whether a value is a builder or a node: by its origin, or by its parameter's view-value type. */
    const isViewValue = (node: ESTree.Node): boolean => VIEW_VALUES.has(originOf(node));
    return {
      MemberExpression(node) {
        if (
          propertyKeyName({ key: node.property, computed: node.computed }) === OWNED &&
          isViewValue(node.object)
        )
          context.report({ node, messageId: "owned" });
      },
      ObjectPattern(node) {
        const source =
          node.parent.type === "VariableDeclarator" && node.parent.id === node ? node.parent.init : null;
        const annotation = node.typeAnnotation?.typeAnnotation;
        const viewValue =
          (source !== null && isViewValue(source)) ||
          (annotation !== undefined && namesViewType(context, annotation));
        if (!viewValue) return;
        for (const property of node.properties) {
          if (property.type === "Property" && propertyKeyName(property) === OWNED)
            context.report({ node: property, messageId: "owned" });
        }
      },
    };
  },
};
