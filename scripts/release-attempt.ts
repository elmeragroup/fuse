import { NodeRuntime } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  formatRecordTag,
  readManifestVersion,
  ReleaseError,
  releaseCheckedCommit,
} from "@elmeragroup/internal/release";
import type { ReleasePackage, TestedVersions } from "@elmeragroup/internal/release";

import { withoutReleaseCredentials } from "../packages/fuse-core/scripts/release-credentials.ts";
import { PACKED_BROWSER_INSTALL } from "../packages/fuse-core/scripts/release-gates.ts";
import { runCommand } from "../packages/fuse-core/scripts/run-command.ts";
import type { PackageOutcome } from "./release-output.ts";
import { FinishedRelease, finishedRelease, outcomeLine } from "./release-output.ts";
import type { WorkspacePackage } from "./release-package.ts";
import {
  loadPackAdapter,
  publishReadiness,
  readPublicPackages,
  readWorkspacePackage,
  releaseError,
  resolvePackage,
} from "./release-package.ts";

/**
 * The stable version a package's manifest holds at the checked commit. Fails, for that package
 * alone, when the manifest names no version, or when the engine could not name a stable record
 * for the package at that version. The engine's tag formatter makes that check, so Fuse keeps no
 * copy of the engine's package-name and version rules.
 */
function manifestVersion(checkoutRoot: string, pkg: WorkspacePackage): Effect.Effect<string, ReleaseError> {
  return Effect.try({
    try: () => readManifestVersion(join(checkoutRoot, pkg.directory)),
    catch: releaseError("Its manifest names no version"),
  }).pipe(
    Effect.flatMap((version) =>
      Effect.try({
        try: () => {
          formatRecordTag({ packageName: pkg.name, channel: "stable", version });
          return version;
        },
        catch: releaseError(`The engine cannot record ${pkg.name}@${version} as a stable release`),
      })
    )
  );
}

/**
 * The versions the engine stores on a new stable record as the ones tested together: every
 * public package's manifest version at the checked commit. When any package's name is not one the
 * engine stores, or its version is missing or not stable, the engine would refuse the map for
 * every package, so it is left out, which the engine allows, and the reason is logged. That
 * package's own attempt fails on its version. Every attempt reads the same manifests, which no
 * build writes, so each one derives the same map.
 *
 * @param checkoutRoot - The checkout of the checked commit.
 * @returns The map, or undefined when it is left out.
 */
export function testedVersions(
  checkoutRoot: string
): Effect.Effect<TestedVersions | undefined, ReleaseError> {
  return Effect.gen(function* () {
    const packages = yield* readPublicPackages(checkoutRoot);
    const [versions, unusable] = yield* Effect.partition(packages, (pkg) =>
      manifestVersion(checkoutRoot, pkg).pipe(
        Effect.mapBoth({
          onSuccess: (version) => [pkg.name, version] as const,
          onFailure: (error) => `${pkg.name}: ${error.message}`,
        })
      )
    );
    if (unusable.length > 0) {
      yield* Effect.logWarning(`Tested versions are not recorded: ${unusable.join("; ")}`);
      return undefined;
    }
    return Object.fromEntries(versions);
  });
}

/**
 * Installs the Playwright browsers a package's packed gate launches, through the package's own
 * `install:packed-browsers` script, with the publish credentials removed from its environment.
 */
function installPackedBrowsers(pkg: ReleasePackage): Effect.Effect<void, ReleaseError> {
  return Effect.try({
    try: () => {
      withoutReleaseCredentials(() =>
        runCommand("pnpm", ["run", PACKED_BROWSER_INSTALL], pkg.packageDirectory)
      );
    },
    catch: releaseError(`Could not install its browsers (${PACKED_BROWSER_INSTALL})`),
  });
}

