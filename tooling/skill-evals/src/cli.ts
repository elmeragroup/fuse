/**
 * The `pnpm skill-evals` command line. It parses argv into `EvalOptions`, runs the evals and turns
 * every expected failure into an exit code.
 */

import * as CliError from "effect/cli/CliError";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Runtime from "effect/Runtime";
import * as Schema from "effect/Schema";
import path from "node:path";

import packageJson from "../package.json" with { type: "json" };
import { Scorer } from "./browser.ts";
import { rescorePass } from "./rescore.ts";
import { runEvals } from "./run-evals.ts";
import { poolPasses, preflightCommand, runPlan } from "./run-plan.ts";

const repoRoot = path.resolve(import.meta.dirname, "../../..");

const evalFlags = {
  tasks: Flag.String("task").pipe(
    Flag.withDescription("A task id from tasks.json. Repeat it for more. Default: every task."),
    Flag.withMetavar("id"),
    Flag.atLeast(0)
  ),
  arms: Flag.Literals("arm", ["both", "with-skill", "baseline"]).pipe(
    Flag.withDescription("Which arm to run: with-skill, baseline or both. Default: both."),
    Flag.withDefault("both")
  ),
  repeat: Flag.Int("repeat").pipe(
    Flag.withDescription("How many times to run each task and arm. Default: 1."),
    Flag.withDefault(1)
  ),
  model: Flag.String("model").pipe(
    Flag.withDescription("The model both arms run. Default: claude-sonnet-5-5."),
    Flag.withDefault("claude-sonnet-5-5")
  ),
  concurrency: Flag.Int("concurrency").pipe(
    Flag.withDescription("How many cells run at once. Default: 1."),
    Flag.withDefault(1)
  ),
  maxBudgetUsd: Flag.Finite("max-budget-usd").pipe(
    Flag.withDescription("The most one agent run may spend, in US dollars. Default: 0.5."),
    Flag.withDefault(0.5)
  ),
  timeoutMinutes: Flag.Finite("timeout-minutes").pipe(
    Flag.withDescription("How long one agent run may take before it is stopped. Default: 20."),
    Flag.withDefault(20)
  ),
  out: Flag.String("out").pipe(
    Flag.withDescription("The output folder. Default: a new folder under the system's temporary folder."),
    Flag.withMetavar("dir"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  agent: Flag.Boolean("skip-agent").pipe(
    Flag.withDescription(
      "Set up and check each untouched fixture without running an agent, which costs nothing."
    ),
    Flag.withDefault(false),
    Flag.map((skip): "run" | "skip" => (skip ? "skip" : "run"))
  ),
  preflight: Flag.Boolean("preflight").pipe(
    Flag.withDescription(
      "Build and score every correct answer in fixtures/answers/correct.json against the Fuse version the canary tag names now, as --plan does before its first pass. Free."
    ),
    Flag.withDefault(false)
  ),
  plan: Flag.Boolean("plan").pipe(
    Flag.withDescription(
      "Run plan.json: pin one Fuse version, run the preflight, then every trap and control task, both arms, each model in turn, with the arm order balanced within each block of five pairs and a contaminated cell rerun, run the rule's one extension where a skill needs it, and write the verdict. Exits nonzero while a skill has no verdict. --task, --arm, --repeat and --model do not apply."
    ),
    Flag.withDefault(false)
  ),
  freeze: Flag.String("freeze").pipe(
    Flag.withDescription(
      "A freeze file. A pass whose prompts, fixtures, skills, checks, catalog, plan, server commit, pinned Fuse, claude, Node or Chromium version, budget or timeout differ from it refuses to start; a missing file is written. Default with --plan: the plan folder's own freeze.json."
    ),
    Flag.withMetavar("file"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  rescore: Flag.String("rescore").pipe(
    Flag.withDescription(
      "Score the apps a finished pass kept again with this checkout's checks, and write a new record and report in a rescore-<time> folder beside the old ones. Runs no agent and costs nothing. --verdict pools the rescore folders like passes."
    ),
    Flag.withMetavar("dir"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  verdict: Flag.String("verdict").pipe(
    Flag.withDescription(
      "Pool the passes or rescores in these folders, run from the plan, and print the verdict instead of running anything. Repeat it for each pass. A pass whose freeze differs from the first, a second pass for one model and round, or passes run another way are refused. Exits nonzero while a skill has no verdict."
    ),
    Flag.withMetavar("dir"),
    Flag.atLeast(0)
  ),
};

const command = Command.make(
  "skill-evals",
  evalFlags,
  Effect.fn("cli.skillEvals")(function* ({
    plan,
    freeze,
    verdict,
    rescore,
    preflight: preflightOnly,
    ...options
  }) {
    if (preflightOnly) {
      yield* preflightCommand(repoRoot).pipe(Effect.provide(Scorer.layer));
      return;
    }
    if (rescore !== undefined) {
      yield* rescorePass(rescore, repoRoot).pipe(Effect.provide(Scorer.layer));
      return;
    }
    if (verdict.length > 0) {
      yield* poolPasses(verdict);
      return;
    }
    if (plan) {
      yield* runPlan({ ...options, freezeFile: freeze }, repoRoot).pipe(Effect.provide(Scorer.layer));
      return;
    }
    yield* runEvals(
      {
        ...options,
        firstRepeat: 1,
        round: "base",
        freezeTasks: undefined,
        fuseVersion: undefined,
        armOrderSeed: undefined,
        reruns: 0,
        freezeFile: freeze,
        plan: undefined,
        lockfilesFrom: undefined,
      },
      repoRoot
    ).pipe(Effect.provide(Scorer.layer));
  })
).pipe(
  Command.withDescription(
    "Runs each Fuse skill task with the skill and without it, checks the resulting app, and writes a report."
  )
);

/** The exit status of a failed run: 2 for a command line that does not parse, 1 otherwise. */
const ExitCode = Schema.Literals([1, 2]);

/** A failure whose message is already on stderr, so the runtime only sets the exit status. */
class ReportedFailure extends Schema.TaggedError<ReportedFailure>()("ReportedFailure", {
  exitCode: ExitCode,
}) {
  override readonly [Runtime.errorReported] = false;
  override readonly [Runtime.errorExitCode] = this.exitCode;
}

function report(failure: {
  readonly _tag: string;
  readonly message: string;
}): Effect.Effect<never, ReportedFailure> {
  return Console.error(failure.message).pipe(
    Effect.andThen(Effect.fail(new ReportedFailure({ exitCode: 1 })))
  );
}

/** A command line that did not parse: the parser has printed its errors. `--help` keeps exit 0. */
function usage(error: CliError.CliError): Effect.Effect<never, CliError.CliError | ReportedFailure> {
  return error._tag === "ShowHelp" && error.errors.length === 0
    ? Effect.fail(error)
    : Effect.fail(new ReportedFailure({ exitCode: 2 }));
}

/**
 * Runs the command line.
 *
 * @param argv - The arguments after the executable and script path.
 * @returns An effect that runs the evals, exiting 2 on a command line that does not parse and 1
 *   on any other expected failure.
 */
export const runCli = (argv: readonly string[]) =>
  Command.runWith(command, { version: packageJson.version })(argv).pipe(
    Effect.catchIf(CliError.isCliError, usage, report)
  );
