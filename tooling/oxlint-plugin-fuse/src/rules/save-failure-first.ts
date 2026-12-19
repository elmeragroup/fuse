import type { ESTree, Rule } from "@oxlint/plugins";

import { isFunction, unwrap } from "../ast-walk.ts";

/**
 * When a browser test fails, `packages/fuse/test/failure-capture.ts` saves the page's DOM and a
 * Playwright trace from `saveFailure(task)`, which the shared setup file runs in the last
 * `afterEach`. Hooks run in the reverse order they were added, so a file's or a helper's own
 * `afterEach` runs before it, and whatever that hook resets, removes or unmounts is gone from the
 * capture. A reset can sit behind any helper, so the rule does not try to tell a teardown from a
 * harmless call: every `afterEach` callback starts with an awaited `saveFailure(...)`, or is the
 * expression `saveFailure(...)`. `saveFailure` returns at once after a passing test.
 *
 * A callback whose every statement calls a `vi.*` method, such as `vi.restoreAllMocks()`, needs no
 * capture, because a mock or a fake timer is not on the page. A callback passed by reference, such
 * as `afterEach(clear)`, is one the rule cannot read, so it fails; write it inline. The config
 * scopes the rule to the browser tests and the shared test helpers of fuse and fuse-effect.
 *
 * It reads `afterEach` by name and misses an alias. A teardown in a test body's `finally` runs
 * before every `afterEach`, so its capture shows the page after it; the rule does not read those.
 */
export const saveFailureFirst: Rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Require every `afterEach` callback to start with `await saveFailure(task)`.",
    },
    messages: {
      saveFailureFirst:
        "Start this `afterEach` with `await saveFailure(task)` from `packages/fuse/test/failure-capture.ts`, so a failed test's capture saves the page the test left.",
      unreadableCallback:
        "Write this `afterEach` callback inline and start it with `await saveFailure(task)`, so the rule can read that it saves the failure first.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = unwrap(node.callee);
        if (callee.type !== "Identifier" || callee.name !== "afterEach") return;
        const [callback] = node.arguments;
        if (callback === undefined) return;
        if (!isFunction(callback) || callback.body === null) {
          context.report({ node: callback, messageId: "unreadableCallback" });
          return;
        }
        const { body } = callback;
        if (savesFirst(body) || callsOnlyVi(body)) return;
        context.report({ node: callback, messageId: "saveFailureFirst" });
      },
    };
  },
};

/** A function body: a block, or an arrow's expression. */
type Body = NonNullable<(ESTree.Function | ESTree.ArrowFunctionExpression)["body"]>;

/** Whether a body's first statement awaits a `saveFailure` call, or the body is that call. */
function savesFirst(body: Body): boolean {
  if (body.type !== "BlockStatement") return callsSaveFailure(unwrap(body));
  const [first] = body.body;
  // `unwrap` reads through `await`, so the statement's own expression says whether it awaits.
  return (
    first?.type === "ExpressionStatement" &&
    first.expression.type === "AwaitExpression" &&
    callsSaveFailure(unwrap(first.expression.argument))
  );
}

/** Whether a node calls `saveFailure`. */
function callsSaveFailure(node: ESTree.Node): boolean {
  if (node.type !== "CallExpression") return false;
  const callee = unwrap(node.callee);
  return callee.type === "Identifier" && callee.name === "saveFailure";
}

/** Whether a body holds at least one statement and each one calls a method of `vi`. */
function callsOnlyVi(body: Body): boolean {
  if (body.type !== "BlockStatement") return callsVi(unwrap(body));
  return (
    body.body.length > 0 &&
    body.body.every(
      (statement) => statement.type === "ExpressionStatement" && callsVi(unwrap(statement.expression))
    )
  );
}

/** Whether a node calls a method of `vi`, such as `vi.useRealTimers()`. */
function callsVi(node: ESTree.Node): boolean {
  if (node.type !== "CallExpression") return false;
  const callee = unwrap(node.callee);
  return (
    callee.type === "MemberExpression" && callee.object.type === "Identifier" && callee.object.name === "vi"
  );
}
