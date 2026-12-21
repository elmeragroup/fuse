import { describe, expect, it } from "vitest";

import type { RunPlan } from "../src/plan.ts";
import type { Arm, SkillName, Task } from "../src/task.ts";
import { decideVerdict, isSettled, NO_READING, poolingProblems } from "../src/verdict.ts";
import type { Execution, PassCells, Reading, SkillOutcome, VerdictCell } from "../src/verdict.ts";

// Unit under test: the verdict the rule of #1189, with the four cases its comments filled, gives
// each skill. Oracle: the rule's own words, applied by hand to pass counts the test writes. Per
// skill and pooled over both models: 3 or more more passes out of 10 runs per arm keeps, a tie or a
// loss cuts, a win by 1 or 2 out of 10 extends once and then keeps at 5 or more out of 20, two
// trap tasks pool, a win by 3 out of 10 on one trap with a tie or a loss on the other trims to the
// winner, 4 or more extra turns on the skill's own control trims a win, and a control arm with no
// counted run leaves the turn cost unknown.

const PLAN: RunPlan = {
  tasks: ["trap-setup", "trap-ui-a", "trap-ui-b", "trap-theming"],
  controls: {
    "fuse-setup": "control-setup",
    "fuse-build-ui": "control-ui",
    "fuse-theming": "control-theming",
  },
  models: ["sonnet", "haiku"],
  repeats: 5,
  extensionRepeats: 5,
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
  scriptChecks: [],
  expectations: [],
});

const TASKS: readonly Task[] = [
  task("trap-setup", "fuse-setup"),
  task("trap-ui-a", "fuse-build-ui"),
  task("trap-ui-b", "fuse-build-ui"),
  task("trap-theming", "fuse-theming"),
  task("control-setup", "fuse-setup"),
  task("control-ui", "fuse-build-ui"),
  task("control-theming", "fuse-theming"),
];

type Arms = Readonly<Record<Arm, number>>;

const PAID: Execution = {
  mode: "paid",
  round: "base",
  maxBudgetUsd: 0.5,
  timeoutMinutes: 20,
  fuse: "0.1.0-canary.40",
};

/** A counted run of one cell, with the given checks and turns. */
function cell(taskId: string, arm: Arm, repeat: number, checks: readonly boolean[], turns = 10): VerdictCell {
  return {
    task: taskId,
    arm,
    repeat,
    attempt: 0,
    outcome: { _tag: "counted" },
    scoring: { _tag: "scored" },
    checks: checks.map((passed) => ({ passed })),
    agent: { run: { ending: { _tag: "result", turns } } },
  };
}

/** Runs `first` to `first + 4` of each arm on one model, the first `passed[arm]` of them passing. */
function block(taskId: string, passed: Arms, first = 1, turns?: Readonly<Record<Arm, readonly number[]>>) {
  return (["with-skill", "baseline"] as const).flatMap((arm) =>
    [0, 1, 2, 3, 4].map((offset) =>
      cell(taskId, arm, first + offset, [offset < passed[arm]], turns?.[arm][offset] ?? 10)
    )
  );
}

const EVEN: Arms = { "with-skill": 2, baseline: 2 };

/** Each trap's passes per arm: the same on both models, or one count per model. */
type Counts = Arms | readonly [Arms, Arms];

const onModel = (counts: Counts | undefined, index: number): Arms =>
  counts === undefined ? EVEN : "with-skill" in counts ? counts : (counts[index] ?? EVEN);

/** Both models' first rounds: each trap's per-model counts, and every control at 10 turns an arm. */
function run(
  perTask: Readonly<Record<string, Counts>>,
  controlTurns: Readonly<Record<string, Readonly<Record<Arm, readonly number[]>>>> = {}
): PassCells[] {
  return PLAN.models.map((model, index) => ({
    model,
    execution: PAID,
    cells: [
      ...PLAN.tasks.flatMap((id) => block(id, onModel(perTask[id], index))),
      ...Object.values(PLAN.controls).flatMap((id) => {
        const turns = controlTurns[id];
        const half = (arm: Arm) => turns?.[arm].slice(index * 5, index * 5 + 5) ?? [10, 10, 10, 10, 10];
        return block(
          id,
          EVEN,
          1,
          turns === undefined ? undefined : { "with-skill": half("with-skill"), baseline: half("baseline") }
        );
      }),
    ],
  }));
}

