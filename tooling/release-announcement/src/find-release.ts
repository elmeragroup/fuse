/**
 * Finds the release a Publish Release run published, for the notify job. It runs in the publish
 * job right after the engine, inside the `npm-release` concurrency group
 * (`ReleaseAnnouncement.findPublished` explains the candidates).
 *
 * It writes `tag`, the record tag, and `release`, the release as JSON, to GITHUB_OUTPUT, or
 * nothing when no candidate is published. Any failure, including a GitHub answer other than the
 * record or 404, fails the step, which the workflow lets fail without failing the publication.
 *
 * Usage: SOURCE_COMMIT=<sha> RECORD_TAG=<tag or empty> RELEASE_PACKAGE=<package JSON>
 * GH_TOKEN=<token> node find-release.ts
 *
 * RELEASE_PACKAGE is what `pnpm release package` printed; a version commit's stable candidate is
 * the version in that package's manifest.
 *
 * The candidates it looks up are the tags `v<version>` and `canary-<commit>`, which name no
 * package. They hold while the release CLI releases one package per repository. #1385 puts the
 * package in the tag; this lookup and `RecordTag` in `release-record.ts` change with it.
 */

import { NodeCrypto, NodeHttpClient, NodeServices } from "@effect/platform-node";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import * as GitChangelog from "./git-changelog.ts";
import { annotate, runStep, setOutputs } from "./github-actions.ts";
import * as GitHubReleases from "./github-releases.ts";
import { findPublished, Trigger } from "./release-announcement.ts";
import { CommitSha, RecordTag, ReleaseJson, tagOf } from "./release-record.ts";
import { ReleasedPackageJson } from "./released-package.ts";

/** Neither or both of SOURCE_COMMIT and RECORD_TAG is set. */
class InvalidTrigger extends Schema.TaggedError<InvalidTrigger>()("InvalidTrigger", {
  message: Schema.String,
}) {}

/** The run's trigger: RECORD_TAG on the retry path, SOURCE_COMMIT on the publish path. */
const trigger = Effect.gen(function* () {
  const recordTag = yield* Config.String("RECORD_TAG").pipe(Config.withDefault(""));
  const sourceCommit = yield* Config.String("SOURCE_COMMIT").pipe(Config.withDefault(""));
  if (recordTag !== "" && sourceCommit !== "") {
    return yield* new InvalidTrigger({ message: "Set SOURCE_COMMIT or RECORD_TAG, not both" });
  }
  if (recordTag !== "") {
    return Trigger.Retry({ tag: yield* Config.schema(RecordTag, "RECORD_TAG") });
  }
  if (sourceCommit !== "") {
    return Trigger.Publish({ commit: yield* Config.schema(CommitSha, "SOURCE_COMMIT") });
  }
  return yield* new InvalidTrigger({ message: "Set SOURCE_COMMIT or RECORD_TAG" });
});

const main = Effect.gen(function* () {
  const pkg = yield* Config.schema(ReleasedPackageJson, "RELEASE_PACKAGE");
  const found = yield* findPublished(yield* trigger).pipe(Effect.provide(GitChangelog.layer(pkg)));
  if (Option.isNone(found)) {
    yield* annotate("notice", "This run published no release, so there is nothing to announce.");
    return;
  }
  const release = found.value;
  const tag = tagOf(release);
  const json = yield* Schema.encodeEffect(ReleaseJson)(release);
  yield* setOutputs([
    ["tag", tag],
    ["release", json],
  ]);
  yield* Effect.logInfo(`This run published ${tag}.`);
});

runStep(
  main.pipe(
    Effect.provide(
      GitHubReleases.layer.pipe(
        Layer.provideMerge(
          Layer.mergeAll(NodeServices.layer, NodeCrypto.layerSecureRandom, NodeHttpClient.layerUndici)
        )
      )
    )
  )
);
