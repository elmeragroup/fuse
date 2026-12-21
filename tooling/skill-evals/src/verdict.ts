/**
 * The keep-or-cut rule #1189 fixed before the paid run, with the four cases its comments filled,
 * applied to the pooled passes. A skill whose runs are not all finished, or that needs the rule's
 * extension, gets a status instead of a verdict, and a report that holds a status exits nonzero.
 */

import { cellKey, cellStates } from "./cell-state.ts";
import type { AttemptRecord } from "./cell-state.ts";
import type { RunPlan } from "./plan.ts";
import type { Arm, SkillName, Task } from "./task.ts";

/** The rule as #1189 states it and its comments complete it, quoted in the report. */
export const RULE_TEXT: readonly string[] = [
  "Per skill, on its own trap tasks, pooled over both models:",
  "",
  "- **Keep** when the skill arm passes at least 3 more runs out of 10 than the baseline.",
  "- **Cut** when it ties or loses. Fold its one or two rules that matter into the server instructions or the docs.",
  "- **Trim to its trap rules** when it wins only there and costs 4 or more extra turns on the control task.",
  "",
  "A run that hit its budget or timed out counts as a failure. A contaminated cell is rerun.",
  "",
  "1. **A win by 1 or 2 runs out of 10.** Extend once: five more runs per arm on each model for that skill's trap tasks, then decide on all 20 runs per arm. Keep at 5 or more extra passes out of 20. Otherwise cut. No second extension.",
  "2. **`fuse-build-ui` has two trap tasks.** Pool them: 20 runs per arm, keep at 6 or more extra passes. When the skill wins one trap by 3 or more out of 10 and ties or loses the other, trim it to the rules the winning trap tests.",
  "3. **Turn cost needs a control task per skill.** `fuse-setup` and `fuse-theming` each get one of the first tasks from #1188, unchanged, as their control.",
  "4. **A control arm with no counted run.** If every control run of an arm timed out or failed to start, the turn cost is unknown. The trim rule then does not apply, and the report says so.",
];

/** The readings the code takes where the rule's words are loose, printed beside the verdict. */
export const READINGS: readonly string[] = [
  "When keep and trim both hold, trim wins.",
  '"Out of 10" scales with the runs per arm: keep needs 3 more passes per 10 runs per arm, and after the extension 5 more per 20.',
  "A run passes only when every one of its script checks passes and the blind reading passes every rubric rule by majority. A trap run the scripts pass and the reading has not scored is not finished.",
  "A run that did not start, did not finish, hit its budget or its timeout, or is still contaminated after its last rerun counts as a failure.",
  "A cell whose last attempt waits for a rerun, or counted but has checks that could not run, is not finished, and a skill with an unfinished cell gets no verdict.",
  "Turn cost is the mean turns of the skill arm minus the baseline's on the skill's own control task, over its counted runs, compared as whole numbers.",
];

/** What the rule reads of a cell, which a `CellResult` and a cell read back from `results.json` both hold. */
export type VerdictCell = AttemptRecord & {
  /** The Fuse version the app had installed after the run, if any. */
  readonly fuseVersion?: string | undefined;
  readonly agent?:
    | {
        readonly run: {
          /** The model the CLI reported for the session. */
          readonly model?: string | undefined;
          readonly ending:
            | { readonly _tag: "result"; readonly turns: number }
            | { readonly _tag: "no-result" };
        };
      }
    | undefined;
};

/** How a pass ran, which every pass the verdict pools must share but for the round. */
export type Execution = {
  /** `paid` when the agent ran, `free` for a `--skip-agent` pass. */
  readonly mode: "paid" | "free";
  /** The plan's first round, or the rule's one extension. */
  readonly round: "base" | "extension";
  readonly maxBudgetUsd: number;
  readonly timeoutMinutes: number;
  /** The one `@elmeragroup/fuse` version every install of the pass resolved. */
  readonly fuse: string;
};

/** One pass's cells, the model it ran and how. */
export type PassCells = {
  readonly model: string;
  readonly execution: Execution;
  readonly cells: readonly VerdictCell[];
};

/**
 * What the blind reading says of one trap cell's app: every rubric rule passed by majority, one
 * failed, or the reading holds no score for it.
 */
export type ReadingResult = "pass" | "fail" | "unread";

/**
 * The blind reading's result for a trap cell's last attempt, by the model its pass ran. A control
 * cell needs no reading: it gives the turn cost only.
 */
export type Reading = (model: string, cell: VerdictCell) => ReadingResult;

/** The reading before any score is imported: every trap cell is unread, so no trap task decides. */
export const NO_READING: Reading = () => "unread";

