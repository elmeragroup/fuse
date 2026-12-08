import type { Context, ESTree, Rule } from "@oxlint/plugins";

import { namesViewType } from "../effect-ui.ts";
import { variableOf } from "../resolve.ts";

/** The weak collections, whose key type says what they tag. */
const WEAK = new Set(["WeakSet", "WeakMap"]);

/** The global types that take any object as a key, a builder or a node included. */
const ANY_OBJECT: ReadonlySet<string> = new Set(["Object", "WeakKey"]);

/** The type a local alias stands for or a type parameter is constrained to, else `null`. */
const namedType = (declaration: ESTree.Node): ESTree.TSType | null => {
  if (declaration.type === "TSTypeAliasDeclaration") return declaration.typeAnnotation;
  if (declaration.type === "TSTypeParameter") return declaration.constraint;
  return null;
};

/**
 * Whether a key type can hold a view value: `object`, the global `Object` or `WeakKey`, a type
 * `namesViewType` places as a view value, a local alias or a type parameter whose type or
 * constraint is one of these, or a union or an intersection with one.
 *
 * @param context - The rule context.
 * @param type - The key type.
 * @param seen - The aliases and type parameters on the walk, so a cycle ends.
 */
const holdsViewValue = (
  context: Context,
  type: ESTree.TSType,
  seen: ReadonlySet<ESTree.Node> = new Set()
): boolean => {
  if (type.type === "TSObjectKeyword") return true;
  if (type.type === "TSUnionType" || type.type === "TSIntersectionType")
    return type.types.some((member) => holdsViewValue(context, member, seen));
  if (type.type === "TSTypeReference" && type.typeName.type === "Identifier") {
    const variable = variableOf(context, type.typeName);
    if (ANY_OBJECT.has(type.typeName.name) && variable === undefined) return true;
    const [definition, ...others] = variable?.defs ?? [];
    const declaration = others.length === 0 ? definition?.node : undefined;
    const target = declaration === undefined ? null : namedType(declaration);
    if (
      declaration !== undefined &&
      target !== null &&
      !seen.has(declaration) &&
      holdsViewValue(context, target, new Set(seen).add(declaration))
    )
      return true;
  }
  return namesViewType(context, type);
};

/**
 * A `WeakSet` or `WeakMap` keyed by builders, elements or nodes passes a fact from one
 * Fuse call to another past the view, such as "this child is an attachment root" or "this hook
 * draws a caret". The fact rides on a value the consumer can copy, rebuild or wrap, so it is lost or
 * lands on the wrong node. Pass it through a part's options or a `p.part` layer instead. A weak
 * collection keyed by a DOM node, an event or a model of Fuse's own is fine.
 *
 * Scope: `new WeakSet<K>()` and `new WeakMap<K, V>()` whose `K` is `object`, `Object`, `WeakKey`, or a
 * builder, element, node or view helper type of `effect/ui/View`, `effect/ui/html/Html`,
 * `effect/ui/kit` or Fuse's `internal/styled.ts`, through a namespace or a named import under any
 * local name, a local alias or a type parameter's constraint. Another type of those modules, such
 * as the kit's `ButtonProps`, and a type of another module, such as a DOM event, pass whatever
 * their names. Also a weak collection with no type argument, whose key type only a run could know.
 */
export const noEffectVnodeWeakChannel: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid weak collections keyed by Effect UI view values, which pass facts between calls past the view.",
    },
    messages: {
      viewKey:
        "Pass this fact through a part's options or a `p.part` layer. A `{{collection}}` keyed by a builder, an element or a forward hook loses it when the consumer copies or wraps the value.",
      untyped:
        "Name the `{{collection}}`'s key type, such as `Element` or a model of Fuse's own, so it cannot key on a builder, an element or a forward hook.",
    },
    schema: [],
  },
  create(context) {
    return {
      NewExpression(node) {
        if (node.callee.type !== "Identifier" || !WEAK.has(node.callee.name)) return;
        const collection = node.callee.name;
        const key = node.typeArguments?.params[0];
        if (key === undefined) context.report({ node, messageId: "untyped", data: { collection } });
        else if (holdsViewValue(context, key))
          context.report({ node, messageId: "viewKey", data: { collection } });
      },
    };
  },
};
