import { describe, expect, it } from "vitest";

import type { RunPlan } from "../src/plan.ts";
import type { Arm, SkillName, Task } from "../src/task.ts";
import { decideVerdict } from "../src/verdict.ts";
import type { PassCells, VerdictCell } from "../src/verdict.ts";

// Unit under test: the verdict the rule of #1189 gives each skill. Oracle: the rule's own words,
// applied by hand to pass counts the test writes. Out of 10 runs per arm: 3 or more more passes
// keeps, a tie or a loss cuts, a win with 4 or more extra turns on the control task trims, and
// every case the words leave open is undecided.

const PLAN: RunPlan = {
  tasks: ["trap-setup", "trap-ui-a", "trap-ui-b", "trap-theming", "control"],
  control: "control",
  models: ["sonnet", "haiku"],
  repeats: 5,
  armOrderSeed: "1189",
  reruns: 2,
};

const task = (id: string, skill: SkillName): Task => ({
  id,
  skill,
  handsOverTo: [],
  fixture: "vite-plain",
  prompt: "Do it.",
  document: { identity: "branded", brand: "fkas", segment: "private", density: "comfortable" },
  stylesheet: "standalone",
  sourceChecks: [],
  behaviorChecks: [],
  expectations: [],
});

const TASKS: readonly Task[] = [
  task("trap-setup", "fuse-setup"),
  task("trap-ui-a", "fuse-build-ui"),
  task("trap-ui-b", "fuse-build-ui"),
  task("trap-theming", "fuse-theming"),
  task("control", "fuse-build-ui"),
];

type Arms = Readonly<Record<Arm, number>>;

const EVEN: Arms = { "with-skill": 2, baseline: 2 };

/** Five runs per arm on one model, the first `passed` of them passing every check. */
function cells(
  taskId: string,
  passed: Arms,
  turns: Arms = { "with-skill": 10, baseline: 10 }
): VerdictCell[] {
  return (["with-skill", "baseline"] as const).flatMap((arm) =>
    [1, 2, 3, 4, 5].map((repeat) => ({
      task: taskId,
      arm,
      repeat,
      attempt: 0,
      outcome: { _tag: "counted" as const },
      checks: [{ passed: repeat <= passed[arm] }],
      agent: { run: { ending: { _tag: "result" as const, turns: turns[arm] } } },
    }))
  );
}

/** Both models' passes. Each task's counts apply to both models, or differ per model as a pair. */
function run(
  perTask: Readonly<Record<string, Arms | { readonly perModel: readonly [Arms, Arms] }>>,
  controlTurns?: Arms
): readonly PassCells[] {
  return PLAN.models.map((model, index) => ({
    model,
    cells: [
      ...Object.entries(perTask).flatMap(([id, counts]) =>
        cells(id, "perModel" in counts ? (counts.perModel[index] ?? EVEN) : counts)
      ),
      ...cells("control", { "with-skill": 5, baseline: 5 }, controlTurns),
    ],
  }));
}

const outcome = (passes: readonly PassCells[], skill: SkillName) =>
  decideVerdict(PLAN, TASKS, passes).skills.find((entry) => entry.skill === skill)?.outcome;

