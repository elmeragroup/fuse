import { describe, expect, it } from "vitest";

import { freezeDifferences } from "../src/freeze.ts";
import type { Freeze } from "../src/freeze.ts";
import { armOrder } from "../src/plan.ts";

// Units under test: the freeze comparison that refuses to pool two passes, and the plan's arm
// order. Oracles: the freeze the test records, changed one field at a time, and the plan's
// requirement that each pair runs both arms in an order the seed fixes.

const RECORDED: Freeze = {
  serverCommit: "5b8228dad",
  fuseVersions: { "vite-plain": "none", "vite-tailwind-fuse": "0.1.0-canary.40" },
  hashes: [
    { name: "catalog.json", sha256: "aa" },
    { name: "skills/fuse-setup/SKILL.md", sha256: "bb" },
  ],
};

describe("freezeDifferences", () => {
  it("finds none between equal freezes", () => {
    expect(freezeDifferences(RECORDED, structuredClone(RECORDED))).toEqual([]);
  });

  const cases: ReadonlyArray<readonly [string, Freeze, string]> = [
    [
      "a skill file changed",
      {
        ...RECORDED,
        hashes: [
          { name: "catalog.json", sha256: "aa" },
          { name: "skills/fuse-setup/SKILL.md", sha256: "cc" },
        ],
      },
      "skills/fuse-setup/SKILL.md changed",
    ],
    [
      "the server moved",
      { ...RECORDED, serverCommit: "ea771917d" },
      "the server's commit is ea771917d, recorded 5b8228dad",
    ],
    [
      "a new canary installed",
      { ...RECORDED, fuseVersions: { ...RECORDED.fuseVersions, "vite-tailwind-fuse": "0.1.0-canary.41" } },
      "vite-tailwind-fuse installs Fuse 0.1.0-canary.41, recorded 0.1.0-canary.40",
    ],
    [
      "an input went missing",
      { ...RECORDED, hashes: RECORDED.hashes.slice(0, 1) },
      "skills/fuse-setup/SKILL.md is missing from this pass",
    ],
  ];

  it.each(cases)("names it when %s", (_, current, difference) => {
    expect(freezeDifferences(RECORDED, current)).toEqual([difference]);
  });
});

describe("armOrder", () => {
  const pairs = Array.from({ length: 40 }, (_, index) => ({
    model: "claude-haiku-5-5",
    task: "trap-setup-neutral",
    repeat: index + 1,
  }));

  it("runs both arms in every pair, in the order the seed fixes", () => {
    for (const pair of pairs) {
      const order = armOrder("1189", pair);
      expect([...order].sort()).toEqual(["baseline", "with-skill"]);
      expect(armOrder("1189", pair)).toEqual(order);
    }
  });

  it("puts each arm first in some pairs", () => {
    const firsts = new Set(pairs.map((pair) => armOrder("1189", pair)[0]));
    expect(firsts).toEqual(new Set(["with-skill", "baseline"]));
  });
});
