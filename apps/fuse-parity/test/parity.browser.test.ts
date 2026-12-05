import { afterAll, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";

import "../src/standalone.css";
import "./browser-commands";
import { stampDocumentPerTest } from "./document-stamp";
import { collectParity } from "./parity/parity-module";
import type { ParityModule } from "./parity/parity-module";
import type { PartDifference } from "./parity/part-differences";

// Row F. Unit under test: the DOM of @elmeragroup/fuse-effect's parts. Oracle: React Fuse's DOM for the same
// state. Each component's cases, and its reviewed differences with their causes, live in
// `parity/cases/<component>.ts`. Each case's gated differences, on what Fuse owns, must be the
// reviewed ones: a new one goes red, and so does a reviewed one no longer found. Every difference,
// gated or not, goes to `.artifacts/parity.md`.

stampDocumentPerTest();

const parity = collectParity(
  import.meta.glob<{ readonly parity?: ParityModule }>("./parity/cases/*.ts", { eager: true })
);

const found: Array<{ readonly line: string; readonly gated: boolean }> = [];

/** Records a case's differences and holds the gated ones to the reviewed entries for that case. */
function expectReviewed(state: string, differences: ReadonlyArray<PartDifference>): void {
  const all = differences.map(({ line, gated }) => ({ line: `${state} ${line}`, gated }));
  found.push(...all);
  const keyed = all.filter(({ gated }) => gated).map(({ line }) => line);
  expect(keyed.filter((line) => !parity.expected.has(line))).toEqual([]);
  expect(
    [...parity.expected.keys()].filter((line) => line.startsWith(`${state} `) && !keyed.includes(line))
  ).toEqual([]);
}

afterAll(async () => {
  const list = (gated: boolean, causes: ReadonlyMap<string, string>, missing: string): string =>
    found
      .filter((difference) => difference.gated === gated)
      .map(({ line }) => `- ${line}: ${causes.get(line) ?? missing}`)
      .join("\n");
  await commands.writeArtifact(
    "parity.md",
    [
      "# Element differences, React Fuse against @elmeragroup/fuse-effect",
      "",
      "## Gated: tag, role, ARIA and styled state on each `data-slot` element",
      "",
      list(true, parity.expected, "NOT REVIEWED"),
      "",
      "## Recorded, not gated: private markers and elements without a `data-slot`",
      "",
      list(false, parity.recorded, "no cause on file"),
      "",
    ].join("\n")
  );
});

describe("Element parity with React Fuse", () => {
  for (const entry of parity.cases) {
    if (entry._tag === "check") it(entry.title, entry.run);
    else
      it(entry.title, async () => {
        expectReviewed(entry.name, await entry.differences(parity.compare));
      });
  }
});