/** How one arm of one trap task did over the pooled passes. */
export type ArmTally = {
  /** Finished runs whose every script check passed and whose every rubric rule passed by majority. */
  readonly passed: number;
  /** Runs the plan asks for. */
  readonly planned: number;
  /** Runs that are finished, the reruns not counted twice, and read when the reading can decide them. */
  readonly finished: number;
  /** Finished runs the reading has not scored, though only it can decide them. */
  readonly unread: number;
};

/** One trap task's result. */
export type TrapResult = {
  readonly task: string;
  readonly arms: Readonly<Record<Arm, ArmTally>>;
  /** The skill arm's passes minus the baseline's. */
  readonly margin: number;
};

/** The turns one arm took on a control task, over its counted runs. */
export type ArmTurns = { readonly sum: number; readonly runs: number };

/** The turns each arm took on one skill's control task. */
export type ControlTurns = {
  readonly skill: SkillName;
  readonly task: string;
  readonly turns: Readonly<Record<Arm, ArmTurns>>;
};

/** What the rule gives one skill: a verdict, or a status that says why it gives none yet. */
export type SkillOutcome =
  | {
      readonly _tag: "decided";
      readonly verdict: "keep" | "cut" | "trim";
      readonly reason: string;
    }
  | {
      readonly _tag: "open";
      readonly status: "not run" | "incomplete" | "needs the extension";
      readonly reason: string;
    };

/** One skill's result. */
export type SkillVerdict = {
  readonly skill: SkillName;
  /** The trap tasks' counts the outcome rests on: the first round, or all runs after the extension. */
  readonly traps: readonly TrapResult[];
  readonly round: "base" | "extension";
  readonly control: ControlTurns;
  readonly outcome: SkillOutcome;
};

/** The pooled run's verdict. */
export type Verdict = {
  readonly models: readonly string[];
  readonly skills: readonly SkillVerdict[];
};

/**
 * Why passes cannot be pooled for the plan: a model outside the plan, a round run twice for one
 * model, an extension without its first round, or passes that ran another way.
 *
 * @param plan - The plan.
 * @param passes - The passes.
 * @returns One line per problem, empty when they pool.
 */
export function poolingProblems(plan: RunPlan, passes: readonly PassCells[]): readonly string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const pass of passes) {
    if (!plan.models.includes(pass.model)) problems.push(`${pass.model} is not one of the plan's models`);
    const tasks = new Set(pass.cells.map((cell) => cell.task));
    if (pass.execution.round === "base") {
      const round = `${pass.model}\nbase`;
      if (seen.has(round)) problems.push(`two passes are the base round of ${pass.model}`);
      seen.add(round);
    }
    // The extension may run in several passes, one per skill that needs it, but each task once.
    for (const task of pass.execution.round === "extension" ? tasks : []) {
      const key = `${pass.model}\nextension\n${task}`;
      if (seen.has(key)) problems.push(`two passes run ${task} in the extension of ${pass.model}`);
      seen.add(key);
    }
  }
  for (const pass of passes.filter((entry) => entry.execution.round === "extension")) {
    if (!seen.has(`${pass.model}\nbase`)) problems.push(`${pass.model} has an extension and no base round`);
  }
  const [first, ...others] = passes;
  for (const other of others) {
    for (const field of ["mode", "maxBudgetUsd", "timeoutMinutes", "fuse"] as const) {
      if (first !== undefined && other.execution[field] !== first.execution[field]) {
        problems.push(
          `${other.model} ${other.execution.round} ran with ${field} ${String(other.execution[field])}, ${first.model} ${first.execution.round} with ${String(first.execution[field])}`
        );
      }
    }
  }
  for (const pass of passes) {
    const others = [
      ...new Set(
        pass.cells.flatMap((cell) =>
          cell.fuseVersion === undefined || cell.fuseVersion === pass.execution.fuse ? [] : [cell.fuseVersion]
        )
      ),
    ];
    if (others.length > 0)
      problems.push(
        `${pass.model} ${pass.execution.round} pinned Fuse ${pass.execution.fuse}, and cells installed ${others.join(", ")}`
      );
  }
  for (const model of plan.models) {
    const reported = [
      ...new Set(
        passes
          .filter((pass) => pass.model === model)
          .flatMap((pass) =>
            pass.cells.flatMap((cell) => (cell.agent?.run.model === undefined ? [] : [cell.agent.run.model]))
          )
      ),
    ];
    if (reported.length > 1) problems.push(`the CLI reported ${reported.join(" and ")} for ${model}`);
  }
  return problems;
}

