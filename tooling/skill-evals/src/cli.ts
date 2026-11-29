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
import { importScores, packageReading, scanReading } from "./reading.ts";
import { rescorePass } from "./rescore.ts";
import { EvalsUnstartable, runEvals } from "./run-evals.ts";
import { extendPlan, preflightCommand, runPlan } from "./run-plan.ts";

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
    Flag.withDescription("The most one agent run may spend, in US dollars, in either arm. Default: 1."),
    Flag.withDefault(1)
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
  fuseVersion: Flag.String("fuse-version").pipe(
    Flag.withDescription(
      "The exact @elmeragroup/fuse version every install of the run takes, the setup agent's own `pnpm add` included: the version the docs describe. Needed by --plan, --preflight and a pass the command line chooses."
    ),
    Flag.withMetavar("version"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  fuseReleaseAge: Flag.Literals("fuse-release-age", ["enforce", "allow-pinned"]).pipe(
    Flag.withDescription(
      "enforce keeps this machine's pnpm minimum release age; allow-pinned lets the --fuse-version version alone through it. Default: enforce."
    ),
    Flag.withDefault("enforce")
  ),
  preflight: Flag.Boolean("preflight").pipe(
    Flag.withDescription(
      "Check, for free, that a fresh add and a frozen install take the --fuse-version version, that every planted app builds, and that every correct one passes its script checks, as --plan does first."
    ),
    Flag.withDefault(false)
  ),
  plan: Flag.Boolean("plan").pipe(
    Flag.withDescription(
      "Run plan.json's base round: the preflight, then every trap and control task, both arms, each model in turn, the arm order balanced within each block of five pairs and a contaminated cell rerun, and check that the passes pool. --task, --arm, --repeat and --model do not apply."
    ),
    Flag.withDefault(false)
  ),
  extend: Flag.String("extend").pipe(
    Flag.withDescription(
      "Run the rule's one extension in this plan folder for the trap tasks --task names: only the tasks no extension pass has run on each model, from the base round's frozen inputs and settings. Exits nonzero and lists the cells of a task whose extension stopped part way."
    ),
    Flag.withMetavar("plan-dir"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  freeze: Flag.String("freeze").pipe(
    Flag.withDescription(
      "A freeze file. A pass whose prompts, fixtures, skills, rubrics, checks, catalog, plan, server commit, pinned Fuse, claude or Node version, budget or timeout differ from it refuses to start; a missing file is written. Default with --plan: the plan folder's own freeze.json."
    ),
    Flag.withMetavar("file"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  rescore: Flag.String("rescore").pipe(
    Flag.withDescription(
      "Run this checkout's script checks again over the apps a finished pass kept, and write a new record and report in a rescore-<time> folder beside the old ones. Runs no agent and costs nothing."
    ),
    Flag.withMetavar("dir"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  package: Flag.String("package").pipe(
    Flag.withDescription(
      "Package these passes' trap cells, and the planted apps, for the blind reading into --out, under random ids, with the rubrics and the pinned docs. Repeat it for each pass; a rescore folder stands for the pass it scored. The key that maps the ids back is written beside --out, never inside it. Exits nonzero, naming each file and line, when an app names a marker of the arm, the model or the run."
    ),
    Flag.withMetavar("dir"),
    Flag.atLeast(0)
  ),
  scan: Flag.String("scan").pipe(
    Flag.withDescription(
      "Scan a reading's folder that --package wrote again for the markers its key lists, after a person removed a whole statement by hand. Exits nonzero and names each file and line on a hit."
    ),
    Flag.withMetavar("dir"),
    Flag.optional,
    Flag.map(Option.getOrUndefined)
  ),
  readBefore: Flag.String("read-before").pipe(
    Flag.withDescription(
      "With --package: an earlier reading's key, whose cells this reading leaves out. Repeat it for each."
    ),
    Flag.withMetavar("key"),
    Flag.atLeast(0)
  ),
  plantedOnly: Flag.Boolean("planted-only").pipe(
    Flag.withDescription(
      "With --package: put in the planted apps and no cell, for the dry reading that proves the rubrics and the reviewers before the paid run."
    ),
    Flag.withDefault(false)
  ),
  scores: Flag.String("scores").pipe(
    Flag.withDescription(
      "Import a reviewer's locked score file. Repeat it: per reading, the first two are the full readings and any later one is a tie-break. Reports the planted apps, the arm guesses, the agreement and the rules a third reviewer must settle, then the verdict once the reading counts. Exits nonzero while it does not, or while a skill has no verdict."
    ),
    Flag.withMetavar("file"),
    Flag.atLeast(0)
  ),
  key: Flag.String("key").pipe(
    Flag.withDescription(
      "With --scores: a reading's key, as --package printed it. Repeat it for each reading."
    ),
    Flag.withMetavar("file"),
    Flag.atLeast(0)
  ),
};

const command = Command.make(
  "skill-evals",
  evalFlags,
  Effect.fn("cli.skillEvals")(function* ({
    plan,
    freeze,
    rescore,
    extend,
    package: packaged,
    scan,
    readBefore,
    plantedOnly,
    scores,
    key,
    preflight: preflightOnly,
    fuseVersion,
    ...options
  }) {
    if (rescore !== undefined) return yield* rescorePass(rescore, repoRoot).pipe(Effect.asVoid);
    if (extend !== undefined)
      return yield* extendPlan(extend, options.tasks, options.concurrency, repoRoot).pipe(Effect.asVoid);
    if (scan !== undefined) return yield* scanReading(scan);
    if (packaged.length > 0) {
      if (options.out === undefined)
        return yield* new EvalsUnstartable({ message: "--package needs --out <dir>." });
      return yield* packageReading(
        packaged,
        options.out,
        readBefore,
        path.join(repoRoot, "tooling/skill-evals/fixtures/planted"),
        plantedOnly ? "planted-only" : "cells-and-planted",
        repoRoot
      ).pipe(Effect.asVoid);
    }
    if (scores.length > 0) return yield* importScores(key, scores).pipe(Effect.asVoid);
    if (fuseVersion === undefined)
      return yield* new EvalsUnstartable({
        message:
          "Name the exact Fuse version the run installs with --fuse-version, such as the version the docs describe.",
      });
    if (preflightOnly)
      return yield* preflightCommand({ fuseVersion, fuseReleaseAge: options.fuseReleaseAge }, repoRoot).pipe(
        Effect.asVoid
      );
    if (plan)
      return yield* runPlan({ ...options, fuseVersion, freezeFile: freeze }, repoRoot).pipe(Effect.asVoid);
    yield* runEvals(
      {
        ...options,
        fuseVersion,
        firstRepeat: 1,
        round: "base",
        freezeTasks: undefined,
        armOrderSeed: undefined,
        reruns: 0,
        freezeFile: freeze,
        plan: undefined,
        lockfilesFrom: undefined,
        inputsFrom: undefined,
      },
      repoRoot
    );
  })
).pipe(
  Command.withDescription(
    "Runs each Fuse skill task with the skill and without it, checks the built apps with scripts, packages them for a blind reading, and applies the keep-or-cut rule to the imported scores."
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