/** A blind reading that passes every rule of every trap cell, so a cell passes on its script checks alone. */
const READ_ALL_PASSING = () => "pass" as const;

function outcomeOf(passes: readonly PassCells[], skill: SkillName): SkillOutcome {
  const found = decideVerdict(PLAN, TASKS, passes, READ_ALL_PASSING).skills.find(
    (entry) => entry.skill === skill
  );
  if (found === undefined) throw new Error(`no verdict for ${skill}`);
  return found.outcome;
}

const verdictOf = (passes: readonly PassCells[], skill: SkillName) => {
  const outcome = outcomeOf(passes, skill);
  return outcome._tag === "decided" ? outcome.verdict : outcome.status;
};

describe("the rule of #1189", () => {
  it("cuts a tie and a loss", () => {
    expect(verdictOf(run({ "trap-setup": { "with-skill": 3, baseline: 3 } }), "fuse-setup")).toBe("cut");
    expect(verdictOf(run({ "trap-setup": { "with-skill": 1, baseline: 3 } }), "fuse-setup")).toBe("cut");
  });

  it("keeps a win by 3 out of 10 that costs fewer than 4 extra turns on the skill's own control", () => {
    // +2 on one model and +1 on the other: +3 out of 10. Its control, control-setup, is even.
    const passes = run({
      "trap-setup": [
        { "with-skill": 4, baseline: 2 },
        { "with-skill": 3, baseline: 2 },
      ],
    });
    expect(verdictOf(passes, "fuse-setup")).toBe("keep");
  });

  it("trims a win whose control costs exactly 4 extra turns, which floating point reads as 3.9999", () => {
    // Ten turn counts per arm summing to 164 and 124: means 16.4 and 12.4, 4 apart.
    const skill = [17, 17, 17, 17, 16, 16, 16, 16, 16, 16];
    const base = [13, 13, 13, 13, 12, 12, 12, 12, 12, 12];
    expect(skill.reduce((sum, value) => sum + value, 0)).toBe(164);
    expect(base.reduce((sum, value) => sum + value, 0)).toBe(124);
    const passes = run(
      { "trap-setup": { "with-skill": 5, baseline: 3 } },
      { "control-setup": { "with-skill": skill, baseline: base } }
    );
    expect(verdictOf(passes, "fuse-setup")).toBe("trim");
  });

  it("measures each skill's turn cost on its own control only", () => {
    // control-ui costs 5 extra turns; fuse-setup's own control costs none, so it keeps.
    const passes = run(
      { "trap-setup": { "with-skill": 5, baseline: 3 } },
      {
        "control-ui": {
          "with-skill": Array.from({ length: 10 }, () => 15),
          baseline: Array.from({ length: 10 }, () => 10),
        },
      }
    );
    expect(verdictOf(passes, "fuse-setup")).toBe("keep");
  });

  it("keeps a win whose control arm has no counted run, and says the turn cost is unknown", () => {
    const passes = run({ "trap-setup": { "with-skill": 5, baseline: 3 } }).map((pass) => ({
      ...pass,
      cells: pass.cells.map((entry) =>
        entry.task === "control-setup" && entry.arm === "with-skill"
          ? {
              ...entry,
              outcome: { _tag: "unfinished" as const },
              agent: { run: { ending: { _tag: "no-result" as const } } },
            }
          : entry
      ),
    }));
    const outcome = outcomeOf(passes, "fuse-setup");
    expect(outcome).toMatchObject({ _tag: "decided", verdict: "keep" });
    expect(outcome.reason).toContain("turn cost is unknown");
  });

  it("asks for the extension on a win by 1 or 2 out of 10, and gives no verdict until it ran", () => {
    // +1 per model: 2 out of 10.
    const passes = run({ "trap-theming": { "with-skill": 3, baseline: 2 } });
    expect(outcomeOf(passes, "fuse-theming")).toMatchObject({ _tag: "open", status: "needs the extension" });
    expect(isSettled(decideVerdict(PLAN, TASKS, passes, READ_ALL_PASSING))).toBe(false);
  });

  it.each([
    // After the first round's +2, an extension of +3 makes 5 out of 20, which keeps; +2 makes 4, which cuts.
    [{ "with-skill": 5, baseline: 2 }, "keep"],
    [{ "with-skill": 4, baseline: 2 }, "cut"],
  ] as const)("decides the extension on all 20 runs per arm: %j on one model", (extension, verdict) => {
    const passes = [
      ...run({ "trap-theming": { "with-skill": 3, baseline: 2 } }),
      ...PLAN.models.map((model, index) => ({
        model,
        execution: { ...PAID, round: "extension" as const },
        cells: block("trap-theming", index === 0 ? extension : { "with-skill": 2, baseline: 2 }, 6),
      })),
    ];
    expect(verdictOf(passes, "fuse-theming")).toBe(verdict);
  });

  it("pools the two build-ui traps: +6 out of 20 keeps, +5 extends", () => {
    expect(
      verdictOf(
        run({ "trap-ui-a": { "with-skill": 4, baseline: 2 }, "trap-ui-b": { "with-skill": 3, baseline: 2 } }),
        "fuse-build-ui"
      )
    ).toBe("keep");
    // +4 on a and +1 on b: b does not tie, so the traps pool, +5 out of 20.
    const passes = run({
      "trap-ui-a": { "with-skill": 4, baseline: 2 },
      "trap-ui-b": [
        { "with-skill": 3, baseline: 2 },
        { "with-skill": 2, baseline: 2 },
      ],
    });
    expect(verdictOf(passes, "fuse-build-ui")).toBe("needs the extension");
  });

  it("trims build-ui to the trap it wins by 3 out of 10 when it ties the other", () => {
    const outcome = outcomeOf(
      run({ "trap-ui-a": { "with-skill": 4, baseline: 2 }, "trap-ui-b": { "with-skill": 2, baseline: 2 } }),
      "fuse-build-ui"
    );
    expect(outcome).toMatchObject({ _tag: "decided", verdict: "trim" });
    expect(outcome.reason).toContain("trim it to the rules trap-ui-a tests");
  });

  it("fails a run when any one of its checks fails", () => {
    // Every skill run passes its first check and fails its second, so the skill arm passes none.
    const passes = run({ "trap-setup": { "with-skill": 5, baseline: 0 } }).map((pass) => ({
      ...pass,
      cells: pass.cells.map((entry) =>
        entry.task === "trap-setup" && entry.arm === "with-skill"
          ? cell("trap-setup", "with-skill", entry.repeat, [true, false])
          : entry
      ),
    }));
    expect(verdictOf(passes, "fuse-setup")).toBe("cut");
  });

  it("gives no verdict while a contaminated cell's rerun is due, and counts it as a failure once the reruns are used up", () => {
    const contaminate = (attempts: readonly number[]) =>
      run({ "trap-setup": { "with-skill": 5, baseline: 0 } }).map((pass) => ({
        ...pass,
        cells: [
          ...pass.cells,
          ...attempts.map((attempt) => ({
            ...cell("trap-setup", "with-skill", 1, [true]),
            attempt,
            outcome: { _tag: "set-apart" as const },
          })),
        ],
      }));
    expect(verdictOf(contaminate([1]), "fuse-setup")).toBe("incomplete");
    // Attempt 2 is the last rerun the plan allows; its runs then pass 4 per model, +8 out of 10.
    expect(verdictOf(contaminate([1, 2]), "fuse-setup")).toBe("keep");
  });

  it("gives no verdict while a cell is unscored, or while a planned model has no pass", () => {
    const unscored = run({}).map((pass) => ({
      ...pass,
      cells: pass.cells.map((entry) =>
        entry.task === "trap-setup" && entry.repeat === 1
          ? { ...entry, scoring: { _tag: "unscored" as const } }
          : entry
      ),
    }));
    expect(verdictOf(unscored, "fuse-setup")).toBe("incomplete");
    expect(verdictOf(run({}).slice(0, 1), "fuse-setup")).toBe("incomplete");
  });

  it("counts an unfinished run as a failure when its checks could not run, and decides", () => {
    // One lost with-skill repeat per model leaves 4 passes of 5 over a baseline of none, a keep.
    const passes = run({ "trap-setup": { "with-skill": 5, baseline: 0 } }).map((pass) => ({
      ...pass,
      cells: pass.cells.map((entry) =>
        entry.task === "trap-setup" && entry.arm === "with-skill" && entry.repeat === 1
          ? {
              ...entry,
              outcome: { _tag: "unfinished" as const },
              scoring: { _tag: "unscored" as const },
              checks: [],
            }
          : entry
      ),
    }));
    expect(verdictOf(passes, "fuse-setup")).toBe("keep");
  });

  it("gives no verdict while a control cell's rerun is due", () => {
    // A win by 3 out of 10, and one control-setup cell contaminated with its reruns still due.
    const passes = run({
      "trap-setup": [
        { "with-skill": 4, baseline: 2 },
        { "with-skill": 3, baseline: 2 },
      ],
    }).map((pass, index) =>
      index === 0
        ? {
            ...pass,
            cells: pass.cells.map((entry) =>
              entry.task === "control-setup" && entry.arm === "with-skill" && entry.repeat === 1
                ? { ...entry, outcome: { _tag: "set-apart" as const } }
                : entry
            ),
          }
        : pass
    );
    expect(verdictOf(passes, "fuse-setup")).toBe("incomplete");
  });

  it("says not run when no agent started in a paid pass", () => {
    const failed = run({}).map((pass) => ({
      ...pass,
      cells: pass.cells.map((entry) => {
        const { agent: _agent, ...rest } = entry;
        return {
          ...rest,
          outcome: { _tag: "not-started" as const },
          scoring: { _tag: "unscored" as const },
          checks: [],
        };
      }),
    }));
    expect(verdictOf(failed, "fuse-setup")).toBe("not run");
  });

  it("says not run, and settles nothing, when no agent ran", () => {
    const free = run({}).map((pass) => ({
      ...pass,
      execution: { ...pass.execution, mode: "free" as const },
    }));
    expect(verdictOf(free, "fuse-setup")).toBe("not run");
    expect(isSettled(decideVerdict(PLAN, TASKS, free, READ_ALL_PASSING))).toBe(false);
  });
});