/** Each planned model's cells, the extension's with its first round's. */
function cellsByModel(plan: RunPlan, passes: readonly PassCells[]) {
  return plan.models.map((model) => ({
    model,
    states: cellStates(
      passes.filter((pass) => pass.model === model).flatMap((pass) => pass.cells),
      plan.reruns
    ),
  }));
}

type ModelStates = ReturnType<typeof cellsByModel>;

/** How the pooled passes and the reading count each trap task's runs. */
type Counting = {
  readonly states: ModelStates;
  readonly reading: Reading;
  readonly traps: ReadonlySet<string>;
};

function tally(counting: Counting, task: string, arm: Arm, repeats: number): ArmTally {
  let passed = 0;
  let finished = 0;
  let unread = 0;
  for (const { model, states } of counting.states) {
    for (let repeat = 1; repeat <= repeats; repeat += 1) {
      const state = states.get(cellKey({ task, arm, repeat }));
      if (state?._tag !== "finished") continue;
      // A run whose scripts failed, or that did not count, fails without a reading. One that the
      // scripts pass needs the reading on a trap task.
      if (!state.passed || !counting.traps.has(task)) {
        finished += 1;
        if (state.passed) passed += 1;
        continue;
      }
      const read = counting.reading(model, state.last);
      if (read === "unread") {
        unread += 1;
        continue;
      }
      finished += 1;
      if (read === "pass") passed += 1;
    }
  }
  return { passed, planned: repeats * counting.states.length, finished, unread };
}

function trapResults(counting: Counting, traps: readonly string[], repeats: number): readonly TrapResult[] {
  return traps.map((task) => {
    const arms = {
      "with-skill": tally(counting, task, "with-skill", repeats),
      baseline: tally(counting, task, "baseline", repeats),
    };
    return { task, arms, margin: arms["with-skill"].passed - arms.baseline.passed };
  });
}

const complete = (traps: readonly TrapResult[]) =>
  traps.every(
    (trap) =>
      trap.arms["with-skill"].finished === trap.arms["with-skill"].planned &&
      trap.arms.baseline.finished === trap.arms.baseline.planned
  );

function unfinished(traps: readonly TrapResult[]): string {
  return traps
    .flatMap((trap) =>
      (["with-skill", "baseline"] as const).flatMap((arm) => {
        const counts = trap.arms[arm];
        return counts.finished === counts.planned
          ? []
          : [
              `${trap.task} ${arm} has ${String(counts.finished)} of ${String(counts.planned)} runs finished${counts.unread === 0 ? "" : `, ${String(counts.unread)} waiting for the blind reading`}`,
            ];
      })
    )
    .join("; ");
}

/** Runs per arm pooled over the traps, and the margin over them. */
const pooled = (traps: readonly TrapResult[]) => ({
  runs: traps.reduce((sum, trap) => sum + trap.arms["with-skill"].planned, 0),
  margin: traps.reduce((sum, trap) => sum + trap.margin, 0),
});

type Band = "keep-margin" | "small-win" | "tie-or-loss";

/** How a margin reads against the rule's 3 out of 10, scaled to the runs per arm. */
function band(margin: number, runs: number): Band {
  if (margin <= 0) return "tie-or-loss";
  return margin * 10 >= 3 * runs ? "keep-margin" : "small-win";
}

const out = (margin: number, runs: number) =>
  `${margin > 0 ? "+" : ""}${String(margin)} out of ${String(runs)} runs per arm`;

function controlTurns(states: ModelStates, skill: SkillName, task: string): ControlTurns {
  const arm = (which: Arm): ArmTurns => {
    let sum = 0;
    let runs = 0;
    for (const model of states) {
      for (const state of model.states.values()) {
        const cell = state._tag === "finished" ? state.last : undefined;
        if (cell?.task !== task || cell.arm !== which || cell.outcome._tag !== "counted") continue;
        if (cell.agent?.run.ending._tag !== "result") continue;
        sum += cell.agent.run.ending.turns;
        runs += 1;
      }
    }
    return { sum, runs };
  };
  return { skill, task, turns: { "with-skill": arm("with-skill"), baseline: arm("baseline") } };
}

/**
 * Whether the skill arm's mean turns exceed the baseline's by at least four, compared exactly:
 * `sum_w / n_w - sum_b / n_b >= 4` multiplied out by both run counts. `undefined` when an arm has no
 * counted run.
 */
function costsFourTurns(control: ControlTurns): boolean | undefined {
  const skill = control.turns["with-skill"];
  const base = control.turns.baseline;
  if (skill.runs === 0 || base.runs === 0) return undefined;
  return skill.sum * base.runs - base.sum * skill.runs >= 4 * skill.runs * base.runs;
}

