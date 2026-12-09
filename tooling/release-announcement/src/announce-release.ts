/**
 * Announces one release the engine finished in Slack: stable releases in SLACK_RELEASES_CHANNEL
 * and canaries in SLACK_CANARY_CHANNEL. It runs as one job of the notify matrix, one job per entry
 * of the publish job's `published` output and one at a time per record tag. `RELEASE` is the
 * entry: the engine's record tag, the package and the engine's intent.
 *
 * It routes the release by the entry's channel first. An unset channel variable or SLACK_BOT_TOKEN
 * skips the announcement with a notice, before GitHub is asked anything, so publishing can go live
 * before Slack is set up. Then it asks GitHub whether the record under that exact tag is
 * published, and takes its page and publication time. A record GitHub does not hold as published
 * fails this job alone, which can be re-run without publishing again. A release the channel
 * already announces is not posted again: delete its message, then re-run the job, to post it
 * again.
 *
 * Usage: RELEASE=<entry JSON> GH_TOKEN=<token> SLACK_BOT_TOKEN=<token> node announce-release.ts
 */

import { NodeHttpClient, NodeServices } from "@effect/platform-node";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { baseUrlSetting, repositorySetting, under } from "./addresses.ts";
import { parseChannelSetting } from "./announcement.ts";
import * as GitChangelog from "./git-changelog.ts";
import { annotate, runStep } from "./github-actions.ts";
import * as GitHubReleases from "./github-releases.ts";
import * as IsolatedNotes from "./isolated-notes.ts";
import { announce, findPublished, PostUnconfirmed } from "./release-announcement.ts";
import { FinishedReleaseJson } from "./release-record.ts";
import * as SlackWebApi from "./slack-web-api.ts";

/** The variable that names each release channel's Slack channel. */
const CHANNEL_VARIABLES = { stable: "SLACK_RELEASES_CHANNEL", canary: "SLACK_CANARY_CHANNEL" } as const;

/** A channel variable, parsed: a channel, or none while it is unset or empty. */
const channelSetting = Effect.fnUntraced(function* (name: string) {
  const setting = yield* Config.String(name).pipe(Config.withDefault(""));
  return yield* Effect.fromResult(parseChannelSetting(name, setting));
});

/** The job's settings, from its environment and the Actions defaults. */
const settings = Effect.gen(function* () {
  const finished = yield* Config.schema(FinishedReleaseJson, "RELEASE");
  const server = yield* baseUrlSetting("GITHUB_SERVER_URL");
  const { owner, name } = yield* repositorySetting("GITHUB_REPOSITORY");
  const channel = yield* channelSetting(CHANNEL_VARIABLES[finished.intent.channel]);
  // An empty secret is how Actions passes one that is not set.
  const token = yield* Config.schema(Schema.Redacted(Schema.NonEmptyString), "SLACK_BOT_TOKEN").pipe(
    Config.option,
    Config.orElse(() => Config.succeed(Option.none()))
  );
  return { finished, repository: under(server, [owner, name]), channel, token };
});

const main = Effect.gen(function* () {
  const { finished, repository, channel, token } = yield* settings;
  const { tag, intent } = finished;
  if (Option.isNone(channel)) {
    yield* annotate(
      "notice",
      `The ${CHANNEL_VARIABLES[intent.channel]} variable is not set, so the ${intent.channel} release is not announced.`
    );
    return;
  }
  if (Option.isNone(token)) {
    yield* annotate("notice", "The SLACK_BOT_TOKEN secret is not set, so the release is not announced.");
    return;
  }
  const release = yield* findPublished(finished).pipe(Effect.provide(GitHubReleases.layer));
  const outcome = yield* announce(release, { repository, channel: channel.value }).pipe(
    Effect.provide([SlackWebApi.layer(token.value), GitChangelog.layer(release.package)])
  );
  yield* Match.valueTags(outcome, {
    AlreadyAnnounced: ({ channel, message }) =>
      annotate(
        "notice",
        `${tag} is already announced in Slack (${channel}, message ${message.ts}). Delete that message, then re-run this job to post it again.`
      ),
    Posted: ({ channel, message }) =>
      annotate("notice", `Announced ${tag} in Slack (${channel}, message ${message.ts}).`),
  });
});

runStep(
  main.pipe(
    Effect.catchTag("PostUnconfirmed", (error) =>
      Effect.fail(
        new PostUnconfirmed({
          message: `${error.message}. Re-run this job: it checks the channel's history first and posts only if the first post did not land.`,
        })
      )
    ),
    Effect.provide(
      IsolatedNotes.layer.pipe(
        Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeHttpClient.layerUndici))
      )
    )
  )
);
