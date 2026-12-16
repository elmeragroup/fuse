import { NodeServices } from "@effect/platform-node";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

import { ReleaseError } from "@elmeragroup/internal/release";

import {
  attemptCommand,
  attemptReport,
  AttemptReportJson,
  testedVersions,
} from "../scripts/release-attempt.ts";
import { finishedRelease } from "../scripts/release-output.ts";
import { readPublicPackages, readWorkspacePackages } from "../scripts/release-package.ts";
import { ATTEMPT_GRACE_SECONDS, supervisedAttempt } from "../scripts/release-supervise.ts";
import { publish } from "../scripts/release.ts";
import { FinishedRelease } from "../tooling/release-announcement/src/release-record.ts";
import { asRecord } from "./json-object.mjs";
import { checkout, FUSE, FUSE_EFFECT, readyScripts, SHA } from "./release-checkout.mjs";
import { repoRoot } from "./repo-tree.mjs";

// Units under test: the release CLI's `publish` operation (scripts/release.ts), its `published`
// entries (scripts/release-output.ts), each package's attempt, its program and its report
// (scripts/release-attempt.ts), and the supervision of that program in a child process
// (scripts/release-supervise.ts). Oracles: the rules scripts/RELEASE.md#package-selection and
// #publish-gates-and-recovery state, the process table, and the entries the notify job reads,
// written out as literals below, which the announcement's own schema must also read. In the batch
// cases the attempt is a stand-in that answers each package as the case says.

/** Processes a supervised case recorded, killed after it in case they outlived a red run. */
/** @type {number[]} */
const recordedPids = [];

afterEach(() => {
  for (const pid of recordedPids.splice(0)) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // Already gone, which is what the case expects.
    }
  }
});

const stableIntent = { channel: "stable", version: "0.1.0", commit: SHA };
const canaryIntent = { channel: "canary", version: "0.2.1-canary.3", commit: SHA };

/** @param {string} name */
function releasePackage(name) {
  return {
    checkoutRoot: "/repo",
    packageDirectory: `/repo/packages/${name.replace("@elmeragroup/", "")}`,
    packageName: name,
  };
}

/**
 * An engine outcome for `name`, in the shapes `ReleaseOutcome` declares.
 * @param {"Published" | "planned skip" | "superseded" | "already released"} kind
 * @param {string} name
 * @param {string} tag
 * @param {{ channel: string, version: string, commit: string }} intent
 */
function outcome(kind, name, tag, intent) {
  const pkg = releasePackage(name);
  if (kind === "Published") return { pkg, outcome: { _tag: "Published", packageName: name, tag, intent } };
  if (kind === "planned skip") {
    return {
      pkg,
      outcome: {
        _tag: "Skipped",
        packageName: name,
        reason: "regressed-base",
        commit: SHA,
        record: undefined,
      },
    };
  }
  const reason = kind === "superseded" ? "canary-superseded" : "already-released";
  return { pkg, outcome: { _tag: "Skipped", packageName: name, reason, record: { tag, intent } } };
}

const decodeEntry = Schema.decodeUnknownSync(FinishedRelease);

it.each([
  { case: "a planned skip", given: outcome("planned skip", FUSE, "", canaryIntent), expected: undefined },
  {
    case: "a superseded canary",
    given: outcome("superseded", FUSE_EFFECT, `@elmeragroup/fuse-effect@canary-${SHA}`, canaryIntent),
    expected: undefined,
  },
  {
    case: "a stable release",
    given: outcome("Published", FUSE_EFFECT, "@elmeragroup/fuse-effect@v0.1.0", stableIntent),
    expected: {
      tag: "@elmeragroup/fuse-effect@v0.1.0",
      package: { name: FUSE_EFFECT, directory: "packages/fuse-effect" },
      intent: { channel: "stable", version: "0.1.0", commit: SHA },
    },
  },
  {
    case: "a canary an earlier run finished, which a re-run announces",
    given: outcome("already released", FUSE, `@elmeragroup/fuse@canary-${SHA}`, canaryIntent),
    expected: {
      tag: `@elmeragroup/fuse@canary-${SHA}`,
      package: { name: FUSE, directory: "packages/fuse" },
      intent: { channel: "canary", version: "0.2.1-canary.3", commit: SHA },
    },
  },
  {
    case: "a retry that finished a legacy record",
    given: outcome("Published", FUSE, `canary-${SHA}`, canaryIntent),
    expected: {
      tag: `canary-${SHA}`,
      package: { name: FUSE, directory: "packages/fuse" },
      intent: { channel: "canary", version: "0.2.1-canary.3", commit: SHA },
    },
  },
])("hands the notify job an entry only for a release that finished: $case", ({ given, expected }) => {
  const entry = finishedRelease(given);
  // Each notify job decodes its entry with the announcement's own schema.
  expect(entry === undefined ? undefined : decodeEntry(entry)).toEqual(expected);
});