/** The verdict for a win, once the turn cost on the skill's control is read. */
function afterTurnCost(control: ControlTurns, won: string): SkillOutcome {
  const costly = costsFourTurns(control);
  if (costly === undefined) {
    return {
      _tag: "decided",
      verdict: "keep",
      reason: `${won}. The turn cost is unknown, because an arm of ${control.task} has no counted run, so the trim rule does not apply`,
    };
  }
  return costly
    ? {
        _tag: "decided",
        verdict: "trim",
        reason: `${won}, and costs 4 or more extra turns on ${control.task}`,
      }
    : {
        _tag: "decided",
        verdict: "keep",
        reason: `${won}, and costs fewer than 4 extra turns on ${control.task}`,
      };
}

/**
 * The trim to one trap: on a skill with two trap tasks, a win by 3 or more out of 10 runs per arm
 * on one, scaled to its runs, and a tie or a loss on the other.
 */
function trimToOne(traps: readonly TrapResult[]): SkillOutcome | undefined {
  if (traps.length < 2) return undefined;
  const bands = traps.map((trap) => band(trap.margin, trap.arms["with-skill"].planned));
  const winners = traps.filter((_, index) => bands[index] === "keep-margin");
  const [winner] = winners;
  if (winners.length !== 1 || winner === undefined || bands.some((entry) => entry === "small-win"))
    return undefined;
  return {
    _tag: "decided",
    verdict: "trim",
    reason: `it wins ${winner.task} by ${out(winner.margin, winner.arms["with-skill"].planned)} and ties or loses the other trap, so trim it to the rules ${winner.task} tests`,
  };
}

/**
 * Applies the rule to the pooled passes and the blind reading.
 *
 * @param plan - The plan the passes ran.
 * @param tasks - The tasks, to read each one's skill.
 * @param passes - The passes, which `poolingProblems` found to pool.
 * @param reading - The blind reading's result for each trap cell. A trap run passes only when its
 *   script checks pass and the reading passes it; `NO_READING` leaves every trap task undecided.
 * @returns Each skill's verdict or status, with the counts and the control turns it rests on.
 */
export function decideVerdict(
  plan: RunPlan,
  tasks: readonly Task[],
  passes: readonly PassCells[],
  reading: Reading
): Verdict {
  const skillOf = new Map(tasks.map((task) => [task.id, task.skill]));
  const counting: Counting = { states: cellsByModel(plan, passes), reading, traps: new Set(plan.tasks) };
  const skills = [...new Set(plan.tasks.flatMap((id) => skillOf.get(id) ?? []))];
  // A run that never started counts as a failure, but passes in which no agent started at all
  // measured nothing, and neither does a `--skip-agent` pass. The classified outcome decides it,
  // since a CLI that exited before its session still leaves a record.
  const ran = passes.some(
    (pass) => pass.execution.mode === "paid" && pass.cells.some((cell) => cell.outcome._tag !== "not-started")
  );
  const extendedTasks = new Set(
    passes
      .filter((pass) => pass.execution.round === "extension")
      .flatMap((pass) => pass.cells.map((cell) => cell.task))
  );
  return {
    models: plan.models,
    skills: skills.map((skill): SkillVerdict => {
      const trapIds = plan.tasks.filter((id) => skillOf.get(id) === skill);
      const control = controlTurns(counting.states, skill, plan.controls[skill]);
      const base = trapResults(counting, trapIds, plan.repeats);
      const result = (
        outcome: SkillOutcome,
        traps = base,
        round: "base" | "extension" = "base"
      ): SkillVerdict => ({ skill, traps, round, control, outcome });
      const open = (status: "not run" | "incomplete" | "needs the extension", reason: string) =>
        ({ _tag: "open", status, reason }) as const;

      if (!ran) return result(open("not run", "no agent ran, or none started, in these passes"));
      if (!complete(base)) return result(open("incomplete", unfinished(base)));
      // The control's cells must be finished too, or a pending rerun reads as an unknown turn cost.
      const controlRuns = trapResults(counting, [control.task], plan.repeats);
      if (!complete(controlRuns)) return result(open("incomplete", unfinished(controlRuns)));

      const trimmed = trimToOne(base);
      if (trimmed !== undefined) return result(trimmed);
      const { runs, margin } = pooled(base);
      const reading = band(margin, runs);
      if (reading === "tie-or-loss") {
        return result({ _tag: "decided", verdict: "cut", reason: `it ties or loses, ${out(margin, runs)}` });
      }
      if (reading === "keep-margin") return result(afterTurnCost(control, `it wins by ${out(margin, runs)}`));

      // A win by 1 or 2 out of 10: one extension, then 5 or more out of 20 keeps.
      if (!trapIds.some((id) => extendedTasks.has(id))) {
        return result(
          open(
            "needs the extension",
            `it wins by ${out(margin, runs)}, so run ${String(plan.extensionRepeats)} more per arm on each model of ${trapIds.join(", ")}`
          )
        );
      }
      const all = trapResults(counting, trapIds, plan.repeats + plan.extensionRepeats);
      if (!complete(all)) return result(open("incomplete", unfinished(all)), all, "extension");
      // After the extension the trim to one trap applies again, its 3 out of 10 scaled to the runs.
      const trimmedAfter = trimToOne(all);
      if (trimmedAfter !== undefined) return result(trimmedAfter, all, "extension");
      const extendedTotals = pooled(all);
      return extendedTotals.margin * 20 >= 5 * extendedTotals.runs
        ? result(
            afterTurnCost(
              control,
              `after the extension it wins by ${out(extendedTotals.margin, extendedTotals.runs)}`
            ),
            all,
            "extension"
          )
        : result(
            {
              _tag: "decided",
              verdict: "cut",
              reason: `after the extension it wins by ${out(extendedTotals.margin, extendedTotals.runs)}, short of 5 out of 20`,
            },
            all,
            "extension"
          );
    }),
  };
}

