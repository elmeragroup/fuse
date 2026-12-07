import { assert } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import {
  announceStep as announce,
  fakeGitHub,
  fakeSlack,
  findStep,
  inScratchRepository,
  releaseJson,
  ScratchRepository,
} from "./cli-harness.ts";
import { fuseEffectPackage } from "./fixtures.ts";

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

// Units under test: src/find-release.ts and src/announce-release.ts, run as the publish and notify
// jobs run them, for a release of a package other than Fuse in a checkout that holds both. Oracles: the package the release CLI
// selected, handed over as RELEASE_PACKAGE; that package's own manifest and changelog at the
// release commit. The message's links for another package are announcement.test.ts's.

inScratchRepository("announcing the release of the package the CLI selected", (it) => {
  /** A checkout whose Fuse and fuse-effect changelogs both hold notes for 0.3.0. */
  const bothChangelogs = Effect.gen(function* () {
    const repo = yield* ScratchRepository;
    yield* repo.commit("Fuse notes (#1)", Option.some("## 0.3.0\n\n- Fuse's own fix.\n"), "0.3.0");
    return yield* repo.commit(
      "Version Packages (#2)",
      Option.some("## 0.3.0\n\n- The Effect renderer's fix.\n"),
      "0.3.0",
      fuseEffectPackage
    );
  });

  it.effect("names fuse-effect and posts its own changelog's notes for its stable release", () =>
    Effect.gen(function* () {
      const sha = yield* bothChangelogs;
      const slack = yield* fakeSlack;
      const run = yield* announce(slack.url, yield* releaseJson("Stable", sha, "0.3.0"), {
        RELEASE_PACKAGE: yield* encodeJson(fuseEffectPackage),
      });
      assert.strictEqual(run.exitCode, 0, run.stdout);
      const payload = yield* encodeJson(slack.held[0]?.payload);
      assert.include(payload, '"text":"@elmeragroup/fuse-effect 0.3.0 is released"');
      assert.include(payload, "• The Effect renderer's fix.");
      assert.notInclude(payload, "Fuse's own fix.");
    })
  );

  it.effect("finds fuse-effect's stable release by the version in its own manifest", () =>
    Effect.gen(function* () {
      const repo = yield* ScratchRepository;
      yield* repo.commit("Fuse at 0.2.0 (#1)", Option.none(), "0.2.0");
      const sha = yield* repo.commit("Version Packages (#2)", Option.none(), "0.3.0", fuseEffectPackage);
      const github = yield* fakeGitHub(
        new Map([["v0.3.0", { channel: "stable", version: "0.3.0", commit: sha }]])
      );
      const run = yield* findStep(github, sha, { RELEASE_PACKAGE: yield* encodeJson(fuseEffectPackage) });
      assert.strictEqual(run.exitCode, 0, run.stdout);
      assert.strictEqual(run.outputs.get("tag"), "v0.3.0");
    })
  );
});
