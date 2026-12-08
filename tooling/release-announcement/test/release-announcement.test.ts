import { assert, describe, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import * as Announcement from "../src/announcement.ts";
import type { ChatPostMessage, SlackChannelId } from "../src/announcement.ts";
import {
  announce,
  ChangelogSource,
  GitReadFailed,
  NotesRenderer,
  SlackChannel,
} from "../src/release-announcement.ts";
import { versionNotes } from "../src/release-notes.ts";
import type { Changelog } from "../src/render-protocol.ts";
import { changelog, commit, releasesChannel, repository, stableRelease } from "./fixtures.ts";

// Unit under test: the ReleaseAnnouncement application service's `announce`, through its ports.
// Oracles: the message a release whose notes cannot be shown carries, and the history window an
// announcement is looked for in. These are the policies the CLI suites cannot reach: Slack's
// message times are the stand-in's own clock there. The CLI suites cover confirming the record,
// posting, re-runs, lost answers and Slack's failures.

/** One commit of a scratch history: its changelog and subject. */
type CommitFixture = {
  readonly changelog: string | undefined;
  readonly subject: string;
};

/** A git history of the given commits; any other commit is missing from the clone. */
function changelogLayer(commits: ReadonlyMap<string, CommitFixture>) {
  const find = (asked: string): Effect.Effect<CommitFixture, GitReadFailed> => {
    const found = commits.get(asked);
    return found === undefined
      ? Effect.fail(new GitReadFailed({ message: `git could not read ${asked}` }))
      : Effect.succeed(found);
  };
  return Layer.succeed(
    ChangelogSource,
    ChangelogSource.of({
      changelog: (asked, limit) =>
        find(asked).pipe(
          Effect.map(({ changelog: text }) =>
            Option.map(Option.fromNullishOr(text), (whole): Changelog =>
              whole.length > limit
                ? { _tag: "Prefix", text: whole.slice(0, limit) }
                : { _tag: "Whole", text: whole }
            )
          )
        ),
      subject: (asked) => find(asked).pipe(Effect.map(({ subject }) => subject)),
    })
  );
}

/** The notes renderer, in this process and without a time limit. */
const inProcessNotes = Layer.succeed(
  NotesRenderer,
  NotesRenderer.of({ render: (changelog, version) => Effect.sync(() => versionNotes(changelog, version)) })
);

/** A message the channel holds, and when it was posted. */
type HeldMessage = {
  readonly ts: string;
  readonly postedAt: DateTime.Utc;
  readonly payload: ChatPostMessage;
};

/**
 * An in-memory Slack channel holding messages posted at given times. It answers the history from
 * the messages posted after the asked time, and stores what is posted to it.
 */
class FakeSlack {
  readonly held: HeldMessage[] = [];

  /**
   * Seeds a message posted at `postedAt`.
   *
   * @param payload - What was posted.
   * @param postedAt - When.
   */
  hold(payload: ChatPostMessage, postedAt: DateTime.Utc): void {
    this.held.push({ ts: `${String(this.held.length + 1)}.000100`, postedAt, payload });
  }

  readonly layer = Layer.sync(SlackChannel, () =>
    SlackChannel.of({
      findAnnouncement: (channel: SlackChannelId, asked, postedAfter) =>
        Effect.succeed(
          Option.map(
            Option.fromNullishOr(
              this.held.find(
                (message) =>
                  message.payload.channel === channel &&
                  DateTime.isGreaterThan(message.postedAt, postedAfter) &&
                  message.payload.metadata.event_payload.tag === asked
              )
            ),
            ({ ts }) => ({ ts })
          )
        ),
      post: (payload) =>
        Effect.sync(() => {
          this.hold(payload, DateTime.makeUnsafe("2026-11-06T12:05:00Z"));
          return { ts: this.held.at(-1)?.ts ?? "" };
        }),
    })
  );
}

const settings = {
  repository,
  channel: releasesChannel,
} as const;

const history = new Map<string, CommitFixture>([[commit, { changelog, subject: "Version Packages (#460)" }]]);

describe("announcing a release", () => {
  const release = stableRelease("0.2.0", commit);
  const run = (slack: FakeSlack, notes = inProcessNotes) =>
    announce(release, settings).pipe(Effect.provide([slack.layer, changelogLayer(history), notes]));

  it.effect("posts the release with its notes linked when the renderer could not show them", () =>
    Effect.gen(function* () {
      // The isolated renderer answers over-budget for a process it stopped (isolated-notes.test.ts);
      // this renderer answers so at once, so the post's fallback does not wait on a parser.
      const stopped = Layer.succeed(
        NotesRenderer,
        NotesRenderer.of({ render: () => Effect.succeed({ _tag: "Unreadable", cause: "over-budget" }) })
      );
      const slack = new FakeSlack();
      assert.strictEqual((yield* run(slack, stopped))._tag, "Posted");
      const posted = slack.held.at(-1)?.payload;
      assert.deepStrictEqual(posted?.blocks, [
        { type: "header", text: { type: "plain_text", text: "@elmeragroup/fuse 0.2.0" } },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text:
              "The notes for 0.2.0 could not be shown here. " +
              `<https://github.com/elmeragroup/fuse/blob/${commit}/packages/fuse/CHANGELOG.md#020|Read them in the changelog>.`,
            verbatim: true,
          },
        },
        {
          type: "context",
          elements: [
            {
              type: "mrkdwn",
              text:
                "<https://github.com/elmeragroup/fuse/releases/tag/%40elmeragroup/fuse%40v0.2.0|GitHub release> · " +
                "<https://www.npmjs.com/package/@elmeragroup/fuse/v/0.2.0|npm>",
              verbatim: true,
            },
          ],
        },
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "`pnpm add @elmeragroup/fuse@0.2.0`", verbatim: true }],
        },
      ]);
    })
  );

  it.effect(
    "counts only messages from an hour before the publication, so an older receipt does not hide it",
    () =>
      Effect.gen(function* () {
        const slack = new FakeSlack();
        const payload = Announcement.postMessage(release, { text: "", blocks: [] }, releasesChannel);
        // The release was published at 12:00; 10:59 is outside the check's hour of skew, 11:01 inside.
        slack.hold(payload, DateTime.makeUnsafe("2026-11-06T10:59:00Z"));
        assert.strictEqual((yield* run(slack))._tag, "Posted");
        const skewed = new FakeSlack();
        skewed.hold(payload, DateTime.makeUnsafe("2026-11-06T11:01:00Z"));
        assert.strictEqual((yield* run(skewed))._tag, "AlreadyAnnounced");
      })
  );
});
