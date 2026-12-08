/**
 * A release the release engine (`@elmeragroup/internal/release`) finished, as the announcement
 * reads it. The engine's outcome is the source of truth: the release CLI hands the notify job the
 * record tag exactly as the engine reported it, and the engine's intent (channel, version and
 * commit). The announcement never reads the record's body or rebuilds its tag. GitHub only confirms
 * that the record under that exact tag is published, and supplies its page and publication time.
 *
 * The tag is the engine's to spell, so the announcement holds it to nothing but what the lookup
 * needs to put it into a URL as one path segment (`RecordTag`).
 */

import * as Url from "effect/http/Url";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { ReleasedPackage } from "./released-package.ts";

/** The source of a stable version's pattern: three numbers without leading zeros. */
const SEMVER_CORE = String.raw`(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)`;

/** A full, lower-case git commit SHA. */
export const CommitSha = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[0-9a-f]{40}$/u, { message: "a full commit SHA" })),
  Schema.brand("CommitSha")
);

/** A parsed commit SHA. */
export type CommitSha = typeof CommitSha.Type;

/** A stable version such as `1.2.3`, as Changesets writes it into the package manifest. */
export const StableVersion = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(new RegExp(`^${SEMVER_CORE}$`, "u"), {
      message: "a stable version such as 1.2.3",
    })
  ),
  Schema.brand("StableVersion")
);

/** A parsed stable version. */
export type StableVersion = typeof StableVersion.Type;

/** A canary version such as `1.2.3-canary.4`, as the engine computes it. */
export const CanaryVersion = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(new RegExp(String.raw`^${SEMVER_CORE}-canary\.(?:0|[1-9]\d*)$`, "u"), {
      message: "a canary version such as 1.2.3-canary.4",
    })
  ),
  Schema.brand("CanaryVersion")
);

/** A parsed canary version. */
export type CanaryVersion = typeof CanaryVersion.Type;

/**
 * A record tag, as the engine reported it. The lookup appends it to a URL path percent-encoded, so
 * it needs only to be one segment: not empty, without control characters, and not `.` or `..`,
 * which `encodeURIComponent` leaves as they are and the URL parser would resolve as a step up. It
 * is well-formed Unicode, without a lone surrogate, on which `encodeURIComponent` throws.
 */
export const RecordTag = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(/^(?!\.{1,2}$)[^\p{Cc}]+$/u, {
      message: "a record tag: not empty, without control characters, and not . or ..",
    }),
    Schema.makeFilter((text) => text.isWellFormed(), {
      message: "a record tag of well-formed Unicode, which encodeURIComponent can encode",
    })
  ),
  Schema.brand("RecordTag")
);

/** A parsed record tag. */
export type RecordTag = typeof RecordTag.Type;

/**
 * The engine's intent for a release: its channel, its version, whose grammar the channel sets, and
 * its source commit.
 */
export const Intent = Schema.Union([
  Schema.Struct({ channel: Schema.Literal("stable"), version: StableVersion, commit: CommitSha }),
  Schema.Struct({ channel: Schema.Literal("canary"), version: CanaryVersion, commit: CommitSha }),
]);

/** A parsed intent. */
export type Intent = typeof Intent.Type;

/**
 * A release the engine finished, as the release CLI writes each entry of its `published` output:
 * the record tag exactly as the record lives, the package, and the intent.
 */
export const FinishedRelease = Schema.Struct({ tag: RecordTag, package: ReleasedPackage, intent: Intent });

/** A parsed finished release. */
export type FinishedRelease = typeof FinishedRelease.Type;

/** One notify job's input: a finished release as JSON. */
export const FinishedReleaseJson = Schema.fromJsonString(FinishedRelease);

/**
 * The GitHub page of a release: an https URL of a lower-case host, an optional port and plain path
 * segments, written as the URL parser writes it back, so nothing in it is normalised away before
 * Slack links it. A segment may hold percent-encoded octets, as GitHub writes a scoped tag's `@`
 * (`releases/tag/%40elmeragroup/fuse%40v1.2.0`).
 */
const ReleaseUrl = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(
      /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*(?::\d+)?(?:\/(?:[\w~@-]|%[0-9A-F]{2})(?:[\w.~@-]|%[0-9A-F]{2})*)+$/u,
      {
        message: "an https URL",
      }
    ),
    Schema.makeFilter(
      (text) =>
        Result.match(Url.fromString(text), { onFailure: () => false, onSuccess: (url) => url.href === text }),
      { message: "an https URL as the URL parser writes it" }
    )
  ),
  Schema.brand("ReleaseUrl")
);

/** What GitHub says of a published record: its page and when it was published. */
export const PublishedRecord = Schema.Struct({
  url: ReleaseUrl,
  /** When GitHub published the record, which is when the engine finished the release. */
  publishedAt: Schema.DateTimeUtcFromString,
});

/** A parsed published record. */
export type PublishedRecord = typeof PublishedRecord.Type;

/**
 * What either release holds beside its version: the engine's tag, package and commit, and GitHub's
 * page and publication time for its record.
 */
const announced = { tag: RecordTag, package: ReleasedPackage, commit: CommitSha, ...PublishedRecord.fields };

/** A published stable release. */
export const Stable = Schema.TaggedStruct("Stable", { version: StableVersion, ...announced });

/** A published stable release. */
export type Stable = typeof Stable.Type;

/** A published canary release. */
export const Canary = Schema.TaggedStruct("Canary", { version: CanaryVersion, ...announced });

/** A published canary release. */
export type Canary = typeof Canary.Type;

/** A published release, stable or canary. */
export const Release = Schema.Union([Stable, Canary]);

/** A published release, stable or canary. */
export type Release = typeof Release.Type;

/**
 * The release a finished release's record confirms: the engine's tag, package and intent, with the
 * page and publication time GitHub holds for that tag.
 *
 * @param finished - The tag, package and intent the engine reported.
 * @param record - GitHub's published record under that tag.
 * @returns The release.
 */
export function confirmed(finished: FinishedRelease, record: PublishedRecord): Release {
  const { tag, package: pkg, intent } = finished;
  const { url, publishedAt } = record;
  const fields = { tag, package: pkg, commit: intent.commit, url, publishedAt };
  return intent.channel === "stable"
    ? Stable.make({ ...fields, version: intent.version })
    : Canary.make({ ...fields, version: intent.version });
}

/**
 * A Schema failure as one line naming what was expected and where.
 *
 * @param error - The failure.
 * @returns Its message without line breaks.
 */
export function oneLine(error: Schema.SchemaError): string {
  return error.message.replaceAll(/\s*\n\s*/gu, " ");
}