describe("decideVerdict", () => {
  it("cuts a skill that ties on its trap task", () => {
    expect(
      outcome(
        run({ "trap-setup": EVEN, "trap-ui-a": EVEN, "trap-ui-b": EVEN, "trap-theming": EVEN }),
        "fuse-setup"
      )
    ).toBe("cut");
  });

  it("cuts a skill that loses", () => {
    expect(
      outcome(
        run({
          "trap-setup": EVEN,
          "trap-ui-a": EVEN,
          "trap-ui-b": EVEN,
          "trap-theming": { "with-skill": 1, baseline: 3 },
        }),
        "fuse-theming"
      )
    ).toBe("cut");
  });

  // 3 against 2 on each model: 6 against 4 pooled, a win by 2 out of 10.
  const byTwo: Arms = { "with-skill": 3, baseline: 2 };
  // 4 against 2 on one model and 3 against 2 on the other: 7 against 4 pooled, a win by 3.
  const byThree = { perModel: [{ "with-skill": 4, baseline: 2 }, byTwo] } as const;

  it("keeps the control's skill when it wins by 3 and costs fewer than 4 extra turns", () => {
    expect(
      outcome(
        run(
          { "trap-setup": EVEN, "trap-ui-a": byThree, "trap-ui-b": byThree, "trap-theming": EVEN },
          { "with-skill": 13.5, baseline: 10 }
        ),
        "fuse-build-ui"
      )
    ).toBe("keep");
  });

  it("trims the control's skill when it wins by 3 and costs 4 extra turns", () => {
    expect(
      outcome(
        run(
          { "trap-setup": EVEN, "trap-ui-a": byThree, "trap-ui-b": byThree, "trap-theming": EVEN },
          { "with-skill": 14, baseline: 10 }
        ),
        "fuse-build-ui"
      )
    ).toBe("trim");
  });

  it("trims the control's skill when it wins by 2 and costs 4 extra turns", () => {
    expect(
      outcome(
        run(
          { "trap-setup": EVEN, "trap-ui-a": byTwo, "trap-ui-b": byTwo, "trap-theming": EVEN },
          { "with-skill": 14, baseline: 10 }
        ),
        "fuse-build-ui"
      )
    ).toBe("trim");
  });

  it("leaves a win by 2 with fewer than 4 extra turns undecided", () => {
    expect(
      outcome(
        run({ "trap-setup": EVEN, "trap-ui-a": byTwo, "trap-ui-b": byTwo, "trap-theming": EVEN }),
        "fuse-build-ui"
      )
    ).toBe("undecided");
  });

  it("leaves a skill whose trap tasks disagree undecided", () => {
    expect(
      outcome(
        run({ "trap-setup": EVEN, "trap-ui-a": byThree, "trap-ui-b": EVEN, "trap-theming": EVEN }),
        "fuse-build-ui"
      )
    ).toBe("undecided");
  });

  it("leaves a winning skill the control task does not measure undecided", () => {
    expect(
      outcome(
        run({ "trap-setup": byThree, "trap-ui-a": EVEN, "trap-ui-b": EVEN, "trap-theming": EVEN }),
        "fuse-setup"
      )
    ).toBe("undecided");
  });

  it("counts a run that did not finish as a failure", () => {
    const passes = run({
      "trap-setup": EVEN,
      "trap-ui-a": EVEN,
      "trap-ui-b": EVEN,
      "trap-theming": { "with-skill": 5, baseline: 2 },
    }).map((pass) => ({
      ...pass,
      cells: pass.cells.map((cell) =>
        cell.task === "trap-theming" && cell.arm === "with-skill"
          ? { ...cell, outcome: { _tag: "unfinished" as const } }
          : cell
      ),
    }));
    const theming = decideVerdict(PLAN, TASKS, passes).skills.find((entry) => entry.skill === "fuse-theming");
    expect(theming?.traps[0]?.arms["with-skill"].passed).toBe(0);
    expect(theming?.outcome).toBe("cut");
  });

  it("reads a contaminated cell's rerun in its place", () => {
    const passes = run({
      "trap-setup": EVEN,
      "trap-ui-a": EVEN,
      "trap-ui-b": EVEN,
      "trap-theming": EVEN,
    }).map((pass) => ({
      ...pass,
      cells: [
        ...pass.cells.map((cell) =>
          cell.task === "trap-theming" && cell.arm === "with-skill" && cell.repeat === 5
            ? { ...cell, outcome: { _tag: "set-apart" as const } }
            : cell
        ),
        {
          task: "trap-theming",
          arm: "with-skill" as const,
          repeat: 5,
          attempt: 1,
          outcome: { _tag: "counted" as const },
          checks: [{ passed: true }],
        },
      ],
    }));
    const theming = decideVerdict(PLAN, TASKS, passes).skills.find((entry) => entry.skill === "fuse-theming");
    expect(theming?.traps[0]?.arms["with-skill"]).toEqual({ passed: 6, planned: 10, recorded: 10 });
  });

  it("is incomplete while a planned run has no record", () => {
    const passes = run({
      "trap-setup": EVEN,
      "trap-ui-a": EVEN,
      "trap-ui-b": EVEN,
      "trap-theming": EVEN,
    }).map((pass) => ({
      ...pass,
      cells: pass.cells.filter((cell) => !(cell.task === "trap-setup" && cell.repeat === 5)),
    }));
    expect(outcome(passes, "fuse-setup")).toBe("incomplete");
  });

  it("gives no verdict when no agent ran, where both arms fail the untouched fixtures alike", () => {
    const passes = run({
      "trap-setup": EVEN,
      "trap-ui-a": EVEN,
      "trap-ui-b": EVEN,
      "trap-theming": EVEN,
    }).map((pass) => ({
      ...pass,
      cells: pass.cells.map(({ agent: _agent, ...cell }) => ({ ...cell, checks: [{ passed: false }] })),
    }));
    expect(decideVerdict(PLAN, TASKS, passes).skills.map((skill) => skill.outcome)).toEqual([
      "not run",
      "not run",
      "not run",
    ]);
  });
});