/** The `published` entries of the last line of a GITHUB_OUTPUT file, as the notify job decodes them. */
const decodePublished = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Array(FinishedRelease)));

/** @param {string} outputFile */
function lastPublished(outputFile) {
  const lines = readFileSync(outputFile, "utf8")
    .split("\n")
    .filter((line) => line.startsWith("published="));
  const last = lines.at(-1);
  return last === undefined ? undefined : decodePublished(last.slice("published=".length));
}

/**
 * One package's attempt as a case hands it to `publish`, with every service it needs provided.
 * @typedef {(pkg: import("../scripts/release-package.ts").WorkspacePackage, commit: string) => Effect.Effect<import("../scripts/release-attempt.ts").FinishedAttempt, ReleaseError>} CaseAttempt
 */

/**
 * Runs `publish` over a throwaway checkout with both packages public, each attempt `attempt`, and
 * GITHUB_OUTPUT `output`, a fresh file unless given. `failure` is its error, if it failed.
 * @param {(root: string, output: string) => CaseAttempt} attempt
 * @param {{ checkoutOptions?: Parameters<typeof checkout>[1], output?: (root: string) => string }} [options]
 */
async function publishBoth(attempt, options = {}) {
  const root = checkout("public", options.checkoutOptions);
  const output = options.output?.(root) ?? join(root, "github-output");
  if (options.output === undefined) writeFileSync(output, "");
  const packages = Effect.runSync(readPublicPackages(root));
  const result = await Effect.runPromise(
    publish(packages, SHA, attempt(root, output)).pipe(
      Effect.result,
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({ GITHUB_OUTPUT: output })))
    )
  );
  return { root, output, failure: result._tag === "Failure" ? result.failure : undefined };
}

const fuseEffectEntry = {
  tag: `@elmeragroup/fuse-effect@canary-${SHA}`,
  package: { name: FUSE_EFFECT, directory: "packages/fuse-effect" },
  intent: canaryIntent,
};

const fuseEntry = {
  tag: `@elmeragroup/fuse@canary-${SHA}`,
  package: { name: FUSE, directory: "packages/fuse" },
  intent: canaryIntent,
};

/**
 * A finished attempt's report for `entry`.
 * @param {typeof fuseEntry} entry
 */
const finished = (entry) => ({ _tag: "Finished", line: `Published ${entry.tag}`, released: entry });

/** @param {unknown} cause */
function causes(cause) {
  if (!(cause instanceof AggregateError)) throw new Error("the failure keeps no errors");
  return cause.errors.map((error) =>
    error instanceof Error
      ? [error.message, error.cause instanceof Error ? error.cause.message : undefined]
      : [String(error)]
  );
}

