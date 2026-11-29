/**
 * The run's report: one markdown section per task with both arms side by side, and the run record
 * the JSON file holds. Every ratio and mean counts the cells whose outcome is `counted`, and the
 * other cells are listed with their outcome.
 */

import { cellStates } from "./cell-state.ts";
import type { CellKey, CellResult } from "./cell.ts";
import type { CheckResult } from "./checks.ts";
import { renderFreeze } from "./freeze.ts";
import type { Freeze } from "./freeze.ts";
import type { RunPlan } from "./plan.ts";
import { ARMS } from "./task.ts";
import type { Arm, Task } from "./task.ts";
import type { Execution } from "./verdict.ts";

/** A hash of one input, so two reports can be compared. */
export type InputDigest = { readonly name: string; readonly sha256: string };

/** Where the run's inputs came from. */
export type RunProvenance = {
  readonly model: string;
  /** The checkout's commit at run time. */
  readonly checkoutCommit: string;
  /** Files that differ from that commit in the checkout at run time. */
  readonly uncommitted: readonly string[];
  /** The install command the catalog tells agents to run. */
  readonly installCommand: string | undefined;
  /** What `claude --version` printed. */
  readonly claudeVersion: string;
  /**
   * The pass's snapshot: the server bundle, the catalog, each skill file, the task file and each
   * fixture's frozen lockfile.
   */
  readonly inputs: readonly InputDigest[];
  readonly startedAt: string;
  /** What the pass was measured against, which another pass must match to pool with it. */
  readonly freeze: Freeze;
  /** The plan the pass runs part of, or `undefined` for a pass the command line chose. */
  readonly plan: RunPlan | undefined;
  /** How the pass ran, which every pass the verdict pools must share but for the round. */
  readonly execution: Execution;
  /** How many reruns a contaminated cell gets. */
  readonly reruns: number;
};

/** The whole run, as the JSON file holds it. */
export type RunRecord = RunProvenance & {
  /** Every installed `@elmeragroup/fuse` version, over all cells. */
  readonly fuseVersions: readonly string[];
  /**
   * What the agent runs cost together, in US dollars. A `subtotal` leaves out a run whose cost the
   * CLI never reported, as after a timeout, and every cell that began but has no record yet.
   */
  readonly cost: { readonly _tag: "total" | "subtotal"; readonly usd: number };
  /** The checks on each task's untouched fixture, before any agent ran. */
  readonly untouched: Readonly<Record<string, readonly CheckResult[]>>;
  /** How many cells the pass runs. The pass is complete when every one is finished. */
  readonly plannedCells: number;
  /** How many planned cells are finished so far, as `cellState` defines it; a cell's reruns count once. */
  readonly finishedCells: number;
  /** How many cells wait: for a rerun of a contaminated attempt, or for a rescore after its checks could not run. */
  readonly waitingCells: number;
  readonly cells: readonly CellResult[];
};

/**
 * Builds the run record from the cells finished so far.
 *
 * @param provenance - Where the inputs came from.
 * @param untouched - The checks on each task's untouched fixture, by task id.
 * @param cells - The finished cells.
 * @param unrecorded - How many cells that may have run an agent began and have no record: still
 *   running, or their record failed to write.
 * @param planned - How many cells the pass runs.
 * @returns The record.
 */
export function runRecord(
  provenance: RunProvenance,
  untouched: Readonly<Record<string, readonly CheckResult[]>>,
  cells: readonly CellResult[],
  unrecorded: number,
  planned: number
): RunRecord {
  const costs = cells.flatMap((cell) => (cell.agent === undefined ? [] : [cell.agent.cost]));
  const states = [...cellStates(cells, provenance.reruns).values()];
  return {
    ...provenance,
    fuseVersions: [
      ...new Set(cells.flatMap((cell) => (cell.fuseVersion === undefined ? [] : [cell.fuseVersion]))),
    ].sort(),
    cost: {
      _tag: unrecorded > 0 || costs.some((cost) => cost._tag === "unknown") ? "subtotal" : "total",
      usd: costs.reduce((sum, cost) => sum + (cost._tag === "known" ? cost.usd : 0), 0),
    },
    untouched,
    plannedCells: planned,
    finishedCells: states.filter((state) => state._tag === "finished").length,
    waitingCells: states.filter((state) => state._tag === "rerun-due" || state._tag === "unscored").length,
    cells,
  };
}

/** A cell the counts read: its agent finished cleanly and its checks ran. */
function isSample(cell: CellResult): boolean {
  return cell.outcome._tag === "counted" && cell.scoring._tag === "scored";
}

/** A counted cell whose checks could not run, which waits for a rescore. */
function isUnscored(cell: CellResult): boolean {
  return cell.outcome._tag === "counted" && cell.scoring._tag === "unscored";
}

/** Each outcome as the report counts it. */
const OUTCOME_LABELS = {
  counted: "counted",
  "set-apart": "set apart",
  unfinished: "unfinished",
  "not-started": "not started",
} as const satisfies Record<CellResult["outcome"]["_tag"], string>;

