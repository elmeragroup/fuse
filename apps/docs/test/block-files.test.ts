import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { readBlockFiles } from "../src/app/(docs)/blocks/app-shell/block-files.ts";

// Unit under test: the reader the block page's Code view and its markdown twin share. Oracle: the
// files planted in a temporary `demos/` directory. Every `.ts` and `.tsx` file there belongs in the
// Code view, so one the list leaves out fails the read instead of dropping out of both. Other files,
// such as notes, are not the block's.

let demos = "";

afterEach(() => {
  rmSync(demos, { recursive: true, force: true });
});

/** A block whose `demos/` directory holds `planted`. */
function blockWith(...planted: readonly string[]) {
  demos = mkdtempSync(path.join(tmpdir(), "docs-block-"));
  for (const file of planted) writeFileSync(path.join(demos, file), "");
  return { slug: "example", demos: { absolute: demos, repoPath: "blocks/example/demos" } };
}

describe("block files", () => {
  it("fails on a source file in the directory that the list does not name", () => {
    const block = blockWith("shell.tsx", "extra.tsx", "extra-data.ts", "notes.md");

    expect(() => readBlockFiles({ ...block, files: [{ file: "shell.tsx", folder: "Shell" }] })).toThrow(
      "blocks/example/demos holds extra-data.ts, extra.tsx, which the block's file list does not name"
    );
  });
});