it("reports the first package's release before the second attempt returns, then fails naming the package that did not release", async () => {
  /** @type {unknown[]} */
  const seenDuringSecond = [];
  /** @type {string[]} */
  const asked = [];
  const { output, failure } = await publishBoth((_root, outputFile) => (each) => {
    asked.push(each.name);
    if (each.name === FUSE_EFFECT) return Effect.succeed(finished(fuseEffectEntry));
    return Effect.sync(() => seenDuringSecond.push(lastPublished(outputFile))).pipe(
      Effect.andThen(
        Effect.fail(new ReleaseError({ message: "GitHub refused the record", cause: new Error("HTTP 502") }))
      )
    );
  });
  expect(asked).toEqual([FUSE_EFFECT, FUSE]);
  expect(seenDuringSecond).toEqual([[fuseEffectEntry]]);
  expect(lastPublished(output)).toEqual([fuseEffectEntry]);
  expect(failure?.message).toBe(
    "1 of 2 packages did not release: @elmeragroup/fuse: GitHub refused the record"
  );
  expect(causes(failure?.cause)).toEqual([["GitHub refused the record", "HTTP 502"]]);
});

it("fails naming every package failure and each output write it could not make, by the attempt before it", async () => {
  // A directory where the output file should be, so every write fails alike.
  const { root, failure } = await publishBoth(
    () => (each) =>
      each.name === FUSE_EFFECT
        ? Effect.fail(new ReleaseError({ message: "GitHub refused the record" }))
        : Effect.succeed(finished(fuseEntry)),
    {
      output: (checkoutRoot) => {
        const directory = join(checkoutRoot, "github-output");
        mkdirSync(directory);
        return directory;
      },
    }
  );
  const written = `Could not write ${join(root, "github-output")}`;
  expect(failure?.message).toBe(
    "1 of 2 packages did not release: @elmeragroup/fuse-effect: GitHub refused the record. " +
      `The published output was not written after @elmeragroup/fuse-effect's attempt: ${written}. ` +
      `The published output was not written after @elmeragroup/fuse's attempt: ${written}`
  );
  expect(causes(failure?.cause)).toEqual([
    ["GitHub refused the record", undefined],
    [`The published output was not written after @elmeragroup/fuse-effect's attempt: ${written}`, written],
    [`The published output was not written after @elmeragroup/fuse's attempt: ${written}`, written],
  ]);
});

it.each([
  {
    case: "both versions stable",
    fuseEffect: { version: "0.1.0" },
    tested: { [FUSE]: "0.2.0", [FUSE_EFFECT]: "0.1.0" },
  },
  { case: "fuse-effect's version missing", fuseEffect: { version: null }, tested: undefined },
  { case: "fuse-effect's version a prerelease", fuseEffect: { version: "0.1.0-rc.1" }, tested: undefined },
  {
    case: "fuse-effect's name not lower-case",
    fuseEffect: { name: "@elmeragroup/Fuse-Effect" },
    tested: undefined,
  },
])("derives the tested versions only when each name is valid and each version stable: $case", (row) => {
  const root = checkout("public", { fuseEffect: row.fuseEffect });
  expect(Effect.runSync(testedVersions(root))).toEqual(row.tested);
});

it.each([
  {
    case: "a stable release",
    result: Result.succeed(
      outcome("Published", FUSE_EFFECT, "@elmeragroup/fuse-effect@v0.1.0", stableIntent)
    ),
    expected: {
      _tag: "Finished",
      line: "Published @elmeragroup/fuse-effect@v0.1.0 (@elmeragroup/fuse-effect 0.1.0)",
      released: {
        tag: "@elmeragroup/fuse-effect@v0.1.0",
        package: { name: FUSE_EFFECT, directory: "packages/fuse-effect" },
        intent: { channel: "stable", version: "0.1.0", commit: SHA },
      },
    },
  },
  {
    case: "a planned skip, which finished nothing",
    result: Result.succeed(outcome("planned skip", FUSE, "", canaryIntent)),
    expected: { _tag: "Finished", line: "Skipped @elmeragroup/fuse: regressed-base" },
  },
  {
    case: "a failure with two causes",
    result: Result.fail(
      new ReleaseError({
        message: "Could not install its browsers (install:packed-browsers)",
        cause: new Error("Command failed", { cause: new Error("exit 7") }),
      })
    ),
    expected: {
      _tag: "Failed",
      message: "Could not install its browsers (install:packed-browsers)",
      causes: ["Command failed", "exit 7"],
    },
  },
])("reports an attempt to `publish` as the wire format says: $case", ({ result, expected }) => {
  // Unit under test: the child's report, through the codec its file goes through. Oracle: the
  // literal report the parent reads.
  const text = Schema.encodeSync(AttemptReportJson)(attemptReport(result));
  expect(Schema.decodeSync(AttemptReportJson)(text)).toStrictEqual(expected);
});

