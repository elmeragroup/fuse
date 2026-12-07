import * as Effect from "effect/Effect";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";

import {
  loadPackAdapter,
  readWorkspacePackages,
  releasePackage,
  selectReleasePackage,
} from "../scripts/release-package.ts";
import { repoRoot } from "./repo-tree.mjs";

// Unit under test: the release CLI's package selection (scripts/release-package.ts). Oracle: the
// rule scripts/RELEASE.md#package-selection states, written out as literal workspaces below.

const FUSE = "@elmeragroup/fuse";
const FUSE_EFFECT = "@elmeragroup/fuse-effect";

/**
 * @param {string} name
 * @param {"public" | "private"} visibility
 * @param {{ scripts?: string[], hasReleaseAdapter?: boolean }} [manifest]
 */
function workspacePackage(name, visibility, manifest = {}) {
  return {
    name,
    directory: `packages/${name.replace("@elmeragroup/", "")}`,
    visibility,
    scripts: new Set(
      manifest.scripts ?? ["build", "package:check", "test:packed-consumer", "install:packed-browsers"]
    ),
    hasReleaseAdapter: manifest.hasReleaseAdapter ?? true,
  };
}

/**
 * @param {ReturnType<typeof workspacePackage>[]} packages
 * @param {string[]} changesets
 */
function selected(packages, changesets) {
  return Effect.runSync(selectReleasePackage(packages, Effect.succeed(new Set(changesets)))).name;
}

/**
 * @param {ReturnType<typeof workspacePackage>[]} packages
 * @param {string[]} changesets
 */
function failure(packages, changesets) {
  return Effect.runSync(Effect.flip(selectReleasePackage(packages, Effect.succeed(new Set(changesets)))))
    .message;
}

const privateFuseEffect = workspacePackage(FUSE_EFFECT, "private", { scripts: [], hasReleaseAdapter: false });

it.each([
  { changesets: [] },
  { changesets: [FUSE] },
  { changesets: [FUSE, FUSE_EFFECT] },
  { changesets: [FUSE_EFFECT] },
])(
  "releases the one public package and skips private ones, with changesets for $changesets",
  ({ changesets }) => {
    expect(selected([workspacePackage(FUSE, "public"), privateFuseEffect], changesets)).toBe(FUSE);
  }
);

it("narrows two public packages to the one the changesets name", () => {
  const both = [workspacePackage(FUSE, "public"), workspacePackage(FUSE_EFFECT, "public")];
  expect(selected(both, [FUSE_EFFECT])).toBe(FUSE_EFFECT);
});

