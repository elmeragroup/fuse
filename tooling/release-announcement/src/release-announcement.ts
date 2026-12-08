/**
 * The release announcement: confirming that a release the engine finished is published, then
 * announcing it in Slack exactly once.
 *
 * Both operations run in one notify job of publish-release.yml, one job per release and one at a
 * time per release. `findPublished` asks GitHub only whether the record under the engine's exact
 * tag is published, and takes the record's page and publication time; what was released is the
 * engine's intent. `announce` uses Slack's history as the delivery receipt: it posts only when the
 * channel holds no message carrying the release's receipt, and posts once, without retrying, so a
 * lost response is settled by the next run's history check rather than by a second post.
 */

import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import * as Announcement from "./announcement.ts";
import type { ChatPostMessage, SlackChannelId } from "./announcement.ts";
import { confirmed } from "./release-record.ts";
import type {
  CommitSha,
  FinishedRelease,
  PublishedRecord,
  RecordTag,
  Release,
  StableVersion,
} from "./release-record.ts";
import { READ_LIMIT } from "./render-protocol.ts";
import type { Changelog, VersionNotes } from "./render-protocol.ts";

/** GitHub could not be asked about a record, or answered with neither the record nor 404. */
export class RecordsUnavailable extends Schema.TaggedError<RecordsUnavailable>()("RecordsUnavailable", {
  message: Schema.String,
}) {}

/** The published records the engine keeps, by tag. */
export class ReleaseRecords extends Context.Service<
  ReleaseRecords,
  {
    /**
     * The published record under `tag`: its page and publication time. A draft record, as the
     * engine leaves one it has not finished, and a missing one are none alike.
     */
    readonly published: (tag: RecordTag) => Effect.Effect<Option.Option<PublishedRecord>, RecordsUnavailable>;
  }
>()("@elmeragroup/release-announcement/ReleaseRecords") {}

/** git could not read what a commit holds, such as for a commit missing from the clone. */
export class GitReadFailed extends Schema.TaggedError<GitReadFailed>()("GitReadFailed", {
  message: Schema.String,
}) {}

/** The released package's history in git: its changelog and the commit's subject. */
export class ChangelogSource extends Context.Service<
  ChangelogSource,
  {
    /**
     * The package changelog at `commit`, reading at most `limit` bytes of it, or none when the
     * commit has no changelog.
     */
    readonly changelog: (
      commit: CommitSha,
      limit: number
    ) => Effect.Effect<Option.Option<Changelog>, GitReadFailed>;

    /** The commit's subject line. */
    readonly subject: (commit: CommitSha) => Effect.Effect<string, GitReadFailed>;
  }
>()("@elmeragroup/release-announcement/ChangelogSource") {}

/**
 * Reads a version's notes from the changelog and renders them. It never fails: notes it cannot
 * read or render, in time or at all, are `Unreadable`, which the announcement links instead.
 */
export class NotesRenderer extends Context.Service<
  NotesRenderer,
  {
    /** The notes of `version` in `changelog`. */
    readonly render: (changelog: Changelog, version: StableVersion) => Effect.Effect<VersionNotes>;
  }
>()("@elmeragroup/release-announcement/NotesRenderer") {}

/** Slack answered a call with an error, such as `not_in_channel` or `missing_scope`. */
export class SlackRefused extends Schema.TaggedError<SlackRefused>()("SlackRefused", {
  message: Schema.String,
}) {}

/** Slack could not be reached, or sent an answer that does not read as one. */
export class SlackUnavailable extends Schema.TaggedError<SlackUnavailable>()("SlackUnavailable", {
  message: Schema.String,
}) {}

/**
 * The history check could not read all of the channel's history since the release was published,
 * so an earlier announcement cannot be ruled out: the channel holds more messages than the check
 * reads, Slack said more follows without a cursor to read it with, or Slack hides older messages
 * past a free workspace's history limit.
 */
export class HistoryUnchecked extends Schema.TaggedError<HistoryUnchecked>()("HistoryUnchecked", {
  message: Schema.String,
}) {}

/**
 * A post was sent and no answer confirmed or refused it, so Slack may hold it. The next run's
 * history check settles whether it landed.
 */
export class PostUnconfirmed extends Schema.TaggedError<PostUnconfirmed>()("PostUnconfirmed", {
  message: Schema.String,
}) {}

/** A message Slack holds, by its timestamp ID. */
type SlackMessage = { readonly ts: string };