// A stand-in attempt that runs in a child of its own. `report` copies the report it is given to
// the report file the attempt names and exits. `stall` ignores SIGTERM and starts a grandchild
// that ignores SIGTERM and lives a minute. Once the grandchild says it is ready, `stall` writes
// both pids whole, through a rename, and blocks synchronously, so neither process ends unless the
// group is sent SIGKILL. `report-then-stall` does both, the report first.
const STUB = `
import { spawn } from "node:child_process";
import { copyFileSync, renameSync, writeFileSync } from "node:fs";
const [mode, pidFile, reportFile, reportSource] = process.argv.slice(2);
if (mode !== "stall") copyFileSync(reportSource, reportFile);
if (mode !== "report") {
  process.on("SIGTERM", () => {});
  const grandchild = spawn(process.execPath, ["-e", "process.on('SIGTERM', () => {}); process.stdout.write('ready'); setTimeout(() => {}, 60000)"], { stdio: ["ignore", "pipe", "ignore"] });
  grandchild.stdout.once("data", () => {
    writeFileSync(pidFile + ".partial", JSON.stringify([process.pid, grandchild.pid]));
    renameSync(pidFile + ".partial", pidFile);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000);
  });
}
`;

/** The deadline of a stalled stand-in, which runs on a test clock. */
const STALL_DEADLINE = Duration.seconds(10);

/**
 * `attempt` with Node's services, on a test clock that moves past `deadline` once the file
 * `started` exists, or not at all when the attempt settles first. The group's SIGTERM, grace and
 * SIGKILL stay on real timers.
 * @param {string} started
 * @param {Duration.Duration} deadline
 * @param {import("../scripts/release-supervise.ts").PublishAttempt} attempt
 * @returns {CaseAttempt}
 */
function pastDeadlineOnceStarted(started, deadline, attempt) {
  return Effect.fnUntraced(
    function* (pkg, commit) {
      const running = yield* Effect.forkChild(attempt(pkg, commit));
      while (running.pollUnsafe() === undefined && !existsSync(started)) {
        yield* TestClock.withLive(Effect.sleep("10 millis"));
      }
      if (running.pollUnsafe() === undefined) yield* TestClock.adjust(deadline);
      return yield* Fiber.join(running);
    },
    Effect.provide(Layer.merge(TestClock.layer(), NodeServices.layer))
  );
}

/**
 * A supervised attempt that runs STUB in `mode` in `root`, with `report` as the report the stub
 * writes, and its pids in `pids.json` there. A `report` attempt has a minute on the real clock. A
 * stalling one has `STALL_DEADLINE` on a test clock, which moves past it only once the stub has
 * recorded its pids, when the stub and its grandchild both ignore SIGTERM.
 * @param {string} root
 * @param {"report" | "stall" | "report-then-stall"} mode
 * @param {unknown} report
 * @returns {CaseAttempt}
 */
function stubAttempt(root, mode, report) {
  writeFileSync(join(root, "stub.mjs"), STUB);
  writeFileSync(join(root, `${mode}.json`), JSON.stringify(report));
  const attempt = supervisedAttempt({
    command: (_pkg, _commit, reportFile) => [
      process.execPath,
      join(root, "stub.mjs"),
      mode,
      join(root, "pids.json"),
      reportFile,
      join(root, `${mode}.json`),
    ],
    deadline: mode === "report" ? Duration.minutes(1) : STALL_DEADLINE,
    grace: Duration.millis(200),
  });
  if (mode === "report")
    return (pkg, commit) => attempt(pkg, commit).pipe(Effect.provide(NodeServices.layer));
  return pastDeadlineOnceStarted(join(root, "pids.json"), STALL_DEADLINE, attempt);
}

/** Whether no process has `pid`. */
function gone(/** @type {number} */ pid) {
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "ESRCH";
  }
}

