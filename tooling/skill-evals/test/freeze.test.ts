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
  pinnedFuse: "0.1.0-canary.40",
  environment: {
    claude: "3.1.0 (Claude Code)",
    node: "v26.13.0",
    chromium: "153.0.8010.12",
    maxBudgetUsd: 0.5,
    timeoutMinutes: 20,
  },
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
      "the pin moved",
      { ...RECORDED, pinnedFuse: "0.1.0-canary.41" },
      "the pass pins Fuse 0.1.0-canary.41, recorded 0.1.0-canary.40",
    ],
    [
      "the CLI changed",
      { ...RECORDED, environment: { ...RECORDED.environment, claude: "3.2.0 (Claude Code)" } },
      "claude is 3.2.0 (Claude Code), recorded 3.1.0 (Claude Code)",
    ],
    [
      "the budget changed",
      { ...RECORDED, environment: { ...RECORDED.environment, maxBudgetUsd: 2 } },
      "maxBudgetUsd is 2, recorded 0.5",
    ],
    [
      "Chromium changed",
      { ...RECORDED, environment: { ...RECORDED.environment, chromium: "154.0.1.0" } },
      "chromium is 154.0.1.0, recorded 153.0.8010.12",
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
  // Oracle: the plan's requirement on the order. Every pair runs both arms, and within each block
  // of five pairs of a model and a task, two or three run the skill arm first.
  const MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"];
  const TASKS = [
    "trap-setup-neutral",
    "trap-build-ui-standalone",
    "trap-build-ui-docs-api",
    "trap-theming-scope-overlay",
    "setup-plain",
  ];

  it.each(MODELS.flatMap((model) => TASKS.map((task) => ({ model, task }))))(
    "splits each block of five $model $task pairs 2 to 3",
    ({ model, task }) => {
      for (const block of [0, 1]) {
        const orders = [1, 2, 3, 4, 5].map((offset) =>
          armOrder("1189", { model, task, repeat: block * 5 + offset })
        );
        for (const order of orders) expect([...order].sort()).toEqual(["baseline", "with-skill"]);
        const skillFirst = orders.filter((order) => order[0] === "with-skill").length;
        expect([2, 3]).toContain(skillFirst);
      }
    }
  );
});
