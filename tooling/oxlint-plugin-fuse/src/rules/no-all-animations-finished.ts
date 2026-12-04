import type { ESTree, Rule } from "@oxlint/plugins";

/**
 * Whether `callee` is `Promise.all`.
 *
 * @param callee - A call's callee.
 * @returns Whether it reads the `all` property of the global `Promise`.
 */
function isPromiseAll(callee: ESTree.Node): boolean {
  return (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.object.type === "Identifier" &&
    callee.object.name === "Promise" &&
    callee.property.type === "Identifier" &&
    callee.property.name === "all"
  );
}

/**
 * The `Promise.all` call that has `node` inside one of its arguments.
 *
 * @param node - A `.finished` read.
 * @returns The nearest such call, or `undefined` when the read sits in none.
 */
function enclosingPromiseAll(node: ESTree.Node): ESTree.CallExpression | undefined {
  let child: ESTree.Node = node;
  for (let parent = node.parent; parent !== null; child = parent, parent = parent.parent) {
    if (
      parent.type === "CallExpression" &&
      isPromiseAll(parent.callee) &&
      parent.arguments.some((argument) => argument === child)
    )
      return parent;
  }
  return undefined;
}

/**
 * Forbids `Promise.all` over `.finished` promises, such as
 * `Promise.all(element.getAnimations().map((animation) => animation.finished))`. An animation the
 * page cancels, because a panel switched or an element left, rejects `finished` with an
 * `AbortError`, so `Promise.all` fails the wait only when the cancel happens to land inside it. On
 * a loaded machine that makes the test fail some runs and pass others. `Promise.allSettled` waits
 * for every animation to finish or be cancelled, which is what such a wait means.
 */
export const noAllAnimationsFinished: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `Promise.all` over animations' `finished`, which rejects when one is cancelled; wait with `Promise.allSettled`.",
    },
    messages: {
      allFinished:
        "A cancelled animation rejects `finished` with an AbortError, so this wait fails only when a cancel lands inside it. Wait with `Promise.allSettled(...)`, which settles on a finish or a cancel.",
    },
    schema: [],
  },
  create(context) {
    const reported = new Set<ESTree.Node>();
    return {
      MemberExpression(node) {
        if (node.computed || node.property.type !== "Identifier" || node.property.name !== "finished") return;
        const call = enclosingPromiseAll(node);
        if (call === undefined || reported.has(call)) return;
        reported.add(call);
        context.report({ node: call, messageId: "allFinished" });
      },
    };
  },
};
