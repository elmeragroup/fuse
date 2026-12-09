import type { ESTree, Rule } from "@oxlint/plugins";

/** Whether an assertion's type is `const`, as in `x as const` or `<const>x`. */
const isConst = (type: ESTree.TSType): boolean =>
  type.type === "TSTypeReference" && type.typeName.type === "Identifier" && type.typeName.name === "const";

/**
 * Fuse's Effect UI renderer types its builders through the kit's own signatures, so a cast hides a
 * part that no longer fits the kit's. The one module that crosses between a part's
 * `View.PartTarget` and the `View.ElementBuilder` it is at run time, `internal/styled.ts`, holds the
 * renderer's casts, each with its `SAFETY` comment, and the config turns this rule off there.
 *
 * Scope: every `x as T` and `<T>x` but `as const` and `<const>`. `satisfies` and `!` are other rules'.
 */
export const noEffectTypeAssertion: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid type assertions in the Effect UI renderer outside its builder bridge, `internal/styled.ts`.",
    },
    messages: {
      assertion:
        "Type this without a cast: keep the kit's part signature, or decorate through `internal/styled.ts`, the one module whose casts cross between `View.PartTarget` and `View.ElementBuilder`.",
    },
    schema: [],
  },
  create(context) {
    return {
      TSAsExpression(node) {
        if (!isConst(node.typeAnnotation)) context.report({ node, messageId: "assertion" });
      },
      TSTypeAssertion(node) {
        if (!isConst(node.typeAnnotation)) context.report({ node, messageId: "assertion" });
      },
    };
  },
};
