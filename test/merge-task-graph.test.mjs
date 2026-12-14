import { data, Evaluator, Lexer, Parser } from "@actions/expressions";
import { TokenType } from "@actions/expressions/lexer";
import { truthy } from "@actions/expressions/result";
import * as Effect from "effect/Effect";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { parseArgs } from "node:util";
import { expect, it } from "vitest";

import { PACKED_BROWSER_INSTALL, PUBLISH_GATES } from "../packages/fuse-core/scripts/release-gates.ts";
import { readWorkspacePackages, RELEASE_ADAPTER, releasePackages } from "../scripts/release-package.ts";
import { ATTEMPT_GRACE_SECONDS, ATTEMPT_TIMEOUT_MINUTES } from "../scripts/release-supervise.ts";
import { asRecord, asRecordArray, asString } from "./json-object.mjs";
import { repoRoot } from "./repo-tree.mjs";
import { readWorkflow, requiredJobSteps, requiredRunStep, turboTasks } from "./workflow.mjs";

/** Gates that run only in the merge workflow's browser job. */
const BROWSER_JOB_GATE = /#test:(browser|e2e|packed-consumer)$/;

/**
 * The one condition a gate may carry: the figma-compare and figma-capture jobs run only when what
 * they read changed (.github/scripts/figma-compare-affected.sh).
 * @type {Record<string, string>}
 */
const GATE_CONDITIONS = {
  "figma-compare": "steps.affected.outputs.run == 'true'",
  "figma-capture": "steps.affected.outputs.run == 'true'",
};

/** @param {string} job */
function turboRunStep(job) {
  const step = requiredRunStep(requiredJobSteps(readWorkflow("merge"), job), "pnpm exec turbo run ");
  expect(step.if, `${job} gate must not be conditional`).toBe(GATE_CONDITIONS[job]);
  return step;
}

/**
 * A job's matrix legs, each as the values its `${{ matrix.<key> }}` expressions read, or one leg
 * with no values for a job without a matrix.
 * @param {string} job
 * @returns {Record<string, unknown>[]}
 */
function matrixLegs(job) {
  const jobs = asRecord(readWorkflow("merge").jobs, "workflow jobs");
  const strategy = asRecord(jobs[job], job).strategy;
  if (strategy === undefined) return [{}];
  return asRecordArray(
    asRecord(asRecord(strategy, `${job} strategy`).matrix, `${job} matrix`).include,
    `${job} matrix include`
  );
}

/**
 * Each leg's turbo command after `pnpm exec turbo run`, with the leg's matrix values substituted:
 * the arguments Turbo resolves, and the ones after `--` that it passes to the scripts it runs.
 * @param {string} job
 */