/** A Slack channel the announcement reads and posts to. */
export class SlackChannel extends Context.Service<
  SlackChannel,
  {
    /**
     * The message in `channel` posted after `postedAfter` that carries `tag`'s receipt, if any.
     * It fails rather than answer none when it cannot read far enough to be sure.
     */
    readonly findAnnouncement: (
      channel: SlackChannelId,
      tag: RecordTag,
      postedAfter: DateTime.Utc
    ) => Effect.Effect<Option.Option<SlackMessage>, SlackRefused | SlackUnavailable | HistoryUnchecked>;

    /** Posts a message once. A post whose answer is lost fails with `PostUnconfirmed`. */
    readonly post: (message: ChatPostMessage) => Effect.Effect<SlackMessage, SlackRefused | PostUnconfirmed>;
  }
>()("@elmeragroup/release-announcement/SlackChannel") {}

/** The engine finished a release, but GitHub holds its record as a draft or not at all. */
export class UnpublishedRecord extends Schema.TaggedError<UnpublishedRecord>()("UnpublishedRecord", {
  message: Schema.String,
}) {}

/**
 * Confirms that GitHub publishes the record of a release the engine finished, reading exactly the
 * tag the engine reported and guessing no other.
 *
 * @param finished - The engine's tag and intent for the release.
 * @returns The release, or `UnpublishedRecord` when GitHub does not hold the record as published.
 */
export const findPublished = Effect.fn("ReleaseAnnouncement.findPublished")(function* (
  finished: FinishedRelease
) {
  const record = yield* (yield* ReleaseRecords).published(finished.tag);
  if (Option.isNone(record)) {
    return yield* new UnpublishedRecord({
      message: `The engine finished ${finished.tag}, but GitHub does not hold its record as a published release`,
    });
  }
  return confirmed(finished, record.value);
});

/**
 * Where a release is announced: the repository its links point into and the Slack channel its
 * release channel posts to.
 */
type AnnouncementSettings = {
  readonly repository: URL;
  readonly channel: SlackChannelId;
};

/** What announcing a release did. */
type Outcome = Data.TaggedEnum<{
  /** The channel already holds the release's announcement, so nothing was posted. */
  AlreadyAnnounced: { readonly channel: SlackChannelId; readonly message: SlackMessage };
  Posted: { readonly channel: SlackChannelId; readonly message: SlackMessage };
}>;

/** Constructors and matchers for `Outcome`. */
const Outcome = Data.taggedEnum<Outcome>();

/**
 * How long before a release's publication its history check starts. An announcement always
 * follows its publication; the hour absorbs clock skew between GitHub and Slack.
 */
const CLOCK_SKEW = { hours: 1 } as const;

/**
 * Announces a release in its Slack channel unless the channel already holds its announcement.
 *
 * It builds the message first, so a release whose notes cannot be read fails before Slack is
 * asked anything; then it checks the channel's history from an hour before the publication, and
 * posts once. Any failure leaves the post unsent, except a post whose answer is lost.
 *
 * @param release - The published release, with its package.
 * @param settings - The repository and the Slack channel.
 * @returns What was done.
 */
export const announce = Effect.fn("ReleaseAnnouncement.announce")(function* (
  release: Release,
  settings: AnnouncementSettings
) {
  const { tag } = release;
  const { channel } = settings;
  yield* Effect.annotateCurrentSpan({ tag });
  const message = yield* messageFor(release, settings.repository);
  yield* Effect.logInfo(`The announcement of ${tag}`, message);
  const slack = yield* SlackChannel;
  const postedAfter = DateTime.subtract(release.publishedAt, CLOCK_SKEW);
  const earlier = yield* slack.findAnnouncement(channel, tag, postedAfter);
  if (Option.isSome(earlier)) return Outcome.AlreadyAnnounced({ channel, message: earlier.value });
  const posted = yield* slack.post(Announcement.postMessage(release, message, channel));
  return Outcome.Posted({ channel, message: posted });
});

/** Builds a release's message, reading its notes or subject from git. */
const messageFor = Effect.fn("ReleaseAnnouncement.messageFor")(function* (release: Release, repository: URL) {
  const source = yield* ChangelogSource;
  return yield* Match.valueTags(release, {
    Stable: Effect.fnUntraced(function* (stable) {
      const changelog = yield* source.changelog(stable.commit, READ_LIMIT);
      const notes: VersionNotes = Option.isNone(changelog)
        ? { _tag: "Missing" }
        : yield* (yield* NotesRenderer).render(changelog.value, stable.version);
      if (notes._tag === "Notes" && notes.extent._tag === "Shortened") {
        yield* Effect.annotateCurrentSpan({ shortenedBy: notes.extent.by });
      }
      if (notes._tag === "Unreadable")
        yield* Effect.logWarning(`The notes of ${stable.version} could not be shown: ${notes.cause}`);
      return Announcement.stable(stable, notes, repository);
    }),
    Canary: (canary) =>
      source
        .subject(canary.commit)
        .pipe(Effect.map((subject) => Announcement.canary(canary, subject, repository))),
  });
});
