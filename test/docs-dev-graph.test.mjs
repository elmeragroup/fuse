import { expect, it } from "vitest";

import { asString } from "./json-object.mjs";
import { turboTasks } from "./workflow.mjs";

/**
 * Each docs task's direct dependencies in Turbo's resolved `dev` graph.
 * @returns {Map<string, string[]>}
 */
function docsDevGraph() {
  return new Map(
    turboTasks(["run", "dev", "--filter=docs"]).map((task) => [
      asString(task.taskId, "task id"),
      Array.isArray(task.dependencies) ? task.dependencies.map((entry) => asString(entry, "dependency")) : [],
    ])
  );
}

// Oracle: pr-shots (tooling/pr-shots/src/docs-server.ts) runs `turbo run dev:prepare
// --filter=docs` and then its own `next dev`, so `dev:prepare` has to carry every task Next needs
// first, and `dev` may depend on nothing else.
it("puts everything the docs dev server needs before Next starts in docs#dev:prepare", () => {
  const graph = docsDevGraph();
  expect(graph.get("docs#dev"), "docs#dev must depend only on docs#dev:prepare").toEqual([
    "docs#dev:prepare",
  ]);
  expect(graph.get("docs#dev:prepare")).toContain("docs#reconcile-markdown");
  expect(graph.get("docs#reconcile-markdown")).toContain("docs#generate");
  // Direct generation stops at this prerequisite before it runs the generator itself.
  expect(graph.get("docs#generate")).toContain("docs#generate:prepare");
  expect(graph.get("docs#generate:prepare")).toContain("@elmeragroup/fuse#build");
}, 30_000);
