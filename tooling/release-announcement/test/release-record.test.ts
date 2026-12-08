import { describe, expect, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";

import * as ReleaseRecord from "../src/release-record.ts";
import { PackageName } from "../src/released-package.ts";
import { commit, fusePackage } from "./fixtures.ts";

// Unit under test: the ReleaseRecord domain module's schemas and the release it builds from the
// engine's outcome. Oracles: each verdict written out by hand. A record tag is the engine's to
// spell, so it is refused only where it could not be one URL path segment; a package name follows
// the engine's record package grammar (an npm name of lowercase segments that never start with `.`
// or `_`); an intent's version follows its channel; and the release fields are written out.

describe("what the engine reports", () => {
  it.each([
    { tag: "@elmeragroup/fuse@v0.1.2", accepted: true },
    { tag: `@elmeragroup/fuse-effect@canary-${commit}`, accepted: true },
    { tag: `canary-${commit}`, accepted: true },
    { tag: "a tag the engine may spell later", accepted: true },
    { tag: "", accepted: false },
    { tag: ".", accepted: false },
    { tag: "..", accepted: false },
    { tag: "v0.1.2\nv0.1.3", accepted: false },
    { tag: "v0.1.2\u0000", accepted: false },
    // A lone surrogate, on which encodeURIComponent throws, beside a whole pair, which it encodes.
    { tag: "v0.1.2-\uD83D", accepted: false },
    { tag: "v0.1.2-\uDE00", accepted: false },
    { tag: "v0.1.2-\uD83D\uDE00", accepted: true },
  ])("reads $tag as a record tag: $accepted", ({ tag, accepted }) => {
    expect(Schema.is(ReleaseRecord.RecordTag)(tag)).toBe(accepted);
  });

  it.each([
    { name: "@elmeragroup/fuse", accepted: true },
    { name: "@elmeragroup/fuse-effect", accepted: true },
    { name: "@elmeragroup/-renderer", accepted: true },
    { name: "-x", accepted: true },
    { name: "fuse", accepted: true },
    { name: "_x", accepted: false },
    { name: ".x", accepted: false },
    { name: "@Elmeragroup/fuse", accepted: false },
    { name: "@elmeragroup/fuse/x", accepted: false },
    { name: "", accepted: false },
  ])("reads $name as a package name: $accepted", ({ name, accepted }) => {
    expect(Schema.is(PackageName)(name)).toBe(accepted);
  });

  it.each([
    { channel: "stable", version: "0.3.0", accepted: true },
    { channel: "stable", version: "0.3.0-canary.4", accepted: false },
    { channel: "canary", version: "0.3.0-canary.4", accepted: true },
    { channel: "canary", version: "0.3.0", accepted: false },
    { channel: "stable", version: "01.0.0", accepted: false },
  ] as const)("reads a $channel intent of $version: $accepted", ({ channel, version, accepted }) => {
    expect(Schema.is(ReleaseRecord.Intent)({ channel, version, commit })).toBe(accepted);
  });
});

describe("a release the engine finished", () => {
  const record = Schema.decodeSync(ReleaseRecord.PublishedRecord)({
    url: "https://github.com/elmeragroup/fuse/releases/tag/%40elmeragroup/fuse%40v0.3.0",
    publishedAt: "2026-12-08T10:22:59Z",
  });

  it.each([
    {
      intent: { channel: "stable", version: "0.3.0", commit },
      tag: "@elmeragroup/fuse@v0.3.0",
      expected: { _tag: "Stable", tag: "@elmeragroup/fuse@v0.3.0", version: "0.3.0" },
    },
    {
      // A legacy record the engine finished on a retry keeps its tag as it lives.
      intent: { channel: "canary", version: "0.2.1-canary.4", commit },
      tag: `canary-${commit}`,
      expected: { _tag: "Canary", tag: `canary-${commit}`, version: "0.2.1-canary.4" },
    },
  ] as const)("is the engine's $intent.channel release under $tag, at GitHub's page and time", (row) => {
    const finished = Schema.decodeSync(ReleaseRecord.FinishedRelease)({
      tag: row.tag,
      package: fusePackage,
      intent: row.intent,
    });
    expect(ReleaseRecord.confirmed(finished, record)).toEqual({
      ...row.expected,
      package: { name: "@elmeragroup/fuse", directory: "packages/fuse" },
      commit,
      url: "https://github.com/elmeragroup/fuse/releases/tag/%40elmeragroup/fuse%40v0.3.0",
      publishedAt: DateTime.makeUnsafe("2026-12-08T10:22:59Z"),
    });
  });
});
