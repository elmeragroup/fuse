/**
 * The keep-or-cut rule #1189 fixed before the paid run, applied to the pooled passes. It decides
 * nothing the issue's words leave open: where they give no branch, the verdict is `undecided` and
 * says why, so the rule is settled in the issue and not in this code.
 */

import type { CellResult } from "./cell.ts";
import type { RunPlan } from "./plan.ts";
import type { Arm, SkillName, Task } from "./task.ts";

/** The rule as #1189 states it, quoted in the report. */
export const RULE_TEXT: readonly string[] = [
  "Per skill, on its own trap tasks, pooled over both models:",
  "",
  "- **Keep** when the skill arm passes at least 3 more runs out of 10 than the baseline.",
  "- **Cut** when it ties or loses. Fold its one or two rules that matter into the server instructions or the docs.",
  "- **Trim to its trap rules** when it wins only there and costs 4 or more extra turns on the control task.",
  "",
  "A run that hit its budget or timed out counts as a failure. A contaminated cell is rerun.",
];

/** What the rule reads of a cell, which a `CellResult` and a cell read back from `results.json` both hold. */
export type VerdictCell = Pick<CellResult, "task" | "arm" | "repeat" | "attempt"> & {
  readonly outcome: { readonly _tag: CellResult["outcome"]["_tag"] };
  readonly checks: ReadonlyArray<{ readonly passed: boolean }>;
  /** The Fuse version the app had installed after the run, if any. */
  readonly fuseVersion?: string | undefined;
  readonly agent?:
    | {
        readonly run: {
          readonly ending:
            | { readonly _tag: "result"; readonly turns: number }
            | { readonly _tag: "no-result" };
        };
      }
    | undefined;
};

/** One pass's cells and the model it ran. */
export type PassCells = { readonly model: string; readonly cells: readonly VerdictCell[] };

/** How one arm of one task did over the pooled passes. */
export type ArmTally = {
  /** Runs whose every check passed. */
  readonly passed: number;
  /** Runs the plan asks for. */
  readonly planned: number;
  /** Runs the passes recorded, the reruns not counted twice. */
  readonly recorded: number;
};

/** One trap task's result. */
export type TrapResult = {
  readonly task: string;
  readonly arms: Readonly<Record<Arm, ArmTally>>;
  /** The skill arm's passes minus the baseline's. */
  readonly margin: number;
};

/** The turns each arm took on the control task, as a mean over the runs that report them. */
export type ControlTurns = {
  readonly task: string;
  /** The skill the control's with-skill arm reads, the only one whose turns it measures. */
  readonly skill: SkillName;
  readonly turns: Readonly<Record<Arm, number | undefined>>;
};

/** What the rule gives one skill. */
export type SkillVerdict = {
  readonly skill: SkillName;
  readonly traps: readonly TrapResult[];
  readonly outcome: "keep" | "cut" | "trim" | "undecided" | "incomplete" | "not run";
  readonly reason: string;
};

/** The pooled run's verdict. */
export type Verdict = {
  readonly models: readonly string[];
  readonly control: ControlTurns;
  readonly skills: readonly SkillVerdict[];
};

const key = (cell: { readonly task: string; readonly arm: Arm; readonly repeat: number }) =>
  `${cell.task}\n${cell.arm}\n${String(cell.repeat)}`;

/**
 * The last attempt of each cell: a contaminated cell's rerun replaces it.
 *
 * @template Cell - The cell's shape.
 * @param cells - One pass's cells, reruns included.
 * @returns One cell per task, arm and repeat.
 */
export function finalAttempts<Cell extends VerdictCell>(cells: readonly Cell[]): readonly Cell[] {
  const last = new Map<string, Cell>();
  for (const cell of cells) {
    const seen = last.get(key(cell));
    if (seen === undefined || cell.attempt > seen.attempt) last.set(key(cell), cell);
  }
  return [...last.values()];
}

/**
 * Whether a run passes: the agent finished and was counted, and every check passed. A run that did
 * not start, did not finish or stayed contaminated after its reruns counts as a failure.
 */