/**
 * One package's publish attempt, as its child process runs it: it checks the package's manifest
 * version and that it can publish, installs its gate browsers, loads its pack adapter, and calls
 * the engine with the tested versions.
 *
 * The browsers install, and the adapter loads, before the engine is called rather than inside
 * `pack`, because the engine reserves the release record before it packs: canary.30's
 * `recordRelease` calls `store.create` and only then `adapter.pack`. An install that failed inside
 * `pack` would leave a draft record, holding a canary version, for a release that never packed.
 * The cost is that a package the engine then skips, or finds already released, still installs its
 * browsers. The adapter is loaded just before the call, as late as the engine allows, since `pack`
 * is synchronous and cannot import it.
 *
 * @param checkoutRoot - The checkout of the checked commit.
 * @param pkg - The package.
 * @param commit - The checked commit.
 * @returns The engine's outcome.
 */
function attemptPackage(
  checkoutRoot: string,
  pkg: WorkspacePackage,
  commit: string
): Effect.Effect<PackageOutcome, ReleaseError> {
  return Effect.gen(function* () {
    yield* manifestVersion(checkoutRoot, pkg);
    yield* publishReadiness(checkoutRoot, pkg);
    const resolved = yield* resolvePackage(checkoutRoot, pkg);
    yield* installPackedBrowsers(resolved);
    const adapter = yield* loadPackAdapter(resolved);
    const tested = yield* testedVersions(checkoutRoot);
    const outcome = yield* releaseCheckedCommit(
      resolved,
      adapter,
      commit,
      tested === undefined ? {} : { tested }
    );
    return { pkg: resolved, outcome } satisfies PackageOutcome;
  });
}

/** This module, which runs one package's attempt when Node runs it as a program. */
const ATTEMPT_PROGRAM = fileURLToPath(new URL("./release-attempt.ts", import.meta.url));

/** The program and arguments that run a package's attempt and write its report to `reportFile`. */
export type AttemptCommand = (
  pkg: WorkspacePackage,
  commit: string,
  reportFile: string
) => readonly [string, ...string[]];

/**
 * The command that runs a package's attempt as this module's program:
 * `release-attempt.ts <checkout root> <package directory> <commit> <report file>`.
 *
 * @param checkoutRoot - The checkout of the checked commit.
 * @param nodeOptions - The child's Node options; those this process was started with unless given,
 *   such as the `release` script's `--import` of its resolver.
 * @returns The command.
 */
export function attemptCommand(
  checkoutRoot: string,
  nodeOptions: readonly string[] = process.execArgv
): AttemptCommand {
  return (pkg, commit, reportFile) => [
    process.execPath,
    ...nodeOptions,
    ATTEMPT_PROGRAM,
    checkoutRoot,
    pkg.directory,
    commit,
    reportFile,
  ];
}

/** What an attempt's program is asked to do: which package to attempt, and where to report. */
type AttemptRequest = {
  /** The checkout of the checked commit. */
  readonly checkoutRoot: string;
  /** The package directory, relative to the checkout root, with forward slashes. */
  readonly directory: string;
  /** The checked commit. */
  readonly commit: string;
  /** Where to write the report. */
  readonly reportFile: string;
};

/** Parses the program's arguments, the ones `attemptCommand` passes. */
function parseAttemptRequest(argv: readonly string[]): Effect.Effect<AttemptRequest, ReleaseError> {
  const [checkoutRoot, directory, commit, reportFile] = argv;
  if (
    argv.length === 4 &&
    checkoutRoot !== undefined &&
    directory !== undefined &&
    commit !== undefined &&
    reportFile !== undefined
  ) {
    return Effect.succeed({ checkoutRoot, directory, commit, reportFile });
  }
  return Effect.fail(
    new ReleaseError({
      message: "Usage: release-attempt.ts <checkout root> <package directory> <commit> <report file>",
    })
  );
}

/**
 * What a package's attempt reports to `publish` through its report file: the log line of the
 * engine's outcome and the release it finished, if any, or the attempt's failure with the messages
 * of its causes, outermost first.
 */
const AttemptReport = Schema.Union([
  Schema.TaggedStruct("Finished", { line: Schema.String, released: Schema.optionalKey(FinishedRelease) }),
  Schema.TaggedStruct("Failed", { message: Schema.String, causes: Schema.Array(Schema.String) }),
]);

