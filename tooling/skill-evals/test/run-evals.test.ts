import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import { runEvals } from "../src/run-evals.ts";

// Unit under test: a pass, `runEvals`, on a machine whose pnpm minimum release age refuses the
// pinned Fuse. Oracle: the round-three review's case, in which the preflight passed under a one-day
// policy and ten `setup-plain` cells ran before the first refusal, because that fixture installs
// no Fuse before its agent adds it. The pass must stop before its first cell. A stand-in `pnpm`
// on PATH installs and resolves as pnpm does and refuses `pnpm add @elmeragroup/fuse@canary` with
// pnpm's own code, so the test reaches no registry.

let ROOT = "";
beforeAll(() => {
  ROOT = realpathSync(mkdtempSync(path.join(tmpdir(), "skill-evals-run-")));
  return () => rmSync(ROOT, { recursive: true, force: true });
});

const write = (file: string, text: string) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const PNPM = `#!/bin/sh
if [ "$1" = install ] && [ -z "$2" ]; then echo "lockfileVersion: '9.0'" > pnpm-lock.yaml; exit 0; fi
if [ "$1" = install ]; then exit 0; fi
if [ "$1" = add ]; then
  echo " ERR_PNPM_NO_MATURE_MATCHING_VERSION  Version 0.1.0-canary.1 of @elmeragroup/fuse does not meet the minimumReleaseAge constraint" >&2
  exit 1
fi
exit 1
`;

/** A checkout with what a pass reads, a setup task on a fixture without Fuse, and one commit. */
function writeCheckout(checkout: string) {
  write(path.join(checkout, "apps/mcp/dist/main.mjs"), "");
  write(path.join(checkout, "apps/docs/src/generated/catalog.json"), "{}");
  write(path.join(checkout, "apps/mcp/skills/fuse-setup/SKILL.md"), "# Setup\n");
  write(path.join(checkout, "tooling/skill-evals/src/main.ts"), "export {};\n");
  write(
    path.join(checkout, "tooling/skill-evals/fixtures/vite-plain/package.json"),
    `{ "name": "app", "private": true }`
  );
  write(
    path.join(checkout, "tooling/skill-evals/tasks.json"),
    JSON.stringify({
      tasks: [
        {
          id: "setup-plain",
          skill: "fuse-setup",
          handsOverTo: [],
          fixture: "vite-plain",
          prompt: "Set up Fuse.",
          document: { identity: "neutral", brand: "tkas", segment: "company", density: "dense" },
          stylesheet: "standalone",
          sourceChecks: [],
          scriptChecks: [],
          expectations: [],
        },
      ],
    })
  );
  const git = (...args: string[]) => spawnSync("git", args, { cwd: checkout, stdio: "ignore" });
  git("init", "-q");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", "checkout");
}

describe("runEvals", () => {
  it("stops before its first cell when the agent's add of the pinned Fuse is refused by the release age", async () => {
    const checkout = path.join(ROOT, "checkout");
    writeCheckout(checkout);
    const bin = path.join(ROOT, "bin");
    write(path.join(bin, "pnpm"), PNPM);
    chmodSync(path.join(bin, "pnpm"), 0o755);
    const out = path.join(ROOT, "pass");
    const before = process.env.PATH;
    process.env.PATH = `${bin}${path.delimiter}${before ?? ""}`;
    const result = await Effect.runPromise(
      runEvals(
        {
          tasks: [],
          arms: "both",
          repeat: 1,
          firstRepeat: 1,
          round: "base",
          freezeTasks: undefined,
          fuseVersion: "0.1.0-canary.1",
          fuseReleaseAge: "enforce",
          inputsFrom: undefined,
          model: "claude-sonnet-5-5",
          concurrency: 1,
          maxBudgetUsd: 1,
          timeoutMinutes: 20,
          out,
          agent: "skip",
          armOrderSeed: undefined,
          reruns: 0,
          freezeFile: undefined,
          plan: undefined,
          lockfilesFrom: undefined,
        },
        checkout
      ).pipe(Effect.result, Effect.provide(NodeServices.layer))
    ).finally(() => {
      process.env.PATH = before;
    });
    expect(result._tag === "Failure" ? result.failure.message : "").toContain(
      "This machine's pnpm minimum release age holds back @elmeragroup/fuse@0.1.0-canary.1"
    );
    expect(existsSync(path.join(out, "setup-plain"))).toBe(false);
    expect(existsSync(path.join(out, "results.json"))).toBe(false);
  }, 90_000);
});