function legCommands(job) {
  const template = asString(turboRunStep(job).run, `${job} command`);
  return matrixLegs(job).map((leg) => {
    const command = template.replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (_, /** @type {string} */ key) =>
      asString(leg[key], `${job} matrix ${key}`)
    );
    expect(command, `${job} gate must be one literal command per leg`).not.toMatch(/\$\{\{|[\r\n]/);
    const tokens = (command.match(/(?:'[^']*'|"[^"]*"|[^\s'"]+)+/g) ?? [])
      .map((token) => token.replace(/['"]/g, ""))
      .slice(4);
    const separator = tokens.indexOf("--");
    return separator === -1
      ? { turbo: tokens, passThrough: [] }
      : { turbo: tokens.slice(0, separator), passThrough: tokens.slice(separator + 1) };
  });
}

/**
 * The tasks a job schedules, over all of its legs.
 * @param {string} job
 */
function scheduledTasks(job) {
  return legCommands(job).flatMap(({ turbo }) => resolvedTasks(["run", ...turbo]));
}

/**
 * Turbo also reports placeholders for tasks whose package defines no script; they run no gate.
 * @param {Record<string, unknown>[]} tasks
 */
function executableTaskIds(tasks) {
  return tasks
    .filter((task) => asString(task.command, "task command") !== "<NONEXISTENT>")
    .map((task) => asString(task.taskId, "task id"));
}

/** @type {Map<string, Record<string, unknown>[]>} */
const resolvedGraphs = new Map();

/**
 * Turbo's resolved tasks for an argument list, resolved once per distinct list per file.
 * @param {string[]} args
 */
function resolvedTasks(args) {
  const key = JSON.stringify(args);
  let tasks = resolvedGraphs.get(key);
  if (tasks === undefined) {
    tasks = turboTasks(args);
    resolvedGraphs.set(key, tasks);
  }
  return tasks;
}

/** Fuse's no-op `ci:checks` and `check` scripts, which only anchor each aggregate's fan-out. */
const AGGREGATE_ANCHORS = new Set(["@elmeragroup/fuse#ci:checks", "@elmeragroup/fuse#check"]);

it("the merge checks schedule all required gates without browser work", () => {
  const ids = scheduledTasks("checks").map((task) => asString(task.taskId, "task id"));
  for (const required of [
    "//#lint:oxlint",
    "//#lint:effect",
    "//#test:repo-policy",
    "//#type-check:scripts",
    "@elmeragroup/fuse#build",
    "@elmeragroup/fuse#type-check",
    "@elmeragroup/fuse#test",
    "@elmeragroup/fuse#test:types",
    "@elmeragroup/fuse#package:check",
    "@elmeragroup/fuse#size-limit",
    "@elmeragroup/fuse#api:report",
    "@elmeragroup/color#test",
    "@elmeragroup/color#type-check",
    "docs#build",
    "docs#type-check",
    "docs#test",
    "static-theme#build",
    "static-theme#type-check",
    "static-theme#test",
    "mcp#build",
    "mcp#type-check",
    "mcp#test",
    "mcp#test:catalog",
    "@elmeragroup/oxlint-plugin-fuse#test",
    "@elmeragroup/oxlint-plugin-fuse#type-check",
  ]) {
    expect(ids).toContain(required);
  }
  expect(ids.filter((id) => BROWSER_JOB_GATE.test(id))).toEqual([]);
}, 30_000);

it("splits the ci:checks aggregate exactly between the checks, browser, figma-compare and figma-capture jobs", () => {
  // Unit under test: merge's resolved job graphs. Oracle: turbo.json's ci:checks aggregate.
  // Shared builds count once; Fuse's no-op `ci:checks` and `check` anchors are not gates.
  const aggregate = executableTaskIds(resolvedTasks(["run", "ci:checks"])).filter(
    (id) => !AGGREGATE_ANCHORS.has(id)
  );
  const scheduled = executableTaskIds([
    ...scheduledTasks("checks"),
    ...scheduledTasks("browser"),
    ...scheduledTasks("figma-compare"),
    ...scheduledTasks("figma-capture"),
  ]);
  expect([...new Set(scheduled)].sort()).toEqual([...new Set(aggregate)].sort());
}, 30_000);

/** A leaf command that logs its name and arguments, and fails when `FAIL` names it. */
const LOGGING_LEAF = `#!/bin/sh
name=\${0##*/}
echo "$name" "$@" >> calls
if [ "$name" = "$FAIL" ]; then exit 1; fi
`;

/**
 * Runs the root `ci:checks` script through pnpm in a scratch package that holds only the root
 * `ci:checks` and `packed:compare` scripts, with the three leaf commands replaced by
 * `LOGGING_LEAF`.
 *
 * @param {string} target
 * @param {string} fail
 */
function runLocalChecks(target, fail) {
  const manifest = asRecord(JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")), "root");
  const scripts = asRecord(manifest.scripts, "scripts");
  using scratch = mkdtempDisposableSync(join(tmpdir(), "fuse-ci-checks-"));
  const cwd = scratch.path;
  const local = {
    "ci:checks": asString(scripts["ci:checks"], "local checks"),
    "packed:compare": asString(scripts["packed:compare"], "packed comparison"),
  };
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ scripts: local }));
  mkdirSync(join(cwd, "node_modules/.bin"), { recursive: true });
  mkdirSync(join(cwd, "scripts"));
  for (const file of ["node_modules/.bin/oxfmt", "node_modules/.bin/turbo", "scripts/packed-compare.sh"]) {
    writeFileSync(join(cwd, file), LOGGING_LEAF, { mode: 0o755 });
  }
  const calls = join(cwd, "calls");
  writeFileSync(calls, "");
  const result = spawnSync("pnpm", ["--silent", "ci:checks", ...(target ? [target] : [])], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, FAIL: fail },
  });
  if (result.error) throw result.error;
  return { status: result.status, calls: readFileSync(calls, "utf8").split("\n").slice(0, -1) };
}

const FORMAT_CALL = "oxfmt --check";
const TURBO_CALL = "turbo run ci:checks";
const STACKED_CALLS = [FORMAT_CALL, TURBO_CALL, "packed-compare.sh origin/parent"];

// Unit under test: both root scripts. Oracle: CONTRIBUTING's working-tree and stacked PR commands.
// pnpm appends arguments at each script boundary. Each case starts pnpm once or twice, which took
// up to about 9 s on a loaded runner, so each case gets its own time limit.
it.each([
  {
    name: "the working tree",
    target: "",
    fail: "",
    status: 0,
    calls: [FORMAT_CALL, TURBO_CALL, "packed-compare.sh"],
  },
  { name: "a stacked PR", target: "origin/parent", fail: "", status: 0, calls: STACKED_CALLS },
  { name: "a format failure", target: "origin/parent", fail: "oxfmt", status: 1, calls: [FORMAT_CALL] },
  {
    name: "a turbo failure",
    target: "origin/parent",
    fail: "turbo",
    status: 1,
    calls: [FORMAT_CALL, TURBO_CALL],
  },
  {
    name: "a packed comparison failure",
    target: "origin/parent",
    fail: "packed-compare.sh",
    status: 1,
    calls: STACKED_CALLS,
  },
])(
  "runs local checks in order and passes the target through pnpm to the packed comparison: $name",
  ({ target, fail, status, calls }) => {
    expect(runLocalChecks(target, fail)).toEqual({ status, calls });
  },
  30_000
);

it("requires packed comparison on the PR head in checks", () => {
  // Unit under test: the workflow gate. Oracle: CONTRIBUTING's packed review contract.
  // pnpm accepts either spelling of a package script, with or without `run`.
  const steps = requiredJobSteps(readWorkflow("merge"), "checks").map((step) =>
    step.run === undefined
      ? step
      : {
          ...step,
          run: asString(step.run, "step run")
            .trim()
            .replace(/^pnpm\s+run\s+/, "pnpm "),
        }
  );
  const gate = requiredRunStep(steps, "pnpm exec turbo run ");
  const compare = requiredRunStep(steps, "pnpm packed:compare ");
  expect(steps.indexOf(compare)).toBeGreaterThan(steps.indexOf(gate));
  const env = asRecord(compare.env, "comparison environment");
  const command = asString(compare.run, "comparison").replace(/"\$(\w+)"/g, (_, /** @type {string} */ name) =>
    asString(env[name], name)
  );
  expect(command).toBe(
    "pnpm packed:compare ${{ github.event.pull_request.base.sha }} ${{ github.event.pull_request.head.sha }}"
  );
  for (const { event, outcome, runs } of [
    { event: "pull_request", outcome: "success", runs: true },
    { event: "pull_request", outcome: "failure", runs: true },
    { event: "pull_request", outcome: "skipped", runs: false },
    { event: "push", outcome: "success", runs: false },
  ]) {
    const context = {
      github: { event_name: event },
      steps: { [asString(gate.id, "gate id")]: { outcome } },
    };
    const status = { success: outcome === "success", failure: outcome === "failure", cancelled: false };
    expect(
      jobRuns(asString(compare.if, "comparison condition"), context, status),
      `${event} ${outcome}`
    ).toBe(runs);
  }
});

it("schedules each released package's publish gates through the ci:checks aggregate", () => {
  // The release reruns each releasing package's own gates before it publishes. A local
  // `pnpm ci:checks` fans out to them directly or through the `check` gate it includes.
  expect([...PUBLISH_GATES]).toEqual(["package:check", "test:packed-consumer"]);
  const released = Effect.runSync(releasePackages(repoRoot));
  const scheduled = executableTaskIds(resolvedTasks(["run", "ci:checks"]));
  for (const pkg of released) {
    for (const gate of PUBLISH_GATES) {
      expect(scheduled, `${gate} must also run in the ci:checks aggregate`).toContain(
        `${pkg.packageName}#${gate}`
      );
    }
  }
}, 30_000);

/** publish-release.yml's jobs. */
function releaseJobs() {
  return asRecord(readWorkflow("publish-release").jobs, "workflow jobs");
}

/**
 * The parts of a `${{ <scope>.<name>.outputs.<output> }}` reference, or undefined for any other text.
 * @param {unknown} text
 * @param {"steps" | "needs"} scope
 */
function outputReference(text, scope) {
  const match = new RegExp(`^\\$\\{\\{\\s*${scope}\\.([\\w-]+)\\.outputs\\.([\\w-]+)\\s*\\}\\}$`).exec(
    asString(text, `${scope} output reference`)
  );
  expect(match, `${String(text)} must read one ${scope} output`).not.toBeNull();
  return { producer: match?.[1] ?? "", output: match?.[2] ?? "" };
}

it("hands the notify matrix the releases the engine finished, naming no package itself", () => {
  // Unit under test: publish-release.yml's publish and notify jobs. Oracle: the release CLI's
  // `published` output, the engine's tag and intent of each release with its package, is the only
  // source of what the notify job announces, and each package's publish attempt installs its own
  // browsers (scripts/RELEASE.md#package-selection). A package or browser named in the workflow
  // would be installed or announced whichever package releases, and a shared install would stop
  // every package when one package's install failed.
  const jobs = releaseJobs();
  const publish = asRecord(jobs.publish, "publish");
  const steps = asRecordArray(publish.steps, "publish steps");
  // The job's `published` output reads the step that runs the release CLI, by its own id.
  const handoff = outputReference(asRecord(publish.outputs, "publish outputs").published, "steps");
  expect(handoff.output).toBe("published");
  const producer = steps.find((step) => step.id === handoff.producer);
  const command = asString(producer?.run, `the ${handoff.producer} step's run`);
  expect(command).toContain("pnpm release publish");
  expect(command).toContain("pnpm release retry");
  for (const step of steps) {
    const run = step.run === undefined ? "" : asString(step.run, "step run");
    expect(run, "the publish job names no package").not.toContain("@elmeragroup/");
    expect(run, "the publish job installs no browsers itself").not.toMatch(
      /install:packed-browsers|playwright install/
    );
  }
  const notify = asRecord(jobs.notify, "notify");
  const include = asString(
    asRecord(asRecord(notify.strategy, "notify strategy").matrix, "notify matrix").include,
    "notify matrix include"
  );
  const fromJson = /^\$\{\{\s*fromJSON\((.+)\)\s*\}\}$/.exec(include);
  const consumed = outputReference(`\${{ ${fromJson?.[1] ?? ""} }}`, "needs");
  expect(consumed).toEqual({ producer: "publish", output: "published" });
  expect([notify.needs].flat()).toContain("publish");
  // Each matrix job gets its own entry and nothing else.
  const announce = asRecord(
    asRecordArray(notify.steps, "notify steps").find((step) => step.id === "announce"),
    "the announce step"
  );
  expect(asRecord(announce.env, "announce env").RELEASE).toBe("${{ toJSON(matrix) }}");
});

/** The status functions of a job condition, which GitHub's expression library leaves to its host. */
const STATUS_FUNCTIONS = ["success", "failure", "cancelled", "always"];

/**
 * Whether GitHub runs a job whose `if:` is `condition`, evaluated by GitHub's own expression
 * library (@actions/expressions) over `contexts`, with the status functions answering as `status`
 * says. GitHub reads a condition that calls no status function as `success() && (condition)`;
 * rather than imitate that, this refuses such a condition.
 * @param {string} condition
 * @param {Record<string, unknown>} contexts
 * @param {{ success: boolean, failure: boolean, cancelled: boolean }} status
 */
function jobRuns(condition, contexts, status) {
  const { tokens } = new Lexer(condition.trim().replace(/^\$\{\{([\s\S]*)\}\}$/u, "$1")).lex();
  const callsStatus = tokens.some(
    (token, index) =>
      token.type === TokenType.IDENTIFIER &&
      STATUS_FUNCTIONS.includes(token.lexeme.toLowerCase()) &&
      tokens[index + 1]?.type === TokenType.LEFT_PAREN
  );
  if (!callsStatus) throw new Error(`${condition} calls no status function`);
  /** @type {Map<string, { name: string, minArgs: number, maxArgs: number, call: () => data.BooleanData }>} */
  const functions = new Map(
    STATUS_FUNCTIONS.map((name) => [
      name,
      {
        name,
        minArgs: 0,
        maxArgs: 0,
        call: () =>
          new data.BooleanData(name === "always" || status[/** @type {keyof typeof status} */ (name)]),
      },
    ])
  );
  const expression = new Parser(tokens, Object.keys(contexts), [...functions.values()]).parse();
  /** @type {unknown} */
  const context = JSON.parse(JSON.stringify(contexts), data.reviver);
  if (!(context instanceof data.Dictionary)) throw new Error("the contexts are not a dictionary");
  return truthy(new Evaluator(expression, context, functions).evaluate());
}

const ENTRY = '[{"tag":"@elmeragroup/fuse@v1.0.0"}]';

it.each([
  {
    // A dependent job's cancelled() stays false after its dependency hit `timeout-minutes`, as a
    // hosted run showed, so a timeout after a release reaches notify as this failure does, as long
    // as the runner delivered the output before the job ended, which the fixture supplies.
    case: "one package failed, or the publish job timed out, after another released",
    outputs: { published: ENTRY },
    status: { success: false, failure: true, cancelled: false },
    runs: true,
  },
  {
    case: "a run cancelled after a release",
    outputs: { published: ENTRY },
    status: { success: false, failure: false, cancelled: true },
    runs: false,
  },
  {
    case: "no published output",
    outputs: {},
    status: { success: true, failure: false, cancelled: false },
    runs: false,
  },
  {
    case: "nothing finished",
    outputs: { published: "[]" },
    status: { success: true, failure: false, cancelled: false },
    runs: false,
  },
])("announces only what finished, and not in a cancelled run: $case", ({ outputs, status, runs }) => {
  // Unit under test: the notify job's condition. Oracle: the rules scripts/RELEASE.md#slack-announcements
  // states, evaluated by GitHub's own expression library.
  const notify = asRecord(releaseJobs().notify, "notify");
  expect(jobRuns(asString(notify.if, "notify condition"), { needs: { publish: { outputs } } }, status)).toBe(
    runs
  );
});

it("runs one notify job per release and posts for one record tag at a time", () => {
  // Unit under test: publish-release.yml's notify strategy and concurrency. Oracle:
  // scripts/RELEASE.md#slack-announcements: a failed job stops no other, and a publication's
  // notify and a retry's for the same record wait for each other rather than replace each other.
  const notify = asRecord(releaseJobs().notify, "notify");
  expect(asRecord(notify.strategy, "notify strategy")["fail-fast"]).toBe(false);
  const concurrency = asRecord(notify.concurrency, "notify concurrency");
  expect(asString(concurrency.group, "notify concurrency group")).toMatch(/\$\{\{\s*matrix\.tag\s*\}\}/);
  expect(concurrency["cancel-in-progress"]).toBe(false);
  expect(concurrency.queue).toBe("max");
});

it("gives the publish job time for every releasable package's attempt", () => {
  // Unit under test: the publish job's `timeout-minutes`. Oracle: the workspace's releasable
  // packages, public or with a pack adapter, each attempted for up to scripts/release-supervise.ts's
  // ATTEMPT_TIMEOUT_MINUTES, then given ATTEMPT_GRACE_SECONDS after SIGTERM and the one second
  // Effect's spawner waits for the group after SIGKILL, plus the 10 minutes the job's checkout and
  // installs take.
  const releasable = Effect.runSync(readWorkspacePackages(repoRoot)).filter(
    (pkg) => pkg.visibility === "public" || existsSync(join(repoRoot, pkg.directory, RELEASE_ADAPTER))
  );
  expect(releasable.length, "the workspace releases at least one package").toBeGreaterThan(0);
  const publish = asRecord(releaseJobs().publish, "publish");
  const attemptSeconds = ATTEMPT_TIMEOUT_MINUTES * 60 + ATTEMPT_GRACE_SECONDS + 1;
  expect(Number(publish["timeout-minutes"]) * 60).toBeGreaterThanOrEqual(
    releasable.length * attemptSeconds + 10 * 60
  );
});

it("the local check gate is ci:checks without the e2e and packed-artifact tier", () => {
  // Unit under test: turbo.json's `check` aggregate. Oracle: the resolved ci:checks graph minus
  // the tasks this list names, which CI alone runs. `test:compare` is fuse-figma's self-check in
  // Chromium, which takes minutes, and `test:capture:sets` and `test:capture:facts` the two halves
  // of its capture check, which capture in Chromium. Fuse's no-op aggregate anchors are not gates.
  // React packs locally for size-limit. Other renderers only pack for the CI consumer checks.
  const ciOnly = [
    "test:e2e",
    "build:e2e",
    "test:compare",
    "test:capture:sets",
    "test:capture:facts",
    "test:packed-consumer",
    "package:check",
  ];
  const gates = (/** @type {string} */ aggregate) =>
    new Set(executableTaskIds(resolvedTasks(["run", aggregate])).filter((id) => !AGGREGATE_ANCHORS.has(id)));
  const full = gates("ci:checks");
  const local = gates("check");
  for (const task of ciOnly) {
    expect(
      [...full].some((id) => id.endsWith(`#${task}`)),
      `ci:checks must still run ${task}`
    ).toBe(true);
  }
  expect(local).toContain("@elmeragroup/fuse#size-limit");
  const expected = [...full].filter(
    (id) =>
      !ciOnly.some((task) => id.endsWith(`#${task}`)) &&
      (!id.endsWith("#pack") || id === "@elmeragroup/fuse#pack")
  );
  expect([...local].sort()).toEqual(expected.sort());
}, 60_000);

it("installs only the browsers each releasable package's packed gate launches", () => {
  // Unit under test: each releasable package's `install:packed-browsers` script, which its publish
  // attempt runs. Oracle: the browser types each package's own scripts import from playwright as
  // values, which are the engines its packed gate can launch. A browser the gate never launches
  // must not install, since a failed install of it would stop that package's release.
  for (const directory of ["packages/fuse", "packages/fuse-effect"]) {
    const manifest = asRecord(
      JSON.parse(readFileSync(join(repoRoot, directory, "package.json"), "utf8")),
      "manifest"
    );
    const script = asString(
      asRecord(manifest.scripts, "scripts")[PACKED_BROWSER_INSTALL],
      PACKED_BROWSER_INSTALL
    );
    const [command, verb, ...browsers] = script.split(" ").filter((word) => word !== "--with-deps");
    expect(`${command} ${verb}`, `${directory} installs through playwright`).toBe("playwright install");
    const launched = new Set(
      execFileSync("git", ["grep", "-h", "-E", '^import \\{[^}]*\\} from "playwright";', "--", "scripts"], {
        cwd: join(repoRoot, directory),
        encoding: "utf8",
      })
        .split("\n")
        .flatMap((line) => [...line.matchAll(/\b(chromium|firefox|webkit)\b/g)].map((match) => match[1]))
    );
    expect(new Set(browsers), `${directory} installs exactly the browsers it launches`).toEqual(launched);
  }
});

/** fuse-figma's Chromium jobs, each with the fuse-figma gates its legs run between them. */
const FIGMA_JOBS = [
  { job: "figma-compare", gates: ["@elmeragroup/fuse-figma#test:compare"] },
  {
    job: "figma-capture",
    gates: ["@elmeragroup/fuse-figma#test:capture:facts", "@elmeragroup/fuse-figma#test:capture:sets"],
  },
];

/** The pathspec file .github/scripts/figma-compare-affected.sh reads when its step sets no INPUTS. */
const DEFAULT_INPUTS = ".github/figma-compare-inputs.txt";

it.each(FIGMA_JOBS)(
  "the $job job schedules its fuse-figma gates and no other",
  ({ job, gates }) => {
    // Unit under test: the job's legs. Oracle: the gates listed above.
    // Its own runners keep the minutes-long Chromium run out of the browser job.
    const scheduled = executableTaskIds(scheduledTasks(job)).filter((id) => !id.endsWith("#build"));
    expect([...new Set(scheduled)].sort()).toEqual(gates);
    const others = executableTaskIds([...scheduledTasks("checks"), ...scheduledTasks("browser")]);
    for (const id of gates) expect(others).not.toContain(id);
  },
  30_000
);

it("the figma-capture sets legs capture every shard once", () => {
  // Unit under test: the shards the sets legs' commands pass. Oracle: `--shard <k>/<n>`
  // (scripts/capture.ts), where the n shards 1/n to n/n together hold every capture target. A
  // shard left out or repeated skips its targets silently, and any other argument, such as a set
  // name, narrows a leg to fewer targets, so parsing it throws.
  const shards = legCommands("figma-capture")
    .filter(({ turbo }) => turbo.includes("test:capture:sets"))
    .map(({ passThrough }) =>
      asString(
        parseArgs({
          args: passThrough,
          options: { shard: { type: "string" } },
          strict: true,
          allowPositionals: false,
        }).values.shard,
        "figma-capture sets leg --shard"
      )
    );
  expect(shards.length).toBeGreaterThan(1);
  const expected = shards.map((_, index) => `${String(index + 1)}/${String(shards.length)}`);
  expect([...shards].sort()).toEqual(expected.sort());
});

it.each(FIGMA_JOBS)(
  "the $job job's change gate covers every package and file its run needs",
  ({ job, gates }) => {
    // Unit under test: the pathspecs the job's affected step diffs. Oracles: the packages Turbo
    // schedules for the job's legs, the files Turbo hashes for the job's gates, and the local action
    // and scripts the job runs. Git matches the pathspecs, so a path the list leaves out or excludes
    // fails here. Every gate renders Fuse's build, so each must depend on it.
    const steps = requiredJobSteps(readWorkflow("merge"), job);
    const affected = asRecord(
      steps.find((step) => step.id === "affected"),
      `${job} affected step`
    );
    const env = affected.env === undefined ? {} : asRecord(affected.env, `${job} affected env`);
    const inputs = env.INPUTS === undefined ? DEFAULT_INPUTS : asString(env.INPUTS, `${job} INPUTS`);
    const pathspecs = readFileSync(join(repoRoot, inputs), "utf8")
      .split("\n")
      .filter((line) => line !== "" && !line.startsWith("#"));
    const covered = new Set(
      execFileSync(
        "git",
        ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...pathspecs],
        {
          cwd: repoRoot,
          encoding: "utf8",
        }
      )
        .split("\0")
        .filter((line) => line !== "")
    );
    const scheduled = scheduledTasks(job);
    const gateTasks = scheduled.filter((each) => gates.includes(asString(each.taskId, "task id")));
    for (const each of gateTasks) {
      expect(each.dependencies, `${asString(each.taskId, "task id")} must build Fuse first`).toContain(
        "@elmeragroup/fuse#build"
      );
    }
    const manifests = scheduled
      .filter((each) => asString(each.command, "task command") !== "<NONEXISTENT>")
      .map((each) => `${asString(each.directory, "task directory")}/package.json`);
    expect(manifests).toContain("packages/fuse/package.json");
    const localFiles = steps.flatMap((step) => {
      const uses = step.uses === undefined ? "" : asString(step.uses, "step uses");
      const run = step.run === undefined ? "" : asString(step.run, "step run");
      return [
        ...(uses.startsWith("./") ? [`${uses.slice(2)}/action.yml`] : []),
        ...[...run.matchAll(/\.github\/scripts\/[\w.-]+/g)].map(([path]) => path),
      ];
    });
    expect(localFiles).toContain(".github/actions/setup-playwright/action.yml");
    for (const path of [
      ...manifests,
      ...localFiles,
      inputs,
      ".github/workflows/merge.yml",
      "pnpm-lock.yaml",
    ]) {
      expect(covered, `${inputs} must cover ${path}`).toContain(path);
    }
    const hashed = gateTasks.flatMap((each) =>
      Object.keys(asRecord(each.inputs, "task inputs")).map((file) =>
        posix.join(asString(each.directory, "task directory"), file)
      )
    );
    expect(hashed.length).toBeGreaterThan(0);
    expect(
      [...new Set(hashed)].filter((path) => !covered.has(path)),
      `${inputs} must cover every file Turbo hashes for ${gates.join(" and ")}`
    ).toEqual([]);
  },
  30_000
);

/** The arguments that resolve the `turbo run test` graph. */
const TEST_GRAPH = ["run", "test"];

/**
 * A task's direct dependencies among resolved tasks.
 * @param {Record<string, unknown>[]} tasks
 * @param {string} taskId
 * @returns {string[]}
 */
function directDependencies(tasks, taskId) {
  const task = tasks.find((entry) => entry.taskId === taskId);
  if (task === undefined) throw new Error(`${taskId} is not in the resolved graph`);
  return Array.isArray(task.dependencies)
    ? task.dependencies.map((entry) => asString(entry, "dependency"))
    : [];
}

/**
 * Whether a task transitively depends on a prerequisite task among resolved tasks.
 * @param {Record<string, unknown>[]} tasks
 * @param {string} taskId
 * @param {string} prerequisite
 * @param {Set<string>} [seen]
 * @returns {boolean}
 */
function reaches(tasks, taskId, prerequisite, seen = new Set()) {
  if (seen.has(taskId)) return false;
  seen.add(taskId);
  return directDependencies(tasks, taskId).some(
    (dependency) => dependency === prerequisite || reaches(tasks, dependency, prerequisite, seen)
  );
}

it("builds @elmeragroup/fuse before the Fuse and app test tasks, including the app overrides", () => {
  // The root `test.dependsOn` names @elmeragroup/fuse#build, but both apps replace the array
  // with their own `["build"]`; the density tripwires then rely on the transitive edge.
  // @elmeragroup/color opts out deliberately; the next test pins that.
  for (const taskId of ["@elmeragroup/fuse#test", "docs#test", "static-theme#test"]) {
    expect(
      reaches(resolvedTasks(TEST_GRAPH), taskId, "@elmeragroup/fuse#build"),
      `${taskId} must transitively build @elmeragroup/fuse`
    ).toBe(true);
  }
}, 30_000);

it("runs the color package's unit tests without waiting on any other task", () => {
  // packages/color/turbo.json clears the root test edge to @elmeragroup/fuse#build, because
  // the color suites read only src/. Any edge would re-serialize them behind other work; the
  // reachability check names the Fuse build as the regression that matters most.
  expect(
    reaches(resolvedTasks(TEST_GRAPH), "@elmeragroup/color#test", "@elmeragroup/fuse#build"),
    "@elmeragroup/color#test must not wait for the Fuse build"
  ).toBe(false);
  expect(directDependencies(resolvedTasks(TEST_GRAPH), "@elmeragroup/color#test")).toEqual([]);
}, 30_000);

/**
 * Turbo reports input paths relative to the package owning the task.
 * @param {string} id
 */
function checkInputs(id) {
  const task = asRecord(
    resolvedTasks(["run", "check"]).find((entry) => entry.taskId === id),
    id
  );
  return Object.keys(asRecord(task.inputs, "inputs")).map((path) =>
    posix.join(asString(task.directory, "directory"), path)
  );
}

// Unit under test: Turbo's resolved cache inputs. Oracle: sources the suites import directly
// from other packages, even when they use fixture catalogs or in-memory infrastructure.
it.each([
  ["mcp#test", "packages/docs-catalog/src/href.ts"],
  ["@elmeragroup/deploy#test", "tooling/infra/src/azure/container-app-fields.ts"],
])(
  "%s tracks %s without waiting for docs or a renderer",
  (id, source) => {
    expect(checkInputs(id)).toContain(source);
    for (const task of ["docs#generate", "@elmeragroup/fuse#build", "@elmeragroup/fuse-effect#build"]) {
      expect(reaches(resolvedTasks(["run", "check"]), id, task), task).toBe(false);
    }
  },
  30_000
);

it.each(["test:browser", "type-check"])(
  "Effect %s tracks the React helpers its suites import",
  (task) => {
    const inputs = checkInputs(`@elmeragroup/fuse-effect#${task}`);
    expect(inputs).toContain("packages/fuse/test/chart/pie.ts");
    if (task === "type-check") expect(inputs).toContain("packages/fuse/scripts/browser-floor.ts");
  },
  30_000
);

it.each([
  ["@elmeragroup/fuse", "packages/fuse/src/components/button/button.browser.test.tsx"],
  ["@elmeragroup/fuse-effect", "packages/fuse-effect/test/button.browser.test.ts"],
])(
  "%s browser cases invalidate their suite and type check independently of the build",
  (renderer, file) => {
    expect(checkInputs(`${renderer}#test:browser`)).toContain(file);
    expect(checkInputs(`${renderer}#type-check`)).toContain(file);
    expect(checkInputs(`${renderer}#build`)).not.toContain(file);
  },
  30_000
);

it("runs docs build before type-check, not against the same .next", () => {
  const tasks = scheduledTasks("checks");
  const task = asRecord(
    tasks.find((entry) => entry.taskId === "docs#type-check"),
    "docs#type-check"
  );
  const dependencies = task.dependencies;
  if (!Array.isArray(dependencies)) {
    throw new Error("docs#type-check dependencies is not an array");
  }
  // `next build` deletes everything in .next except cache/dev/lock/trace before it
  // compiles, while `next typegen` creates .next/types and then writes into it. With no
  // edge between the two tasks, the build's clean can land in that window and typegen
  // dies with ENOENT on routes.d.ts (merge run 34702372072). One edge removes the race.
  expect(dependencies).toContain("docs#build");
});

it("the browser job schedules the browser, e2e and packed-consumer gates", () => {
  // The required gate inventory is independent of the workflow's task arguments and filters.
  const ids = executableTaskIds(scheduledTasks("browser")).filter((id) => BROWSER_JOB_GATE.test(id));
  expect([...new Set(ids)].sort()).toEqual([
    "@elmeragroup/fuse#test:browser",
    "@elmeragroup/fuse#test:packed-consumer",
    "@elmeragroup/fuse-effect#test:browser",
    "@elmeragroup/fuse-effect#test:packed-consumer",
    "@elmeragroup/pr-shots#test:e2e",
    "docs#test:e2e",
    "first-paint-next-pages#test:browser",
    "first-paint-react-router#test:browser",
    "first-paint-tanstack-start#test:browser",
    "fuse-parity#test:browser",
    "static-theme#test:browser",
  ]);
}, 30_000);

/**
 * The committed API files `docs#generate` writes: each component's api.json and each extra entry's
 * <entry>.api.json beside it.
 */
const DOCS_API_FILE = /^apps\/docs\/src\/app\/[^/]+\/components\/[^/]+\/(?:[^/]+\.)?api\.json$/;

/**
 * The tasks that read the docs API files through `dependencyOutputs` inputs. Turbo's dry run omits
 * those inputs, so the check names them here.
 */
const DOCS_API_READERS = ["@elmeragroup/fuse-figma#test", "@elmeragroup/oxlint-plugin-fuse#test"];

it("orders every task that reads the docs API files after docs#generate in the check graph", () => {
  // Unit under test: the task graph Turbo resolves for `check`. Oracles: the readers named above,
  // and the files Turbo hashes for each task through a glob it declares. apps/docs/turbo.json says
  // why a reader that runs beside docs#generate can read a file missing or cut short. Turbo's
  // default inputs hash a whole package, which says nothing about what a task reads, so only a
  // positive declared glob counts: not `$TURBO_DEFAULT$` and not a `!` exclusion.
  const tasks = resolvedTasks(["run", "check"]);
  const runnable = new Set(executableTaskIds(tasks));
  for (const taskId of ["docs#generate", ...DOCS_API_READERS]) {
    expect(runnable, `${taskId} must run a script in the check graph`).toContain(taskId);
  }
  const globReaders = tasks
    .filter((task) => {
      const taskId = asString(task.taskId, "task id");
      if (taskId === "docs#generate" || !runnable.has(taskId)) return false;
      const declared = asRecord(task.resolvedTaskDefinition, "resolved task definition").inputs;
      const directory = asString(task.directory, "task directory");
      const globs = (Array.isArray(declared) ? declared : [])
        .map((glob) => asString(glob, "declared input"))
        .filter((glob) => glob !== "$TURBO_DEFAULT$" && !glob.startsWith("!"))
        // Turbo reads `\\(` as a literal parenthesis; Node's matchesGlob takes a class for it.
        .map((glob) => posix.join(directory, glob.replace(/\\(.)/g, "[$1]")));
      return Object.keys(asRecord(task.inputs, "task inputs"))
        .map((file) => posix.join(directory, file))
        .some((path) => DOCS_API_FILE.test(path) && globs.some((glob) => posix.matchesGlob(path, glob)));
    })
    .map((task) => asString(task.taskId, "task id"));
  for (const taskId of new Set([...DOCS_API_READERS, ...globReaders])) {
    expect(
      reaches(tasks, taskId, "docs#generate"),
      `${taskId} reads the docs API files, so it must depend on docs#generate`
    ).toBe(true);
  }
}, 30_000);