function passes(cell: VerdictCell): boolean {
  return (
    cell.outcome._tag === "counted" && cell.checks.length > 0 && cell.checks.every((check) => check.passed)
  );
}

function tally(passesCells: readonly PassCells[], task: string, arm: Arm, repeats: number): ArmTally {
  const cells = passesCells.flatMap((pass) =>
    finalAttempts(pass.cells).filter(
      (cell) => cell.task === task && cell.arm === arm && cell.repeat <= repeats
    )
  );
  return {
    passed: cells.filter(passes).length,
    planned: repeats * passesCells.length,
    recorded: cells.length,
  };
}

function meanTurns(passesCells: readonly PassCells[], task: string, arm: Arm): number | undefined {
  const turns = passesCells.flatMap((pass) =>
    finalAttempts(pass.cells).flatMap((cell) =>
      cell.task === task &&
      cell.arm === arm &&
      cell.outcome._tag === "counted" &&
      cell.agent?.run.ending._tag === "result"
        ? [cell.agent.run.ending.turns]
        : []
    )
  );
  return turns.length === 0 ? undefined : turns.reduce((sum, value) => sum + value, 0) / turns.length;
}

/** How a margin reads against the rule's thresholds, which count runs out of 10. */
function band(trap: TrapResult): "keep-margin" | "small-win" | "tie-or-loss" {
  const planned = trap.arms["with-skill"].planned;
  if (trap.margin <= 0) return "tie-or-loss";
  return trap.margin * 10 >= 3 * planned ? "keep-margin" : "small-win";
}

const BAND_WORDS = {
  "keep-margin": "wins by 3 or more runs out of 10",
  "small-win": "wins by 1 or 2 runs out of 10",
  "tie-or-loss": "ties or loses",
} as const;

/**
 * Applies the rule to the pooled passes.
 *
 * @param plan - The plan the passes ran.
 * @param tasks - The tasks, to read each one's skill.
 * @param passesCells - One entry per model's pass.
 * @returns Each skill's verdict, with the counts and the control's turns it rests on.
 */
