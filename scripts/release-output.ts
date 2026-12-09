import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { appendFileSync } from "node:fs";
import { relative } from "node:path";

import type { ReleaseError, ReleaseOutcome, ReleasePackage } from "@elmeragroup/internal/release";

import { releaseError } from "./release-package.ts";

/** What the engine did for one package: the package it was asked to release and its outcome. */
export type PackageOutcome = { readonly pkg: ReleasePackage; readonly outcome: ReleaseOutcome };

/**
 * A finished release as the publish workflow hands it to the notify job: the engine's record tag,
 * exactly as the record lives, the package, and the engine's channel, version and commit.
 */
export const FinishedRelease = Schema.Struct({
  tag: Schema.String,
  package: Schema.Struct({ name: Schema.String, directory: Schema.String }),
  intent: Schema.Struct({
    channel: Schema.Literals(["stable", "canary"]),
    version: Schema.String,
    commit: Schema.String,
  }),
});

/** A finished release as the publish workflow hands it to the notify job. */
export type FinishedRelease = typeof FinishedRelease.Type;

/**
 * The entry of a package's outcome in the `published` output, if it finished a release: the
 * record this call published, or the one an earlier call finished (`already-released`), which a
 * re-run hands on so its announcement can still be posted. Slack's history keeps that from being
 * posted twice. A planned or superseded skip finished nothing. The tag is the engine's, scoped for
 * a new record and legacy when a retry finished a legacy one.
 *
 * @param packageOutcome - A package and the engine's outcome for it.
 * @returns The entry, or undefined when the outcome finished nothing.
 */
export function finishedRelease({ pkg, outcome }: PackageOutcome): FinishedRelease | undefined {
  const record =
    outcome._tag === "Published"
      ? outcome
      : outcome.reason === "already-released"
        ? outcome.record
        : undefined;
  if (record === undefined) return undefined;
  const { channel, version, commit } = record.intent;
  // The package's directory relative to its checkout root, with forward slashes.
  const directory = relative(pkg.checkoutRoot, pkg.packageDirectory).replaceAll("\\", "/");
  return {
    tag: record.tag,
    package: { name: pkg.packageName, directory },
    intent: { channel, version, commit },
  };
}

/** One log line for an outcome. */
export function outcomeLine({ pkg, outcome }: PackageOutcome): string {
  if (outcome._tag === "Published") {
    return `Published ${outcome.tag} (${outcome.packageName} ${outcome.intent.version})`;
  }
  const record = outcome.record === undefined ? "" : ` (record ${outcome.record.tag})`;
  return `Skipped ${pkg.packageName}: ${outcome.reason}${record}`;
}

/** The `published` output's value: every finished release, in the order the packages released. */
const PublishedOutput = Schema.fromJsonString(Schema.Array(FinishedRelease));

/**
 * Appends the `published` output to the step's `GITHUB_OUTPUT` file when the variable is set, so
 * the notify job reads the releases from the engine rather than guessing their tags. A run that
 * finished nothing writes `[]`. `publish` writes it again after every attempt, and the last line
 * counts: the runner reads the file after the step even when it is cancelled or times out
 * (actions/runner `src/Runner.Worker/ActionRunner.cs`, `ProcessFiles` in a `finally`), sets each
 * line's output in file order (`src/Runner.Worker/FileCommandManager.cs`, `SetOutputFileCommand`),
 * and a later value replaces an earlier one of the same name (`src/Runner.Worker/StepsContext.cs`,
 * `SetOutput`, `outputs[outputName] = ...`).
 */
export function writePublished(released: readonly FinishedRelease[]): Effect.Effect<void, ReleaseError> {
  return Effect.gen(function* () {
    const outputFile = yield* Config.String("GITHUB_OUTPUT").pipe(
      Config.withDefault(""),
      Effect.mapError(releaseError("GITHUB_OUTPUT is unreadable"))
    );
    if (outputFile === "") return;
    const value = yield* Schema.encodeEffect(PublishedOutput)(released).pipe(
      Effect.mapError(releaseError("The published output does not encode"))
    );
    const line = `published=${value}\n`;
    yield* Effect.try({
      try: () => appendFileSync(outputFile, line),
      catch: releaseError(`Could not write ${outputFile}`),
    });
  });
}