// The cases the second review's probe gave the rule, which the runner got wrong before this round:
// the trim rule after an extension, a CLI that exited before its session, a contaminated cell whose
// reruns ran out while its checks could not run, and an extension that covered another skill's traps.
describe("the second review's cases", () => {
  const extension = (perTask: Readonly<Record<string, Counts>>) =>
    PLAN.models.map((model, index) => ({
      model,
      execution: { ...PAID, round: "extension" as const },
      cells: Object.entries(perTask).flatMap(([id, counts]) => block(id, onModel(counts, index), 6)),
    }));

  it("trims build-ui after the extension when it wins one trap by 3 out of 10 runs and ties the other", () => {
    // Base: +1 and +1, so +2 out of 20 extends. After it, trap-ui-a is +10 out of 20 and trap-ui-b
    // even, so the pooled +10 out of 40 would keep, and the trim rule, scaled to 20 runs, trims.
    const base = run({
      "trap-ui-a": [
        { "with-skill": 3, baseline: 2 },
        { "with-skill": 2, baseline: 2 },
      ],
      "trap-ui-b": [
        { "with-skill": 3, baseline: 2 },
        { "with-skill": 2, baseline: 2 },
      ],
    });
    const passes = [
      ...base,
      ...extension({
        "trap-ui-a": [
          { "with-skill": 5, baseline: 0 },
          { "with-skill": 4, baseline: 0 },
        ],
        "trap-ui-b": [
          { "with-skill": 2, baseline: 3 },
          { "with-skill": 2, baseline: 2 },
        ],
      }),
    ];
    const outcome = outcomeOf(passes, "fuse-build-ui");
    expect(outcome).toMatchObject({ _tag: "decided", verdict: "trim" });
    expect(outcome.reason).toContain("trap-ui-a");
  });

  it("says not run when every agent exited before its session started, though each left a record", () => {
    const launched = run({}).map((pass) => ({
      ...pass,
      cells: pass.cells.map((entry) => ({
        ...entry,
        outcome: { _tag: "not-started" as const },
        scoring: { _tag: "unscored" as const },
        checks: [],
        agent: { run: { ending: { _tag: "no-result" as const } } },
      })),
    }));
    expect(verdictOf(launched, "fuse-setup")).toBe("not run");
  });

  it("counts a contaminated cell whose last rerun is unscored as a failure, and decides", () => {
    const passes = run({ "trap-setup": { "with-skill": 5, baseline: 0 } }).map((pass) => ({
      ...pass,
      cells: [
        ...pass.cells,
        {
          ...cell("trap-setup", "with-skill", 1, [true]),
          attempt: 1,
          outcome: { _tag: "set-apart" as const },
        },
        {
          ...cell("trap-setup", "with-skill", 1, []),
          attempt: 2,
          outcome: { _tag: "set-apart" as const },
          scoring: { _tag: "unscored" as const },
        },
      ],
    }));
    expect(verdictOf(passes, "fuse-setup")).toBe("keep");
  });

  it("asks for theming's extension when the extension that ran covered only fuse-setup's trap", () => {
    const passes = [
      ...run({
        "trap-setup": { "with-skill": 3, baseline: 2 },
        "trap-theming": { "with-skill": 3, baseline: 2 },
      }),
      ...extension({ "trap-setup": { "with-skill": 4, baseline: 2 } }),
    ];
    expect(verdictOf(passes, "fuse-theming")).toBe("needs the extension");
    expect(verdictOf(passes, "fuse-setup")).toBe("keep");
  });
});

