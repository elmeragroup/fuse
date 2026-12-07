/**
 * Announces the release a Publish Release run published in Slack: stable releases in
 * SLACK_RELEASES_CHANNEL and canaries in SLACK_CANARY_CHANNEL. It runs in the notify job, one at
 * a time per release, after the publish job found the release (`find-release.ts`).
 *
 * An unset SLACK_BOT_TOKEN or channel variable skips the announcement with a notice, so publishing
 * can go live before Slack is set up. A release the channel already announces is not posted again:
 * delete its message, then re-run the job, to post it again.
 *
 * Usage: RELEASE=<release JSON> RELEASE_PACKAGE=<package JSON> SLACK_BOT_TOKEN=<token>
 * node announce-release.ts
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
import * as IsolatedNotes from "./isolated-notes.ts";
import { announce, PostUnconfirmed } from "./release-announcement.ts";
import { ReleaseJson, tagOf } from "./release-record.ts";
import { ReleasedPackageJson } from "./released-package.ts";
import * as SlackWebApi from "./slack-web-api.ts";

/** The variable that names each release channel's Slack channel. */
const CHANNEL_VARIABLES = { Stable: "SLACK_RELEASES_CHANNEL", Canary: "SLACK_CANARY_CHANNEL" } as const;

/** A channel variable, parsed: a channel, or none while it is unset or empty. */
const channelSetting = Effect.fnUntraced(function* (name: string) {
  const setting = yield* Config.String(name).pipe(Config.withDefault(""));
  return yield* Effect.fromResult(parseChannelSetting(name, setting));
});

/** The job's settings, from its environment and the Actions defaults. */
const settings = Effect.gen(function* () {
  const release = yield* Config.schema(ReleaseJson, "RELEASE");
  const pkg = yield* Config.schema(ReleasedPackageJson, "RELEASE_PACKAGE");
  const server = yield* baseUrlSetting("GITHUB_SERVER_URL");
  const { owner, name } = yield* repositorySetting("GITHUB_REPOSITORY");
  const channels = {
    Stable: yield* channelSetting(CHANNEL_VARIABLES.Stable),
    Canary: yield* channelSetting(CHANNEL_VARIABLES.Canary),
  };
  // An empty secret is how Actions passes one that is not set.
  const token = yield* Config.schema(Schema.Redacted(Schema.NonEmptyString), "SLACK_BOT_TOKEN").pipe(
    Config.option,
    Config.orElse(() => Config.succeed(Option.none()))
  );
  return { release, pkg, repository: under(server, [owner, name]), channels, token };
});

const main = Effect.gen(function* () {
  const { release, pkg, repository, channels, token } = yield* settings;
  const tag = tagOf(release);
  if (Option.isNone(token)) {
    yield* annotate("notice", "The SLACK_BOT_TOKEN secret is not set, so the release is not announced.");
    return;
  }
  const outcome = yield* announce(release, { package: pkg, repository, channels }).pipe(
    Effect.provide([SlackWebApi.layer(token.value), GitChangelog.layer(pkg)])
  );
  yield* Match.valueTags(outcome, {
    Unrouted: () =>
      annotate(
        "notice",
        `The ${CHANNEL_VARIABLES[release._tag]} variable is not set, so the ${release._tag === "Stable" ? "stable" : "canary"} release is not announced.`
      ),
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
