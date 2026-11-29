import { describe, expect, it } from "vitest";

import type { CellKey, CellResult } from "../src/cell.ts";
import { renderReport, runRecord } from "../src/report.ts";
import type { RunProvenance } from "../src/report.ts";
import type { Arm, Task } from "../src/task.ts";

// Unit under test: how the record and the report count a pass's cells. Oracle: the plan the test
// writes, one task with two arms and two repeats, so four cells, against the cells recorded so far.

const TASK: Task = {
  id: "build-ui-toggle-group",
  skill: "fuse-build-ui",
  handsOverTo: [],
  fixture: "vite-tailwind-fuse",
  prompt: "Add a toggle group.",
  document: { identity: "branded", brand: "fkas", segment: "private", density: "comfortable" },
  stylesheet: "tailwind",
  sourceChecks: [],
  scriptChecks: [],
  expectations: [],
};

const PLAN: readonly CellKey[] = (["with-skill", "baseline"] as const).flatMap((arm) =>
  [1, 2].map((repeat) => ({ task: TASK, arm, repeat, attempt: 0 }))
);

const PROVENANCE: RunProvenance = {
  model: "sonnet",
  checkoutCommit: "0ff3ce522",
  uncommitted: [],
  installCommand: undefined,
  claudeVersion: "(not run)",
  inputs: [],
  startedAt: "2026-11-28T10:00:00.000Z",
  freeze: {
    serverCommit: "0ff3ce522",
    fuseVersions: {},
    pinnedFuse: "0.1.0-canary.40",
    environment: {
      claude: "(not run)",
      node: "v26.13.0",
      maxBudgetUsd: 0.5,
      timeoutMinutes: 20,
    },
    hashes: [],
  },
  plan: undefined,
  execution: { mode: "free", round: "base", maxBudgetUsd: 0.5, timeoutMinutes: 20, fuse: "0.1.0-canary.40" },
  reruns: 2,
};

function cell(arm: Arm, repeat: number): CellResult {
  return {
    task: TASK.id,
    arm,
    repeat,
    attempt: 0,
    outcome: { _tag: "counted" },
    setApartReasons: [],
    appDirectory: `/runs/${arm}-${String(repeat)}`,
    prompt: TASK.prompt,
    server: undefined,
    fuseVersion: undefined,
    agent: undefined,
    scoring: { _tag: "scored" },
    checks: [],
  };
}

function report(cells: readonly CellResult[]) {
  const record = runRecord(PROVENANCE, {}, cells, 0, PLAN.length);
  const lines = renderReport(record, PLAN).split("\n");
  return {
    counts: { planned: record.plannedCells, finished: record.finishedCells },
    progress: lines.filter((line) => line.includes("cells finished")),
    runs: lines.filter((line) => line.startsWith("| Runs ")),
  };
}

describe("the pass's progress", () => {
  it("says a stopped pass is not finished and counts each arm against its plan", () => {
    expect(report([cell("baseline", 1)])).toEqual({
      counts: { planned: 4, finished: 1 },
      progress: ["- 1 of 4 cells finished. The pass is not finished."],
      runs: ["| Runs | 0 counted (of 2) | 1 counted (of 2) |"],
    });
  });

  it("says the pass is complete once every planned cell has a record", () => {
    expect(report(PLAN.map((key) => cell(key.arm, key.repeat)))).toEqual({
      counts: { planned: 4, finished: 4 },
      progress: ["- 4 of 4 cells finished. The pass is complete."],
      runs: ["| Runs | 2 counted (of 2) | 2 counted (of 2) |"],
    });
  });

  it("waits for the rerun a contaminated cell is due", () => {
    const contaminated = { ...cell("with-skill", 1), outcome: { _tag: "set-apart" as const } };
    const others = PLAN.filter((key) => !(key.arm === "with-skill" && key.repeat === 1)).map((key) =>
      cell(key.arm, key.repeat)
    );
    expect(report([contaminated, ...others]).progress).toEqual([
      "- 3 of 4 cells finished, 1 waiting for a rerun or a rescore. The pass is not finished.",
    ]);
  });

  it("counts a contaminated cell and its rerun as one cell, read from the rerun", () => {
    const contaminated = { ...cell("with-skill", 1), outcome: { _tag: "set-apart" as const } };
    const rerun = { ...cell("with-skill", 1), attempt: 1 };
    const others = PLAN.filter((key) => !(key.arm === "with-skill" && key.repeat === 1)).map((key) =>
      cell(key.arm, key.repeat)
    );
    expect(report([contaminated, rerun, ...others])).toEqual({
      counts: { planned: 4, finished: 4 },
      progress: ["- 4 of 4 cells finished. The pass is complete."],
      runs: ["| Runs | 2 counted (of 2) | 2 counted (of 2) |"],
    });
  });
});

describe("an unscored cell", () => {
  // Two with-skill cells finished their agent; the scorer failed on the second, so it has no checks.
  const scored = {
    ...cell("with-skill", 1),
    checks: [{ id: "build", name: "Build passes", passed: true, detail: "exit 0" }],
  };
  const unscored = {
    ...cell("with-skill", 2),
    scoring: { _tag: "unscored" as const, reason: "the build could not start: pnpm is missing" },
  };
  const lines = renderReport(runRecord(PROVENANCE, {}, [scored, unscored], 0, PLAN.length), PLAN).split("\n");

  it("leaves the cell out of each check's denominator and counts it as unscored", () => {
    expect(lines.filter((line) => line.startsWith("| Build passes "))).toEqual([
      "| Build passes | 1/1 | 0/0 |",
    ]);
    expect(lines.filter((line) => line.startsWith("| Runs "))).toEqual([
      "| Runs | 1 counted, 1 unscored (of 2) | 0 counted (of 2) |",
    ]);
  });

  it("gives the reason it is unscored", () => {
    expect(lines).toContain("- with-skill #2 is unscored: the build could not start: pnpm is missing");
  });
});