/**
 * The pids a stalling stand-in recorded in `root`, killed after the case in case they outlived it.
 * @param {string} root
 */
function stalledPids(root) {
  const pids = Schema.decodeSync(Schema.fromJsonString(Schema.Array(Schema.Int)))(
    readFileSync(join(root, "pids.json"), "utf8")
  );
  recordedPids.push(...pids);
  return pids;
}

it("ends an attempt past its deadline with its whole process group, names it timed out, and attempts the next package", async () => {
  const { root, output, failure } = await publishBoth((checkoutRoot) => {
    const stalled = stubAttempt(checkoutRoot, "stall", {});
    const finishing = stubAttempt(checkoutRoot, "report", finished(fuseEntry));
    return (pkg, commit) => (pkg.name === FUSE_EFFECT ? stalled : finishing)(pkg, commit);
  });
  const pids = stalledPids(root);
  expect(pids).toHaveLength(2);
  expect(pids.filter((pid) => !gone(pid))).toEqual([]);
  expect(lastPublished(output)).toEqual([fuseEntry]);
  expect(failure?.message).toBe(
    "1 of 2 packages did not release: @elmeragroup/fuse-effect: The attempt did not finish within 10s, so its processes were ended"
  );
}, 60_000);

it("counts the report an attempt wrote before its deadline passed, though its group had to be ended", async () => {
  // Unit under test: supervisedAttempt. Oracle: the engine's release stands once npm holds it, so
  // an attempt that reported it and then failed to exit is still the release that finished.
  const { root, output, failure } = await publishBoth((checkoutRoot) => {
    const lingering = stubAttempt(checkoutRoot, "report-then-stall", finished(fuseEntry));
    return (pkg, commit) =>
      pkg.name === FUSE_EFFECT
        ? Effect.fail(new ReleaseError({ message: "GitHub refused the record" }))
        : lingering(pkg, commit);
  });
  expect(stalledPids(root).filter((pid) => !gone(pid))).toEqual([]);
  expect(lastPublished(output)).toEqual([fuseEntry]);
  expect(failure?.message).toBe(
    "1 of 2 packages did not release: @elmeragroup/fuse-effect: GitHub refused the record"
  );
}, 60_000);

it("hands on a failed attempt's message and its causes, outermost first", async () => {
  // Unit under test: supervisedAttempt reading a `Failed` report. Oracle: the report's literal.
  const { failure } = await publishBoth((checkoutRoot) => {
    const failed = stubAttempt(checkoutRoot, "report", {
      _tag: "Failed",
      message: "Could not install its browsers",
      causes: ["Command failed", "exit 7"],
    });
    return (pkg, commit) =>
      pkg.name === FUSE_EFFECT ? failed(pkg, commit) : Effect.succeed(finished(fuseEntry));
  });
  expect(failure?.message).toBe(
    "1 of 2 packages did not release: @elmeragroup/fuse-effect: Could not install its browsers"
  );
  expect(failure?.cause instanceof AggregateError ? failure.cause.errors.map(messageChain) : []).toEqual([
    ["Could not install its browsers", "Command failed", "exit 7"],
  ]);
});