it.each([{ changesets: [] }, { changesets: [FUSE, FUSE_EFFECT] }])(
  "refuses two public packages that would release together, naming #1385, with changesets for $changesets",
  ({ changesets }) => {
    const both = [workspacePackage(FUSE, "public"), workspacePackage(FUSE_EFFECT, "public")];
    expect(failure(both, changesets)).toMatch(/\(@elmeragroup\/fuse, @elmeragroup\/fuse-effect\).*#1385/s);
  }
);

it("refuses a public package without its own publish gates or pack adapter", () => {
  expect(
    failure(
      [
        workspacePackage(FUSE_EFFECT, "public", {
          scripts: ["test:packed-consumer", "install:packed-browsers"],
        }),
      ],
      []
    )
  ).toBe("@elmeragroup/fuse-effect cannot release: it lacks the package:check script");
  expect(
    failure(
      [workspacePackage(FUSE_EFFECT, "public", { scripts: ["package:check", "test:packed-consumer"] })],
      []
    )
  ).toBe("@elmeragroup/fuse-effect cannot release: it lacks the install:packed-browsers script");
  expect(failure([workspacePackage(FUSE_EFFECT, "public", { hasReleaseAdapter: false })], [])).toBe(
    "@elmeragroup/fuse-effect cannot release: it lacks scripts/release-pack.ts"
  );
});

it.each(["pending-notes", "no-notes"])(
  "releases @elmeragroup/fuse from packages/fuse in this checkout, as the hard-coded release did, with %s",
  async (notes) => {
    const pkg = Effect.runSync(releasePackage(repoRoot, notes));
    expect(pkg).toEqual({
      checkoutRoot: resolve(repoRoot),
      packageDirectory: join(repoRoot, "packages/fuse"),
      packageName: FUSE,
    });
    // `pnpm release publish` loads the selected package's adapter through the same function.
    const adapter = await Effect.runPromise(loadPackAdapter(pkg));
    expect(adapter.pack).toBeTypeOf("function");
  }
);

it("would release @elmeragroup/fuse-effect from this checkout once its manifest drops private", async () => {
  // The checkout's own manifests, scripts and adapters, with only fuse-effect's `"private": true`
  // dropped, as the release step that publishes it will do.
  const workspace = Effect.runSync(readWorkspacePackages(repoRoot)).map((each) =>
    each.name === FUSE_EFFECT ? { ...each, visibility: "public" } : each
  );
  const chosen = Effect.runSync(selectReleasePackage(workspace, Effect.succeed(new Set([FUSE_EFFECT]))));
  expect(chosen.directory).toBe("packages/fuse-effect");
  const adapter = await Effect.runPromise(
    loadPackAdapter({
      checkoutRoot: repoRoot,
      packageDirectory: join(repoRoot, chosen.directory),
      packageName: FUSE_EFFECT,
    })
  );
  expect(adapter.pack).toBeTypeOf("function");
});

/** @type {string[]} */
const checkouts = [];

afterEach(() => {
  for (const checkout of checkouts.splice(0)) rmSync(checkout, { recursive: true, force: true });
});

/**
 * A throwaway checkout holding fuse and fuse-effect, both releasable, and the given notes.
 * @param {{ fuseEffect: "public" | "private", notes: Record<string, string> }} layout
 */
function checkout({ fuseEffect, notes }) {
  const root = mkdtempSync(join(tmpdir(), "release-package-"));
  checkouts.push(root);
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
  for (const [name, visibility] of [
    [FUSE, "public"],
    [FUSE_EFFECT, fuseEffect],
  ]) {
    const directory = join(root, "packages", name.replace("@elmeragroup/", ""));
    mkdirSync(join(directory, "scripts"), { recursive: true });
    /** @type {Record<string, unknown>} */
    const manifest = {
      name,
      version: "0.1.0",
      scripts: { build: "", "package:check": "", "test:packed-consumer": "", "install:packed-browsers": "" },
    };
    if (visibility === "private") manifest.private = true;
    writeFileSync(join(directory, "package.json"), JSON.stringify(manifest));
    writeFileSync(join(directory, "scripts/release-pack.ts"), "export const pack = () => {};\n");
  }
  mkdirSync(join(root, ".changeset"));
  for (const [file, text] of Object.entries(notes)) writeFileSync(join(root, ".changeset", file), text);
  return root;
}

/**
 * @param {string} root
 * @param {"pending-notes" | "no-notes"} notes
 */
function releasedFrom(root, notes) {
  return Effect.runSync(Effect.result(releasePackage(root, notes)));
}

const UNREADABLE_NOTE = "This note has no frontmatter.\n";

it.each(["pending-notes", "no-notes"])(
  "resolves the one public package without reading a note, with %s",
  (notes) => {
    const root = checkout({ fuseEffect: "private", notes: { "broken.md": UNREADABLE_NOTE } });
    expect(releasedFrom(root, notes)).toMatchObject({ _tag: "Success", success: { packageName: FUSE } });
  }
);

it("reads a note that carries Changesets metadata under `_`", () => {
  const note = '---\n_:\n  author: someone\n"@elmeragroup/fuse-effect": minor\n---\n\nA note.\n';
  const root = checkout({ fuseEffect: "public", notes: { "with-metadata.md": note } });
  expect(releasedFrom(root, "pending-notes")).toMatchObject({
    _tag: "Success",
    success: { packageName: FUSE_EFFECT },
  });
});

it("refuses two public packages without reading a note when it reads none, naming #1385", () => {
  const note = '---\n"@elmeragroup/fuse-effect": minor\n---\n\nA note.\n';
  const root = checkout({ fuseEffect: "public", notes: { "valid.md": note, "broken.md": UNREADABLE_NOTE } });
  const result = releasedFrom(root, "no-notes");
  expect(result).toMatchObject({ _tag: "Failure" });
  // The checkout lists packages by manifest path, so fuse-effect's sorts first.
  expect(result._tag === "Failure" && result.failure.message).toMatch(
    /\(@elmeragroup\/fuse-effect, @elmeragroup\/fuse\).*#1385/s
  );
});

it("fails on a note the Changesets parser rejects when two packages are public", () => {
  const root = checkout({ fuseEffect: "public", notes: { "broken.md": UNREADABLE_NOTE } });
  const result = releasedFrom(root, "pending-notes");
  expect(result._tag === "Failure" && result.failure.message).toBe(".changeset/broken.md is not a changeset");
});
