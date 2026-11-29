import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import { extendPlan } from "../src/run-plan.ts";

// Unit under test: `--extend` on a plan folder whose extension stopped part way. Oracle: the
// round-three review's case, one of ten extension cells recorded for each model, in which
// `--extend` exited 0 and said the task had already run. The plan asks for five extension repeats
// per arm, so each model misses nine cells: 18 in all.

let ROOT = "";
beforeAll(() => {
  ROOT = realpathSync(mkdtempSync(path.join(tmpdir(), "skill-evals-extend-")));
  return () => rmSync(ROOT, { recursive: true, force: true });
});

const MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"] as const;
const TRAP = "trap-theming-scope-overlay";
const PLAN = {
  tasks: [TRAP],
  controls: {
    "fuse-setup": "control-setup",
    "fuse-build-ui": "control-ui",
    "fuse-theming": "control-theming",
  },
  models: MODELS,
  repeats: 5,
  extensionRepeats: 5,
  armOrderSeed: "1189",
  reruns: 0,
};
const FREEZE = {
  serverCommit: "abc1234",
  fuseVersions: {},
  pinnedFuse: "0.1.0-canary.1",
  environment: { claude: "2.1.0", node: "v26.13.0", maxBudgetUsd: 1, timeoutMinutes: 20 },
  hashes: [],
};
const task = (id: string, skill: string) => ({
  id,
  skill,
  handsOverTo: [],
  fixture: "vite-plain",
  prompt: "Do it.",
  document: { identity: "branded", brand: "fkas", segment: "private", density: "comfortable" },
  stylesheet: "standalone",
  sourceChecks: [],
  scriptChecks: [],
  expectations: [],
});

function writePass(folder: string, model: string, round: "base" | "extension", cells: readonly object[]) {
  mkdirSync(path.join(folder, "inputs"), { recursive: true });
  writeFileSync(
    path.join(folder, "inputs/tasks.json"),
    JSON.stringify({
      tasks: [
        task(TRAP, "fuse-theming"),
        task("control-setup", "fuse-setup"),
        task("control-ui", "fuse-build-ui"),
        task("control-theming", "fuse-theming"),
      ],
    })
  );
  writeFileSync(
    path.join(folder, "results.json"),
    JSON.stringify({
      model,
      freeze: FREEZE,
      plan: PLAN,
      execution: { fuse: "0.1.0-canary.1", mode: "free", round, maxBudgetUsd: 1, timeoutMinutes: 20 },
      cells,
    })
  );
}

describe("extendPlan", () => {
  it("refuses an extension that stopped part way, and lists each cell it left unrun", async () => {
    const planDirectory = path.join(ROOT, "plan");
    for (const model of MODELS) {
      writePass(path.join(planDirectory, model), model, "base", []);
      writePass(path.join(planDirectory, `${model}-extension-1`), model, "extension", [
        {
          task: TRAP,
          arm: "with-skill",
          repeat: 6,
          attempt: 0,
          outcome: { _tag: "counted" },
          scoring: { _tag: "scored" },
          checks: [],
        },
      ]);
    }
    const result = await Effect.runPromise(
      extendPlan(planDirectory, [TRAP], 1, path.join(ROOT, "checkout")).pipe(
        Effect.result,
        Effect.provide(NodeServices.layer)
      )
    );
    const message = result._tag === "Failure" ? result.failure.message : "";
    const listed = message.split("\n").filter((line) => line.startsWith("- "));
    expect(listed).toHaveLength(18);
    expect(listed).toContain(`- claude-haiku-5-5 ${TRAP} baseline #6`);
    expect(listed).not.toContain(`- claude-haiku-5-5 ${TRAP} with-skill #6`);
    expect(listed).toContain(`- claude-sonnet-5-5 ${TRAP} with-skill #10`);
  });
});