/** The Node options `pnpm release` starts the CLI with, read from the root manifest's script. */
function releaseNodeOptions() {
  const scripts = asRecord(
    asRecord(JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")), "manifest").scripts,
    "scripts"
  );
  const words = String(scripts.release).split(" ");
  expect(words[0]).toBe("node");
  expect(words.at(-1)).toBe("scripts/release.ts");
  return words.slice(1, -1);
}

/** The messages of `error` and its causes, outermost first. */
function messageChain(/** @type {unknown} */ error) {
  /** @type {string[]} */
  const messages = [];
  for (let each = error; each instanceof Error; each = each.cause) messages.push(each.message);
  return messages;
}

/**
 * The failure of fuse-effect's attempt in a throwaway checkout when the attempt's own program runs
 * it as `publish` does, in a supervised child with the release script's Node options. Each case
 * fails before the engine call, which would fail differently: the checkout is no git repository.
 * The deadline is a minute on the real clock unless `stepStarted`, a file under fuse-effect's
 * directory, is given: then it is `STALL_DEADLINE` on a test clock that passes once the file exists.
 * @param {Parameters<typeof checkout>[1]} checkoutOptions
 * @param {string} [stepStarted]
 */
async function fuseEffectAttemptFailure(checkoutOptions, stepStarted) {
  const root = checkout("public", checkoutOptions);
  const fuseEffect = Effect.runSync(readWorkspacePackages(root)).find((each) => each.name === FUSE_EFFECT);
  if (fuseEffect === undefined) throw new Error("the checkout holds no fuse-effect");
  const attempt = supervisedAttempt({
    // The live command, with the release script's Node options rather than Vitest's.
    command: attemptCommand(root, releaseNodeOptions()),
    deadline: stepStarted === undefined ? Duration.minutes(1) : STALL_DEADLINE,
    // The test clock advances the deadline only. Give the interrupted attempt its live grace
    // to return from spawnSync and write the failure report before SIGKILL.
    grace: Duration.seconds(stepStarted === undefined ? 1 : ATTEMPT_GRACE_SECONDS),
  });
  const run =
    stepStarted === undefined
      ? attempt(fuseEffect, SHA).pipe(Effect.provide(NodeServices.layer))
      : pastDeadlineOnceStarted(
          join(root, fuseEffect.directory, stepStarted),
          STALL_DEADLINE,
          attempt
        )(fuseEffect, SHA);
  return Effect.runPromise(Effect.flip(run));
}

it.each([
  {
    case: "its manifest names no version",
    options: { fuseEffect: { version: null } },
    message: "Its manifest names no version",
  },
  {
    case: "its manifest version is a prerelease",
    options: { fuseEffect: { version: "0.1.0-rc.1" } },
    message: "The engine cannot record @elmeragroup/fuse-effect@0.1.0-rc.1 as a stable release",
  },
  {
    case: "its manifest lacks a publish gate",
    options: { fuseEffect: { scripts: { "install:packed-browsers": "exit 0", "test:packed-consumer": "" } } },
    message: "It cannot release: it lacks the package:check script",
  },
])(
  "fails a package's own attempt in its child, before its engine call, when $case",
  async ({ options, message }) => {
    // Unit under test: the attempt's program under supervision. Oracle:
    // scripts/RELEASE.md#package-selection: the attempt checks the version and the scripts, then
    // installs the browsers, before the engine reserves a record.
    expect((await fuseEffectAttemptFailure(options)).message).toBe(message);
  },
  30_000
);

it("hands a failed browser install from its child to `publish` with the command's failure as its cause", async () => {
  // Unit under test: the attempt's program, its report and supervisedAttempt reading it. Oracle:
  // run-command.ts's failure for a script that exits with 7, under the attempt's own message.
  const failure = await fuseEffectAttemptFailure({ fuseEffect: { scripts: readyScripts("exit 7") } });
  expect(messageChain(failure)).toEqual([
    "Could not install its browsers (install:packed-browsers)",
    "pnpm run install:packed-browsers failed with status 7",
  ]);
}, 30_000);

it("names an attempt whose step the deadline ended as timed out, with the step's failure as its cause", async () => {
  // Unit under test: supervisedAttempt over the attempt's program. Oracle: scripts/RELEASE.md#package-selection:
  // an attempt that runs past its deadline fails as timed out. The group's SIGTERM ends the
  // browser install, which the attempt then reports as failed before it exits.
  // The waiting process itself signals readiness. With `touch && sleep`, the group could receive
  // SIGTERM after the marker appeared but before the shell started sleep.
  const install = `exec node -e "setTimeout(() => {}, 60_000); require('node:fs').writeFileSync('browsers-started', '')"`;
  const failure = await fuseEffectAttemptFailure(
    { fuseEffect: { scripts: readyScripts(install) } },
    "browsers-started"
  );
  expect(messageChain(failure).slice(0, 2)).toEqual([
    "The attempt did not finish within 10s, so its processes were ended",
    "Could not install its browsers (install:packed-browsers)",
  ]);
}, 30_000);