export function decideVerdict(
  plan: RunPlan,
  tasks: readonly Task[],
  passesCells: readonly PassCells[]
): Verdict {
  const skillOf = new Map(tasks.map((task) => [task.id, task.skill]));
  const controlSkill = skillOf.get(plan.control) ?? "fuse-build-ui";
  const control: ControlTurns = {
    task: plan.control,
    skill: controlSkill,
    turns: {
      "with-skill": meanTurns(passesCells, plan.control, "with-skill"),
      baseline: meanTurns(passesCells, plan.control, "baseline"),
    },
  };
  const withTurns = control.turns["with-skill"];
  const baseTurns = control.turns.baseline;
  const extraTurns = withTurns === undefined || baseTurns === undefined ? undefined : withTurns - baseTurns;

  const skills = [
    ...new Set(
      plan.tasks
        .filter((id) => id !== plan.control)
        .flatMap((id) => {
          const skill = skillOf.get(id);
          return skill === undefined ? [] : [skill];
        })
    ),
  ];

  return {
    models: passesCells.map((pass) => pass.model),
    control,
    skills: skills.map((skill): SkillVerdict => {
      const traps = plan.tasks
        .filter((id) => id !== plan.control && skillOf.get(id) === skill)
        .map((task): TrapResult => {
          const arms = {
            "with-skill": tally(passesCells, task, "with-skill", plan.repeats),
            baseline: tally(passesCells, task, "baseline", plan.repeats),
          };
          return { task, arms, margin: arms["with-skill"].passed - arms.baseline.passed };
        });
      const verdict = (outcome: SkillVerdict["outcome"], reason: string): SkillVerdict => ({
        skill,
        traps,
        outcome,
        reason,
      });

      // A `--skip-agent` plan checks the untouched fixtures, where both arms fail alike; that tie is
      // no measurement of the skill.
      if (!passesCells.some((pass) => pass.cells.some((cell) => cell.agent !== undefined))) {
        return verdict("not run", "no agent ran in these passes, so there is nothing to compare");
      }
      const expected = plan.repeats * plan.models.length;
      const short = traps.filter(
        (trap) => trap.arms["with-skill"].recorded < expected || trap.arms.baseline.recorded < expected
      );
      if (passesCells.length !== plan.models.length || short.length > 0) {
        return verdict(
          "incomplete",
          `the passes hold fewer runs than the plan's ${String(expected)} per arm${short.length > 0 ? ` on ${short.map((trap) => trap.task).join(", ")}` : ""}`
        );
      }
      const bands = new Set(traps.map(band));
      const [only, ...rest] = [...bands];
      if (only === undefined) return verdict("undecided", "the plan gives this skill no trap task");
      if (rest.length > 0) {
        return verdict(
          "undecided",
          `its trap tasks disagree (${traps.map((trap) => `${trap.task} ${BAND_WORDS[band(trap)]}`).join("; ")}), and the rule does not say how to combine them`
        );
      }
      if (only === "tie-or-loss") return verdict("cut", `it ${BAND_WORDS[only]} on every trap task`);

      const measured = controlSkill === skill;
      if (!measured) {
        return verdict(
          "undecided",
          `it ${BAND_WORDS[only]}, and whether it costs 4 or more extra turns cannot be read: the control task ${plan.control} measures ${controlSkill}, not ${skill}`
        );
      }
      if (extraTurns === undefined) {
        return verdict(
          "undecided",
          `it ${BAND_WORDS[only]}, and the control task has no turns for one of its arms`
        );
      }
      const cost = `${extraTurns.toFixed(1)} extra turns on the control task`;
      if (extraTurns >= 4) return verdict("trim", `it ${BAND_WORDS[only]} and costs ${cost}`);
      if (only === "keep-margin") return verdict("keep", `it ${BAND_WORDS[only]} and costs ${cost}`);
      return verdict(
        "undecided",
        `it ${BAND_WORDS[only]} and costs ${cost}: keep needs 3 more runs, cut needs a tie or a loss, and trim needs 4 or more extra turns`
      );
    }),
  };
}

/**
 * The verdict as a markdown section, the rule quoted first.
 *
 * @param verdict - The verdict.
 * @returns The section's lines.
 */
export function renderVerdict(verdict: Verdict): readonly string[] {
  const turns = (value: number | undefined) => (value === undefined ? "–" : value.toFixed(1));
  return [
    "## Verdict",
    "",
    "The rule, as #1189 fixes it:",
    "",
    ...RULE_TEXT.map((line) => (line === "" ? ">" : `> ${line}`)),
    "",
    `Pooled over ${verdict.models.map((model) => `\`${model}\``).join(" and ")}. A run passes when every check passes. A run that did not start, did not finish, or stayed contaminated after its reruns counts as a failure.`,
    "",
    "| Skill | Trap task | With the skill | Baseline | Margin |",
    "|---|---|---|---|---|",
    ...verdict.skills.flatMap((skill) =>
      skill.traps.map(
        (trap) =>
          `| \`${skill.skill}\` | \`${trap.task}\` | ${String(trap.arms["with-skill"].passed)}/${String(trap.arms["with-skill"].planned)} | ${String(trap.arms.baseline.passed)}/${String(trap.arms.baseline.planned)} | ${trap.margin > 0 ? "+" : ""}${String(trap.margin)} |`
      )
    ),
    "",
    `Turns on the control task \`${verdict.control.task}\`, which measures \`${verdict.control.skill}\`: ${turns(verdict.control.turns["with-skill"])} with the skill, ${turns(verdict.control.turns.baseline)} without.`,
    "",
    "| Skill | Verdict | Why |",
    "|---|---|---|",
    ...verdict.skills.map((skill) => `| \`${skill.skill}\` | **${skill.outcome}** | ${skill.reason} |`),
  ];
}
