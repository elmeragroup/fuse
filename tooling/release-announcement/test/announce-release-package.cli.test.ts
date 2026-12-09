import { assert } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import {
  announceStep as announce,
  fakeGitHub,
  fakeSlack,
  finishedRelease,
  inScratchRepository,
  ScratchRepository,
} from "./cli-harness.ts";
import { fuseEffectPackage } from "./fixtures.ts";

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

// Unit under test: src/announce-release.ts, run as one notify matrix job runs it, for releases of
// two packages from one checkout. Oracles: the engine's outcome as the release CLI writes it to
// `published` (the record tag exactly as the record lives, the package and the intent), GitHub's
// release-by-tag endpoint, which takes the tag percent-encoded as one path segment and answers 404
// for a release it does not publish, GitHub's release object, which marks a draft with `draft` set
// and a null `published_at`, and each package's own changelog at the release commit. The
// message's links for another package are announcement.test.ts's.

inScratchRepository("announcing the releases the engine finished", (it) => {
  it.effect("names fuse-effect and posts its own changelog's notes for its stable release", () =>
    Effect.gen(function* () {
      const repo = yield* ScratchRepository;
      yield* repo.commit("Fuse notes (#1)", Option.some("## 0.3.0\n\n- Fuse's own fix.\n"));
      const sha = yield* repo.commit(
        "Version Packages (#2)",
        Option.some("## 0.3.0\n\n- The Effect renderer's fix.\n"),
        fuseEffectPackage
      );
      const slack = yield* fakeSlack;
      const run = yield* announce(slack.url, finishedRelease("Stable", sha, "0.3.0", fuseEffectPackage));
      assert.strictEqual(run.exitCode, 0, run.stdout);
      const payload = yield* encodeJson(slack.held[0]?.payload);
      assert.include(payload, '"text":"@elmeragroup/fuse-effect 0.3.0 is released"');
      assert.include(payload, "• The Effect renderer's fix.");
      assert.notInclude(payload, "Fuse's own fix.");
      assert.include(payload, '"event_payload":{"tag":"@elmeragroup/fuse-effect@v0.3.0"}');
    })
  );

  it.effect("asks GitHub for exactly the engine's tag, percent-encoded into one path segment", () =>
    Effect.gen(function* () {
      const repo = yield* ScratchRepository;
      const sha = yield* repo.commit(
        "Version Packages (#2)",
        Option.some("## 0.3.0\n\n- A fix.\n"),
        fuseEffectPackage
      );
      // The engine's tag follows no grammar the package, version or commit could rebuild, and
      // GitHub also publishes the records such a rebuild would guess.
      const tag = "release records/Ω final?#2";
      const github = yield* fakeGitHub(new Set([tag, "@elmeragroup/fuse-effect@v0.3.0", "v0.3.0"]));
      const slack = yield* fakeSlack;
      const run = yield* announce(
        slack.url,
        finishedRelease("Stable", sha, "0.3.0", fuseEffectPackage, tag),
        {
          GITHUB_API_URL: github.url,
        }
      );
      assert.strictEqual(run.exitCode, 0, run.stdout);
      assert.deepStrictEqual(github.asked, ["release%20records%2F%CE%A9%20final%3F%232"]);
      const payload = yield* encodeJson(slack.held[0]?.payload);
      assert.include(
        payload,
        "<https://github.com/elmeragroup/fuse/releases/tag/release%20records/%CE%A9%20final%3F%232|GitHub release>"
      );
    })
  );

  it.effect("announces a release GitHub publishes when another of the run's releases has no record", () =>
    Effect.gen(function* () {
      const repo = yield* ScratchRepository;
      yield* repo.commit("Version Packages (#2)", Option.some("## 0.3.0\n\n- A fix.\n"), fuseEffectPackage);
      const sha = yield* repo.commit("Fix the dialog (#3)", Option.some("## 0.2.0\n"));
      const github = yield* fakeGitHub(new Set([`@elmeragroup/fuse@canary-${sha}`]));
      const slack = yield* fakeSlack;
      // The two entries the matrix runs as two jobs: the engine reported both, GitHub holds one.
      const missing = yield* announce(slack.url, finishedRelease("Stable", sha, "0.3.0", fuseEffectPackage), {
        GITHUB_API_URL: github.url,
      });
      const found = yield* announce(slack.url, finishedRelease("Canary", sha, "0.2.1-canary.4"), {
        GITHUB_API_URL: github.url,
      });
      assert.strictEqual(missing.exitCode, 1, missing.stdout);
      assert.include(
        missing.stdout + missing.stderr,
        "The engine finished @elmeragroup/fuse-effect@v0.3.0, but GitHub does not hold its record as a published release"
      );
      assert.strictEqual(found.exitCode, 0, found.stdout);
      assert.deepStrictEqual(github.asked, [
        "%40elmeragroup%2Ffuse-effect%40v0.3.0",
        `%40elmeragroup%2Ffuse%40canary-${sha}`,
      ]);
      assert.strictEqual(slack.held.length, 1);
      assert.include(
        yield* encodeJson(slack.held[0]?.payload),
        `"event_payload":{"tag":"@elmeragroup/fuse@canary-${sha}"}`
      );
    })
  );

  it.effect("does not announce a release GitHub answers as a draft", () =>
    Effect.gen(function* () {
      const repo = yield* ScratchRepository;
      const sha = yield* repo.commit(
        "Version Packages (#2)",
        Option.some("## 0.3.0\n\n- A fix.\n"),
        fuseEffectPackage
      );
      const github = yield* fakeGitHub(new Set(), new Set(["@elmeragroup/fuse-effect@v0.3.0"]));
      const slack = yield* fakeSlack;
      const run = yield* announce(slack.url, finishedRelease("Stable", sha, "0.3.0", fuseEffectPackage), {
        GITHUB_API_URL: github.url,
      });
      assert.strictEqual(run.exitCode, 1, run.stdout);
      assert.include(
        run.stdout + run.stderr,
        "The engine finished @elmeragroup/fuse-effect@v0.3.0, but GitHub does not hold its record as a published release"
      );
      assert.deepStrictEqual(slack.calls, []);
    })
  );

  it.effect("routes by the release's own channel, and skips an unrouted one before asking GitHub", () =>
    Effect.gen(function* () {
      const repo = yield* ScratchRepository;
      const sha = yield* repo.commit("Version Packages (#2)", Option.some("## 0.3.0\n\n- A fix.\n"));
      const canaryTag = `@elmeragroup/fuse@canary-${sha}`;
      const github = yield* fakeGitHub(new Set([canaryTag, "@elmeragroup/fuse@v0.3.0"]));
      const slack = yield* fakeSlack;
      const unset = { GITHUB_API_URL: github.url, SLACK_CANARY_CHANNEL: "" };
      const canary = yield* announce(slack.url, finishedRelease("Canary", sha, "0.3.1-canary.0"), unset);
      assert.strictEqual(canary.exitCode, 0, canary.stdout);
      assert.include(
        canary.stdout,
        "::notice::The SLACK_CANARY_CHANNEL variable is not set, so the canary release is not announced."
      );
      assert.deepStrictEqual(github.asked, []);
      assert.deepStrictEqual(slack.calls, []);
      // The stable channel is set, so a stable release still posts there.
      const stable = yield* announce(slack.url, finishedRelease("Stable", sha, "0.3.0"), unset);
      assert.strictEqual(stable.exitCode, 0, stable.stdout);
      assert.deepStrictEqual(github.asked, ["%40elmeragroup%2Ffuse%40v0.3.0"]);
      assert.deepStrictEqual(
        slack.held.map(({ channel }) => channel),
        ["C0RELEASES"]
      );
    })
  );
});