/** What a package's attempt reports to `publish`. */
type AttemptReport = typeof AttemptReport.Type;

/** A finished attempt's report: its log line and the release it finished, if any. */
export type FinishedAttempt = Extract<AttemptReport, { _tag: "Finished" }>;

/** A report as its file holds it: one JSON document. */
export const AttemptReportJson = Schema.fromJsonString(AttemptReport);

/** The messages of a failure's causes, outermost first, as far as each cause is an `Error`. */
function causeMessages(failure: ReleaseError): string[] {
  const messages: string[] = [];
  let cause = failure.cause;
  while (cause instanceof Error) {
    messages.push(cause.message);
    cause = cause.cause;
  }
  return messages;
}

/**
 * What an attempt reports: the engine's outcome as its log line and the release it finished, if
 * any, or the failure with the messages of its causes.
 *
 * @param result - The attempt's outcome or failure.
 * @returns The report.
 */
export function attemptReport(result: Result.Result<PackageOutcome, ReleaseError>): AttemptReport {
  if (result._tag === "Failure") {
    return { _tag: "Failed", message: result.failure.message, causes: causeMessages(result.failure) };
  }
  const line = outcomeLine(result.success);
  const released = finishedRelease(result.success);
  return released === undefined ? { _tag: "Finished", line } : { _tag: "Finished", line, released };
}

/** A failed attempt's report as the error `publish` keeps, its causes nested outermost first. */
function reportedFailure(report: Extract<AttemptReport, { _tag: "Failed" }>): ReleaseError {
  const cause = report.causes.reduceRight<Error | undefined>(
    (inner, message) => new Error(message, inner === undefined ? {} : { cause: inner }),
    undefined
  );
  return new ReleaseError(
    cause === undefined ? { message: report.message } : { message: report.message, cause }
  );
}

/**
 * Reads the report an attempt wrote to `reportFile`: the finished attempt, or the attempt's
 * failure with its causes, or none when the attempt wrote no report. Fails when the file does not
 * read as a report.
 */
export function readAttemptReport(
  reportFile: string
): Effect.Effect<Option.Option<Result.Result<FinishedAttempt, ReleaseError>>, ReleaseError> {
  return Effect.gen(function* () {
    if (!existsSync(reportFile)) return Option.none();
    const text = yield* Effect.try({
      try: () => readFileSync(reportFile, "utf8"),
      catch: releaseError(`Could not read ${reportFile}`),
    });
    const report = yield* Schema.decodeEffect(AttemptReportJson)(text).pipe(
      Effect.mapError(releaseError("Its attempt's report does not read"))
    );
    return Option.some(
      report._tag === "Finished" ? Result.succeed(report) : Result.fail(reportedFailure(report))
    );
  });
}

/**
 * Runs one package's attempt and writes its report to `reportFile`, through a file beside it that
 * it then renames, so `publish` never reads half a report. It fails only when it cannot write the
 * report.
 */
function attemptToReport(request: AttemptRequest): Effect.Effect<void, ReleaseError> {
  return Effect.gen(function* () {
    const attempt = Effect.gen(function* () {
      const pkg = yield* readWorkspacePackage(request.checkoutRoot, request.directory);
      return yield* attemptPackage(request.checkoutRoot, pkg, request.commit);
    });
    const report = attemptReport(yield* Effect.result(attempt));
    const text = yield* Schema.encodeEffect(AttemptReportJson)(report).pipe(
      Effect.mapError(releaseError("The attempt's report does not encode"))
    );
    const partial = `${request.reportFile}.partial`;
    yield* Effect.try({
      try: () => {
        writeFileSync(partial, text);
        renameSync(partial, request.reportFile);
      },
      catch: releaseError(`Could not write ${request.reportFile}`),
    });
  });
}

if (import.meta.main) {
  parseAttemptRequest(process.argv.slice(2)).pipe(Effect.flatMap(attemptToReport), NodeRuntime.runMain);
}