describe("the blind reading", () => {
  const winning = run({ "trap-setup": { "with-skill": 5, baseline: 2 } });

  it("decides no trap task while its runs that pass the scripts are unread", () => {
    const outcome = decideVerdict(PLAN, TASKS, winning, NO_READING).skills.find(
      (entry) => entry.skill === "fuse-setup"
    )?.outcome;
    expect(outcome).toMatchObject({ _tag: "open", status: "incomplete" });
    expect(outcome?.reason).toContain("waiting for the blind reading");
  });

  it("fails a run the reading fails, though its scripts pass", () => {
    // The scripts pass all ten skill runs and four baseline runs: +6. The reading fails every skill run.
    const failSkillArm: Reading = (_, entry) => (entry.arm === "with-skill" ? "fail" : "pass");
    const outcome = decideVerdict(PLAN, TASKS, winning, failSkillArm).skills.find(
      (entry) => entry.skill === "fuse-setup"
    )?.outcome;
    expect(outcome).toMatchObject({ _tag: "decided", verdict: "cut" });
  });
});

describe("poolingProblems", () => {
  const [sonnet, haiku] = run({});
  if (sonnet === undefined || haiku === undefined) throw new Error("run() gives one pass per model");

  it.each([
    ["the same model's first round twice", [sonnet, sonnet]],
    ["a model outside the plan", [sonnet, { ...haiku, model: "opus" }]],
    ["a paid pass with a free one", [sonnet, { ...haiku, execution: { ...PAID, mode: "free" } }]],
    ["another budget", [sonnet, { ...haiku, execution: { ...PAID, maxBudgetUsd: 2 } }]],
    [
      "an extension without its first round",
      [sonnet, { ...haiku, execution: { ...PAID, round: "extension" } }],
    ],
    ["another pinned Fuse", [sonnet, { ...haiku, execution: { ...PAID, fuse: "0.1.0-canary.41" } }]],
    [
      "a cell that installed another Fuse than its pass pinned",
      [
        sonnet,
        {
          ...haiku,
          cells: [
            ...haiku.cells,
            { ...cell("trap-setup", "baseline", 1, [true]), fuseVersion: "0.1.0-canary.41" },
          ],
        },
      ],
    ],
    [
      "two model ids the CLI reported for one planned model",
      [
        sonnet,
        {
          ...haiku,
          cells: (["claude-haiku-5-5", "claude-haiku-5-6"] as const).map((model) => ({
            ...cell("trap-setup", "baseline", 1, [true]),
            agent: { run: { model, ending: { _tag: "result" as const, turns: 10 } } },
          })),
        },
      ],
    ],
  ] as const)("refuses %s", (_, passes) => {
    expect(poolingProblems(PLAN, passes)).not.toEqual([]);
  });

  it("pools one first round per planned model", () => {
    expect(poolingProblems(PLAN, [sonnet, haiku])).toEqual([]);
  });

  const extensionOf = (taskId: string) => ({
    model: "sonnet",
    execution: { ...PAID, round: "extension" as const },
    cells: block(taskId, EVEN, 6),
  });

  it("pools extension passes of one model that run different tasks", () => {
    expect(
      poolingProblems(PLAN, [sonnet, haiku, extensionOf("trap-setup"), extensionOf("trap-theming")])
    ).toEqual([]);
  });

  it("refuses two extension passes of one model that run the same task", () => {
    expect(
      poolingProblems(PLAN, [sonnet, haiku, extensionOf("trap-setup"), extensionOf("trap-setup")])
    ).toEqual(["two passes run trap-setup in the extension of sonnet"]);
  });
});
