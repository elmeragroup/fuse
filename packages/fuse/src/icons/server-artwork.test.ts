import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { walkImportedSourceFiles } from "@elmeragroup/fuse-core/scripts/source-closure";

// Unit under test: the module graph of `@elmeragroup/fuse/icons` and `/illustrations`, artwork a
// server component renders. Oracle: React's rule that a `"use client"` directive makes a module,
// and what it renders, client-only: no module the entries load may carry it, so `InstancedSvgArt`'s
// `useId` runs on the server.
const packageRoot = join(import.meta.dirname, "../..");

describe("server artwork", () => {
  it("loads the artwork that calls useId from the icons entry", () => {
    expect(walkImportedSourceFiles(packageRoot, ["src/icons.ts"]).sourceFiles).toContain(
      "src/icons/instanced-svg-art.ts"
    );
  });

  it.each(["src/icons.ts", "src/illustrations.ts", "src/emoji.ts"])(
    "loads no client module from %s",
    (entry) => {
      const closure = walkImportedSourceFiles(packageRoot, [entry]);
      const files = [
        ...closure.sourceFiles.map((file) => join(packageRoot, file)),
        ...closure.coreSourceFiles.map(({ path }) => path),
      ];
      for (const file of files) {
        expect(readFileSync(file, "utf8").trimStart().startsWith('"use client"'), file).toBe(false);
      }
    }
  );
});