/**
 * Whether every skill has a verdict.
 *
 * @param verdict - The verdict.
 * @returns `false` while a skill holds a status, which makes the report exit nonzero.
 */
export function isSettled(verdict: Verdict): boolean {
  return verdict.skills.every((skill) => skill.outcome._tag === "decided");
}

/**
 * The skills that need the rule's extension, with their trap tasks.
 *
 * @param verdict - The verdict over the first round.
 * @returns The trap tasks to run again, empty when no skill needs the extension.
 */
export function extensionTasks(verdict: Verdict): readonly string[] {
  return verdict.skills.flatMap((skill) =>
    skill.outcome._tag === "open" && skill.outcome.status === "needs the extension"
      ? skill.traps.map((trap) => trap.task)
      : []
  );
}

const meanTurns = (turns: ArmTurns) =>
  turns.runs === 0 ? "–" : `${(turns.sum / turns.runs).toFixed(1)} over ${String(turns.runs)} runs`;

/**
 * The verdict as a markdown section, the rule quoted first.
 *
 * @param verdict - The verdict.
 * @returns The section's lines.
 */
export function renderVerdict(verdict: Verdict): readonly string[] {
  return [
    "## Verdict",
    "",
    "The rule, as #1189 fixes it and its comments complete it:",
    "",
    ...RULE_TEXT.map((line) => (line === "" ? ">" : `> ${line}`)),
    "",
    "The readings this report takes where the words are loose:",
    "",
    ...READINGS.map((line) => `- ${line}`),
    "",
    `Pooled over ${verdict.models.map((model) => `\`${model}\``).join(" and ")}.`,
    "",
    "| Skill | Trap task | Round | With the skill | Baseline | Margin |",
    "|---|---|---|---|---|---|",
    ...verdict.skills.flatMap((skill) =>
      skill.traps.map(
        (trap) =>
          `| \`${skill.skill}\` | \`${trap.task}\` | ${skill.round} | ${String(trap.arms["with-skill"].passed)}/${String(trap.arms["with-skill"].planned)} | ${String(trap.arms.baseline.passed)}/${String(trap.arms.baseline.planned)} | ${trap.margin > 0 ? "+" : ""}${String(trap.margin)} |`
      )
    ),
    "",
    "| Skill | Control task | Turns with the skill | Turns without |",
    "|---|---|---|---|",
    ...verdict.skills.map(
      (skill) =>
        `| \`${skill.skill}\` | \`${skill.control.task}\` | ${meanTurns(skill.control.turns["with-skill"])} | ${meanTurns(skill.control.turns.baseline)} |`
    ),
    "",
    "| Skill | Verdict | Status | Why |",
    "|---|---|---|---|",
    ...verdict.skills.map((skill) =>
      skill.outcome._tag === "decided"
        ? `| \`${skill.skill}\` | **${skill.outcome.verdict}** | decided | ${skill.outcome.reason} |`
        : `| \`${skill.skill}\` | – | ${skill.outcome.status} | ${skill.outcome.reason} |`
    ),
    "",
    isSettled(verdict)
      ? "Every skill has a verdict."
      : "**No verdict yet for every skill.** A skill with a status has none, and the run exits nonzero.",
  ];
}