const ARM_HEADINGS = {
  "with-skill": "With the skill",
  baseline: "Without (baseline)",
} as const satisfies Record<Arm, string>;

/** A mean, with one decimal when it is not whole. */
function mean(values: readonly number[]): string {
  if (values.length === 0) return "–";
  const value = values.reduce((sum, item) => sum + item, 0) / values.length;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function firstLine(text: string): string {
  const line = text.split("\n").find((item) => item.trim() !== "") ?? "";
  return line.length > 200 ? `${line.slice(0, 200)}…` : line;
}

/** One task's section, with a column for each arm the plan holds. */
function taskSection(
  task: Task,
  plan: readonly CellKey[],
  cells: readonly CellResult[],
  untouched: readonly CheckResult[] | undefined,
  maxBudget: number
): string {
  const taskCells = cells.filter((cell) => cell.task === task.id);
  if (taskCells.length === 0) return "";
  const planned = (arm: Arm) => plan.filter((key) => key.task.id === task.id && key.arm === arm).length;
  const arms = ARMS.filter((arm) => planned(arm) > 0);
  const all = (arm: Arm) => taskCells.filter((cell) => cell.arm === arm);
  const samples = (arm: Arm) => all(arm).filter(isSample);
  const table = (rows: readonly string[]) => [
    `| | ${arms.map((arm) => ARM_HEADINGS[arm]).join(" | ")} |`,
    `|---|${arms.map(() => "---").join("|")}|`,
    ...rows,
  ];
  const row = (label: string, value: (arm: Arm) => string) => `| ${label} | ${arms.map(value).join(" | ")} |`;
  const passedCount = (arm: Arm, id: string) =>
    samples(arm).filter((cell) => cell.checks.some((check) => check.id === id && check.passed)).length;
  const names = new Map(
    taskCells.flatMap((cell) => cell.checks.map((check) => [check.id, check.name] as const))
  );
  const checkRow = (id: string) =>
    row(names.get(id) ?? id, (arm) => `${String(passedCount(arm, id))}/${String(samples(arm).length)}`);

  // Rows key on each check's id, so two checks that share a name stay two rows.
  const checkIds = [...names.keys()];
  const guards = checkIds.filter(
    (id) => untouched?.some((check) => check.id === id && check.passed) === true
  );
  const own = checkIds.filter((id) => !guards.includes(id));

  const agents = (arm: Arm) => samples(arm).flatMap((cell) => (cell.agent === undefined ? [] : [cell.agent]));
  const endings = (arm: Arm) =>
    agents(arm).flatMap((agent) => (agent.run.ending._tag === "result" ? [agent.run.ending] : []));
  const toolNames = [
    ...new Set(taskCells.flatMap((cell) => Object.keys(cell.agent?.run.toolCalls ?? {}))),
  ].sort();
  const budgetStops = (arm: Arm) =>
    all(arm).filter((cell) => cell.outcome._tag === "unfinished" && cell.outcome.stop === "budget").length;
  const statusCount = (arm: Arm) => {
    const group = all(arm);
    const counts = Object.entries(OUTCOME_LABELS).flatMap(([tag, label]) => {
      const count = group.filter((cell) => cell.outcome._tag === tag && !isUnscored(cell)).length;
      return tag === "counted" || count > 0 ? [`${String(count)} ${label}`] : [];
    });
    const unscored = group.filter(isUnscored).length;
    if (unscored > 0) counts.splice(1, 0, `${String(unscored)} unscored`);
    return `${counts.join(", ")} (of ${String(planned(arm))})`;
  };

  const lines = [
    `## ${task.id}`,
    "",
    `Skill \`${task.skill}\`, fixture \`${task.fixture}\`. A check row counts the scored cells that passed it, out of the scored cells, and a number is the mean over them. An unscored cell waits for a rescore and is left out.`,
    "",
    ...table([
      row("Runs", statusCount),
      row("Stopped by the budget", (arm) => `${String(budgetStops(arm))} at $${String(maxBudget)}`),
    ]),
    "",
    "Holds before the agent runs, on the untouched fixture:",
    "",
    ...(guards.length === 0 ? ["None."] : table(guards.map(checkRow))),
    "",
    "The task's own checks:",
    "",
    ...table([
      ...own.map(checkRow),
      row("**Task checks passed**", (arm) => {
        const passed = samples(arm).reduce(
          (sum, cell) =>
            sum + own.filter((id) => cell.checks.some((check) => check.id === id && check.passed)).length,
          0
        );
        return `${String(passed)}/${String(samples(arm).length * own.length)}`;
      }),
    ]),
    "",
    ...table([
      row("Turns", (arm) => mean(endings(arm).map((ending) => ending.turns))),
      row("Tool calls", (arm) =>
        mean(
          agents(arm).map((agent) =>
            Object.values(agent.run.toolCalls).reduce((sum, count) => sum + count, 0)
          )
        )
      ),
      ...toolNames.map((tool) =>
        row(`&nbsp;&nbsp;${tool.replace(/^mcp__fuse__/u, "fuse ")}`, (arm) =>
          mean(agents(arm).map((agent) => agent.run.toolCalls[tool] ?? 0))
        )
      ),
      row("Duration (s)", (arm) => mean(endings(arm).map((ending) => Math.round(ending.durationMs / 1000)))),
      row("Cost (USD)", (arm) => {
        const costs = endings(arm).map((ending) => ending.costUsd);
        return costs.length === 0
          ? "–"
          : `$${(costs.reduce((sum, cost) => sum + cost, 0) / costs.length).toFixed(2)}`;
      }),
      row("Skill reads received", (arm) =>
        mean(agents(arm).map((agent) => agent.run.skillReads.filter((read) => read.received).length))
      ),
      row("Server's skills", (arm) =>
        [
          ...new Set(
            all(arm).map((cell) => {
              if (cell.server === undefined) return "–";
              return cell.server.skills._tag === "listed"
                ? `${String(cell.server.skills.uris.length)} listed`
                : "no Skills extension";
            })
          ),
        ].join(", ")
      ),
      row("`@elmeragroup/fuse`", (arm) =>
        [...new Set(all(arm).map((cell) => cell.fuseVersion ?? "none"))].join(", ")
      ),
    ]),
  ];

  const notes = arms.flatMap((arm) =>
    all(arm).flatMap((cell) => {
      const label = `${arm} #${String(cell.repeat)}`;
      const outcome =
        cell.outcome._tag === "not-started"
          ? [`- ${label} did not start: ${firstLine(cell.outcome.reason)}`]
          : cell.outcome._tag === "unfinished"
            ? [`- ${label} did not finish: ${cell.outcome.reason}`]
            : cell.outcome._tag === "set-apart"
              ? [`- ${label} is set apart`]
              : cell.scoring._tag === "unscored"
                ? [`- ${label} is unscored: ${firstLine(cell.scoring.reason)}`]
                : [];
      const reasons = cell.setApartReasons.map((reason) => `  - ${reason}`);
      const failed = isSample(cell)
        ? cell.checks
            .filter((check) => !check.passed)
            .map((check) => `- ${label}, ${check.name}: ${firstLine(check.detail)}`)
        : [];
      return [...outcome, ...reasons, ...failed];
    })
  );
  if (notes.length > 0) lines.push("", "Cells outside the counts, and failed checks:", "", ...notes);
  return lines.join("\n");
}

/**
 * The markdown report.
 *
 * @param record - The run.
 * @param plan - Every cell the pass runs, in report order.
 * @returns The report text.
 */
export function renderReport(record: RunRecord, plan: readonly CellKey[]): string {
  const tasks = [...new Set(plan.map((key) => key.task))];
  const final = [...cellStates(record.cells, record.reruns).values()].flatMap((state) =>
    state._tag === "missing" ? [] : [state.last]
  );
  const reruns = record.cells.filter((cell) => cell.attempt > 0);
  return [
    "# Fuse skill evals",
    "",
    `- Model: \`${record.model}\`, \`claude\` ${record.claudeVersion}`,
    `- \`@elmeragroup/fuse\` installed: ${record.fuseVersions.map((version) => `\`${version}\``).join(", ") || "none"}`,
    `- The checkout's commit at run time: \`${record.checkoutCommit}\`${record.uncommitted.length === 0 ? "" : `, with uncommitted changes to ${record.uncommitted.map((file) => `\`${file}\``).join(", ")}`}`,
    `- Install command in the catalog: ${record.installCommand === undefined ? "not found" : `\`${record.installCommand}\``}`,
    `- ${String(record.finishedCells)} of ${String(record.plannedCells)} cells finished${record.waitingCells === 0 ? "" : `, ${String(record.waitingCells)} waiting for a rerun or a rescore`}. The pass is ${record.finishedCells === record.plannedCells ? "complete" : "not finished"}.`,
    `- Ran ${record.execution.mode === "paid" ? "the agent" : "no agent (--skip-agent)"}, the ${record.execution.round} round, at most $${String(record.execution.maxBudgetUsd)} and ${String(record.execution.timeoutMinutes)} minutes a run.`,
    `- Started ${record.startedAt}. Agent cost${record.cost._tag === "subtotal" ? ", a subtotal without the runs whose cost is unknown or not yet recorded" : ""}: $${record.cost.usd.toFixed(2)}`,
    "",
    ...(record.plan === undefined
      ? []
      : [
          `- Part of the plan in \`plan.json\`: ${String(record.plan.repeats)} runs per arm, arm order from the seed \`${record.plan.armOrderSeed}\`, a contaminated cell rerun up to ${String(record.plan.reruns)} times.`,
        ]),
    ...(reruns.length === 0
      ? []
      : [
          `- Reruns of contaminated cells: ${reruns.map((cell) => `${cell.task} ${cell.arm} #${String(cell.repeat)} (${String(cell.attempt)})`).join(", ")}. Each task's counts read the last attempt.`,
        ]),
    "",
    ...renderFreeze(record.freeze),
    "",
    ...tasks
      .map((task) => taskSection(task, plan, final, record.untouched[task.id], record.execution.maxBudgetUsd))
      .filter((section) => section !== "")
      .flatMap((section) => [section, ""]),
  ].join("\n");
}
