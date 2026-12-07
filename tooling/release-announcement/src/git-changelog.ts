/**
 * The released package's history read from the checkout's git: its changelog, its version and the
 * subject of a release commit. git runs in the working directory, which the workflow
 * checks out with its full history so a retried record's commit is present.
 */

import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { ChangelogSource, GitReadFailed } from "./release-announcement.ts";
import { oneLine, StableVersion } from "./release-record.ts";
import type { CommitSha } from "./release-record.ts";
import { changelogPath, manifestPath } from "./released-package.ts";
import type { ReleasedPackage } from "./released-package.ts";
import type { Changelog } from "./render-protocol.ts";

const Manifest = Schema.fromJsonString(Schema.Struct({ version: StableVersion }));

/**
 * Reads the release history of `pkg` with the `git` on `PATH`.
 *
 * @param pkg - The released package, whose directory holds the changelog and manifest.
 * @returns The layer.
 */
export const layer = (pkg: ReleasedPackage) =>
  Layer.effect(
    ChangelogSource,
    Effect.gen(function* () {
      const changelogFile = changelogPath(pkg);
      const manifestFile = manifestPath(pkg);
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;

      /**
       * Runs git and reads at most `limit` bytes of its output: all of it, or the prefix the limit
       * cuts. Output past the limit is not read: closing the scope kills git, so a changelog of any
       * size costs at most `limit` bytes of memory. A run whose output fits must exit 0.
       */
      const git = (args: readonly string[], limit: number) =>
        Effect.scoped(
          Effect.gen(function* () {
            const handle = yield* spawner.spawn(
              ChildProcess.make("git", args, { stdin: "ignore", forceKillAfter: Duration.seconds(2) })
            );
            const stderr = yield* handle.stderr.pipe(Stream.decodeText(), Stream.mkString, Effect.forkScoped);
            // Each chunk with the bytes read up to its end. The read stops after the chunk that
            // passes the limit, so the scope's end kills git rather than read the rest.
            const chunks = yield* handle.stdout.pipe(
              Stream.mapAccum(
                () => 0,
                (total, chunk) => [total + chunk.length, [{ chunk, end: total + chunk.length }]] as const
              ),
              Stream.takeUntil(({ end }) => end > limit),
              Stream.runCollect
            );
            const size = chunks.at(-1)?.end ?? 0;
            // UTF-8, with a replacement character for a sequence the limit cut in two.
            const text = yield* Stream.fromIterable(
              chunks.map(({ chunk, end }) =>
                end > limit ? chunk.subarray(0, chunk.length - (end - limit)) : chunk
              )
            ).pipe(Stream.decodeText(), Stream.mkString);
            if (size > limit) return { _tag: "Prefix", text } satisfies Changelog;
            const exitCode = yield* handle.exitCode;
            if (exitCode !== 0) {
              const message = (yield* Fiber.join(stderr)).trim();
              return yield* new GitReadFailed({
                message: `git ${args.join(" ")} failed${message === "" ? ` (exit ${String(exitCode)})` : `: ${message}`}`,
              });
            }
            return { _tag: "Whole", text } satisfies Changelog;
          })
        ).pipe(
          Effect.catchTag("PlatformError", (error) =>
            Effect.fail(
              new GitReadFailed({ message: `git ${args.join(" ")} could not run: ${error.message}` })
            )
          )
        );

      /** A short output, such as a subject or a manifest, read in full. */
      const text = Effect.fnUntraced(function* (args: readonly string[]) {
        const output = yield* git(args, SHORT_OUTPUT_LIMIT);
        if (output._tag === "Prefix") {
          return yield* new GitReadFailed({ message: `git ${args.join(" ")} wrote more than expected` });
        }
        return output.text;
      });

      const changelog = Effect.fn("GitChangelog.changelog")(function* (commit: CommitSha, limit: number) {
        yield* Effect.annotateCurrentSpan({ commit });
        const listed = yield* text(["ls-tree", "--name-only", commit, "--", changelogFile]);
        if (listed.trim() === "") return Option.none();
        return Option.some(yield* git(["show", `${commit}:${changelogFile}`], limit));
      });

      const subject = Effect.fn("GitChangelog.subject")(function* (commit: CommitSha) {
        yield* Effect.annotateCurrentSpan({ commit });
        return (yield* text(["log", "-1", "--format=%s", commit])).trim();
      });

      const packageVersion = Effect.fn("GitChangelog.packageVersion")(function* (commit: CommitSha) {
        yield* Effect.annotateCurrentSpan({ commit });
        const manifest = yield* text(["show", `${commit}:${manifestFile}`]);
        const decoded = yield* Schema.decodeEffect(Manifest)(manifest).pipe(
          Effect.mapError(
            (error) =>
              new GitReadFailed({
                message: `${manifestFile} at ${commit} names no stable version: ${oneLine(error)}`,
              })
          )
        );
        return decoded.version;
      });

      return ChangelogSource.of({ changelog, subject, packageVersion });
    })
  );

/** Subjects and manifests are a few hundred bytes; a megabyte means git read something else. */
const SHORT_OUTPUT_LIMIT = 1024 * 1024;
