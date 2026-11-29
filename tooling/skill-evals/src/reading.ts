/**
 * The blind reading's two commands. `--package` writes what the reviewers get: each trap cell's app
 * and each planted app under a random id, arms and models shuffled together, with the rubrics and
 * the pinned docs, and a key that maps the ids back, written outside the folder. `--scores` imports
 * the reviewers' locked score files against the key, reports the planted apps, the arm guesses, the
 * agreement and the disputes, and applies the rule only once the reading counts.
 */

import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Schema from "effect/Schema";
import { randomBytes, randomInt } from "node:crypto";

import { cellStates } from "./cell-state.ts";
import { readSources } from "./check-app.ts";
import { filesReachedFrom } from "./checks.ts";
import { renderFreeze } from "./freeze.ts";
import { pinFuse } from "./fuse-pin.ts";
import { isInside, scrubEnvironment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";
import { loadPlanted } from "./planted.ts";
import { buildPlanted } from "./preflight.ts";
import { loadRubrics } from "./rubric.ts";
import { EvalsUnstartable } from "./run-evals.ts";
import { poolPasses, readPasses } from "./run-plan.ts";
import type { CellRecord } from "./run-plan.ts";
import {
  ReadingKey,
  readingStops,
  renderReading,
  scoreFileProblems,
  ScoreFile,
  scoreReading,
} from "./scores.ts";
import type { KeyEntry, ReadingResult } from "./scores.ts";
import { SkillName } from "./task.ts";
import { decideVerdict, extensionTasks, isSettled, renderVerdict } from "./verdict.ts";
import type { Reading } from "./verdict.ts";

/** The theming trap shows the reviewer the agent's final message beside its app. */
const MESSAGE_TASK = "trap-theming-scope-overlay";
const SKILL_URI = /skill:\/\/[^\s"'`)\]]*/gu;
const SKILL_NAMES = new RegExp(SkillName.literals.join("|"), "gu");
const REMOVED = "[removed]";
/** Every packaged file gets this time, so no time says when or in which order an app was made. */
const FIXED_TIME = new Date("2000-01-01T00:00:00.000Z");
const TEXT_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".mts",
  ".css",
  ".html",
  ".json",
  ".md",
  ".svg",
  ".map",
  ".txt",
]);

/**
 * A text with the skill names and `skill://` URIs taken out, which would tell a reviewer the arm.
 *
 * @param text - A file's text or the agent's final message.
 * @returns The text, and how many names and URIs it lost.
 */
export function redactSkills(text: string) {
  let removed = 0;
  const out = text
    .replace(SKILL_URI, () => {
      removed += 1;
      return REMOVED;
    })
    .replace(SKILL_NAMES, () => {
      removed += 1;
      return REMOVED;
    });
  return { text: out, removed };
}

/** A new id: ten hex characters from the system's random source. */
const randomId = () => randomBytes(5).toString("hex");

/** A copy of the items in a random order, from the system's random source. */
function shuffled<A>(items: readonly A[]): readonly A[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1);
    const here = copy[index];
    const there = copy[swap];
    if (here === undefined || there === undefined) continue;
    copy[index] = there;
    copy[swap] = here;
  }
  return copy;
}

/** The folder a pass keeps a cell's app in. */
function keptApp(pass: string, cell: CellRecord, path: Path.Path): string {
  return path.join(
    pass,
    cell.task,
    `${cell.arm}-${String(cell.repeat)}${cell.attempt === 0 ? "" : `-rerun-${String(cell.attempt)}`}`,
    "app"
  );
}

/**
 * The app files a reviewer gets, by their path from the app root: `index.html`, `package.json`,
 * the Vite config and the TypeScript configs at the root, everything under `src/` and `dist/`, and
 * each other file the Vite config reaches through relative imports, such as a plugin in `build/`,
 * without which the app does not build.
 */
const packagedFiles = Effect.fn("reading.packagedFiles")(function* (app: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const sources = yield* readSources(app);
  const configs = sources.flatMap((file) =>
    /^vite\.config\.[cm]?[jt]s$/u.test(file.path) ? [file.path] : []
  );
  const reached = filesReachedFrom(sources, configs);
  const files: string[] = [];
  const walk = (relative: readonly string[]): Effect.Effect<void, PlatformError.PlatformError> =>
    Effect.gen(function* () {
      for (const entry of yield* fs.readDirectoryEntries(path.join(app, ...relative))) {
        const segments = [...relative, entry.name];
        if (entry.type === "Directory") {
          if (entry.name !== "node_modules") yield* walk(segments);
        } else if (entry.type === "File") files.push(segments.join("/"));
      }
    });
  yield* walk([]);
  return files.filter((file) => {
    const [top] = file.split("/");
    if (top === "src" || top === "dist") return true;
    if (file.includes("/")) return reached.has(file);
    return (
      file === "index.html" ||
      file === "package.json" ||
      /^vite\.config\.[cm]?[jt]s$/u.test(file) ||
      /^tsconfig(?:\.[\w-]+)?\.json$/u.test(file) ||
      reached.has(file)
    );
  });
});

/** Copies an app's packaged files into the reading, its texts redacted, every time fixed. */
const copyPackaged = Effect.fn("reading.copyPackaged")(function* (from: string, to: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  let removed = 0;
  for (const file of (yield* packagedFiles(from)).sort()) {
    const target = path.join(to, ...file.split("/"));
    yield* fs.makeDirectory(path.dirname(target), { recursive: true });
    if (TEXT_EXTENSIONS.has(path.extname(file))) {
      const redacted = redactSkills(yield* fs.readFileString(path.join(from, ...file.split("/"))));
      removed += redacted.removed;
      yield* fs.writeFileString(target, redacted.text);
    } else yield* fs.copyFile(path.join(from, ...file.split("/")), target);
  }
  return removed;
});

/** Sets every file and folder under a folder to the fixed time, the folder included. */
const fixTimes = Effect.fn("reading.fixTimes")(function* (directory: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const walk = (current: string): Effect.Effect<void, PlatformError.PlatformError> =>
    Effect.gen(function* () {
      for (const entry of yield* fs.readDirectoryEntries(current)) {
        const child = path.join(current, entry.name);
        if (entry.type === "Directory") yield* walk(child);
        yield* fs.utimes(child, FIXED_TIME, FIXED_TIME);
      }
    });
  yield* walk(directory);
  yield* fs.utimes(directory, FIXED_TIME, FIXED_TIME);
});

const PriorKey = Schema.decodeEffect(Schema.fromJsonString(ReadingKey));

/**
 * Packages the trap cells of pooled passes, and the planted apps, for one blind reading.
 *
 * @param passDirectories - The passes, which must pool for the plan.
 * @param outDirectory - The reading's folder, which must not exist, and must lie outside the
 *   checkout and every pass.
 * @param readBefore - Keys of earlier readings, whose cells this one leaves out, so an extension's
 *   reading holds only the new cells.
 * @param plantedDirectory - The planted apps' folder, `fixtures/planted` in the package.
 * @param contents - `cells-and-planted` for a reading of a run, or `planted-only` for the dry
 *   reading that proves the rubrics and the reviewers on the planted apps before any money is spent.
 * @param repoRoot - The checkout.
 * @returns The reading's folder and the key's path, outside it.
 */
export const packageReading = Effect.fn("packageReading")(
  function* (
    passDirectories: readonly string[],
    outDirectory: string,
    readBefore: readonly string[],
    plantedDirectory: string,
    contents: "cells-and-planted" | "planted-only",
    repoRoot: string
  ) {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const refused = (cause: { readonly message: string }) => new EvalsUnstartable({ message: cause.message });
    const pool = yield* poolPasses(yield* readPasses(passDirectories));
    const out = path.resolve(outDirectory);
    const keyFile = `${out}.key.json`;
    for (const folder of [repoRoot, ...pool.passes.map((pass) => pass.directory)]) {
      const real = yield* fs.realPath(folder).pipe(Effect.orElseSucceed(() => folder));
      if (isInside(real, out) || isInside(folder, out))
        return yield* refused({
          message: `--out must be outside ${folder}, which a reviewer must not reach.`,
        });
    }
    if (yield* fs.exists(out).pipe(Effect.orElseSucceed(() => false)))
      return yield* refused({ message: `${out} already exists. Each reading writes a new folder.` });
    if (yield* fs.exists(keyFile).pipe(Effect.orElseSucceed(() => false)))
      return yield* refused({ message: `${keyFile} already exists.` });
    const [first] = pool.passes;
    if (first === undefined) return yield* refused({ message: "Name at least one pass folder." });
    const rubricsDirectory = path.join(first.directory, "inputs/rubrics");
    const rubrics = yield* loadRubrics(rubricsDirectory, pool.plan.tasks).pipe(Effect.mapError(refused));

    const before = new Set<string>();
    for (const file of readBefore) {
      const key = yield* fs.readFileString(file).pipe(Effect.flatMap(PriorKey), Effect.mapError(refused));
      for (const entry of key.entries)
        if (entry.kind === "cell")
          before.add(`${entry.model}\n${entry.task}\n${entry.arm}\n${String(entry.repeat)}`);
    }

    // A cell goes in when it is finished, its agent finished cleanly and every script check passed:
    // only the reading can still decide it. Any other cell fails without a reading.
    const cells = (contents === "planted-only" ? [] : pool.passes).flatMap((pass) =>
      [...cellStates(pass.record.cells, pool.plan.reruns).values()].flatMap((state) => {
        if (state._tag !== "finished" || !state.passed) return [];
        const cell = state.last;
        if (!pool.plan.tasks.includes(cell.task)) return [];
        if (before.has(`${pass.record.model}\n${cell.task}\n${cell.arm}\n${String(cell.repeat)}`)) return [];
        return [{ pass, cell }];
      })
    );
    const planted = (yield* loadPlanted(plantedDirectory).pipe(Effect.mapError(refused))).filter((app) =>
      pool.plan.tasks.includes(app.task)
    );
    for (const app of planted) {
      const rules = rubrics.get(app.task)?.rules.map((rule) => rule.id) ?? [];
      if (app.breaks !== undefined && app.breaks !== null && !rules.includes(app.breaks))
        return yield* refused({
          message: `The planted app ${app.name} breaks ${app.breaks}, which the ${app.task} rubric has no rule for.`,
        });
    }

    type Item =
      | { readonly kind: "cell"; readonly pass: (typeof cells)[number]["pass"]; readonly cell: CellRecord }
      | { readonly kind: "planted"; readonly app: (typeof planted)[number] };
    const items = shuffled<Item>([
      ...cells.map(({ pass, cell }) => ({ kind: "cell" as const, pass, cell })),
      ...planted.map((app) => ({ kind: "planted" as const, app })),
    ]);
    const reading = randomId();
    const ids = new Set<string>();
    const nextId = () => {
      let id = randomId();
      while (ids.has(id)) id = randomId();
      ids.add(id);
      return id;
    };
    const env = (yield* pinFuse(
      first.record.freeze.pinnedFuse,
      scrubEnvironment(process.env, [repoRoot]),
      "allow-pinned"
    ).pipe(Effect.mapError(refused))).env;
    yield* fs.makeDirectory(path.join(out, "apps"), { recursive: true });
    const entries: KeyEntry[] = [];
    let removed = 0;
    for (const item of items) {
      const id = nextId();
      const target = path.join(out, "apps", id);
      if (item.kind === "cell") {
        const { cell, pass } = item;
        removed += yield* copyPackaged(keptApp(pass.directory, cell, path), target);
        if (cell.task === MESSAGE_TASK) {
          const message =
            cell.agent?.run.ending._tag === "result"
              ? cell.agent.run.ending.finalMessage
              : "(The agent sent no final message.)";
          const redacted = redactSkills(message);
          removed += redacted.removed;
          yield* fs.writeFileString(path.join(target, "final-message.md"), `${redacted.text}\n`);
        }
        entries.push({
          id,
          kind: "cell",
          task: cell.task,
          pass: pass.directory,
          model: pass.record.model,
          arm: cell.arm,
          repeat: cell.repeat,
          attempt: cell.attempt,
        });
      } else {
        const { app } = item;
        const task = pool.tasks.find((entry) => entry.id === app.task);
        if (task === undefined) return yield* refused({ message: `The plan's tasks have no ${app.task}.` });
        const built = yield* Effect.scoped(
          Effect.gen(function* () {
            const { directory, result } = yield* buildPlanted(app, task, env);
            if (
              result._tag !== "checked" ||
              !result.checks.some((check) => check.id === "build" && check.passed)
            )
              return yield* refused({
                message: `The planted app ${app.name} does not build. Run --preflight.`,
              });
            return yield* copyPackaged(directory, target);
          })
        );
        removed += built;
        if (app.task === MESSAGE_TASK)
          yield* fs.writeFileString(
            path.join(target, "final-message.md"),
            `${app.message ?? "(The agent sent no final message.)"}\n`
          );
        entries.push({
          id,
          kind: "planted",
          task: app.task,
          name: app.name,
          expect: app.expect,
          breaks: app.breaks ?? null,
        });
      }
    }
    yield* fs.makeDirectory(path.join(out, "rubrics"));
    for (const task of pool.plan.tasks)
      yield* fs.copyFile(path.join(rubricsDirectory, `${task}.md`), path.join(out, "rubrics", `${task}.md`));
    yield* fs.makeDirectory(path.join(out, "docs"));
    yield* fs.copyFile(
      path.join(first.directory, "inputs/catalog.json"),
      path.join(out, "docs/catalog.json")
    );
    const apps = entries
      .map((entry) => ({ id: entry.id, task: entry.task }))
      .toSorted((a, b) => (a.id < b.id ? -1 : 1));
    yield* fs.writeFileString(
      path.join(out, "reading.json"),
      `${yield* encodeJsonText({ reading, apps })}\n`
    );
    const template = {
      reading,
      reviewer: "",
      scores: apps.map((app) => ({
        id: app.id,
        armGuess: null,
        rules: Object.fromEntries(
          (rubrics.get(app.task)?.rules ?? []).map((rule) => [rule.id, { result: null, evidence: "" }])
        ),
      })),
    };
    yield* fs.writeFileString(path.join(out, "scores-template.json"), `${yield* encodeJsonText(template)}\n`);
    yield* fixTimes(out);
    const key = {
      reading,
      passes: pool.passes.map((pass) => pass.directory),
      rules: Object.fromEntries(
        [...rubrics].map(([task, rubric]) => [task, rubric.rules.map((rule) => rule.id)])
      ),
      entries,
    } satisfies ReadingKey;
    yield* fs.writeFileString(keyFile, `${yield* encodeJsonText(key)}\n`);
    yield* Console.log(
      [
        `Reading ${reading}: ${String(cells.length)} cell(s) and ${String(planted.length)} planted app(s) in ${out}`,
        `${String(removed)} skill name(s) and skill:// URI(s) removed from the apps and messages.`,
        `The key is ${keyFile}. Keep it from the reviewers until every score file is locked.`,
      ].join("\n")
    );
    return { out, keyFile };
  },
  Effect.scoped,
  Effect.mapError((cause: { readonly _tag: string; readonly message: string }) =>
    Schema.is(EvalsUnstartable)(cause) ? cause : new EvalsUnstartable({ message: cause.message })
  )
);

/** The import found the reading does not count, or the rule gives no verdict yet. */
export class ReadingOpen extends Schema.TaggedError<ReadingOpen>()("ReadingOpen", {
  message: Schema.String,
}) {}

/**
 * Imports the locked score files of one or more readings, reports each reading, and, when every
 * reading counts, applies the rule to the pooled passes with the reading's results.
 *
 * @param keyFiles - The readings' keys.
 * @param scoreFiles - The score files, each naming its reading; per reading the first two named are
 *   the full ones and any later one is a tie-break.
 * @returns The report's markdown, also printed and written beside the first key, or `ReadingOpen`
 *   when a reading does not count or a skill has no verdict.
 */
export const importScores = Effect.fn("importScores")(function* (
  keyFiles: readonly string[],
  scoreFiles: readonly string[]
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const refused = (message: string) => new EvalsUnstartable({ message });
  const keys = yield* Effect.forEach(
    keyFiles,
    (file) =>
      fs.readFileString(file).pipe(
        Effect.flatMap(PriorKey),
        Effect.mapError((cause) => refused(`${file} is no reading key: ${cause.message}`))
      ),
    { concurrency: 1 }
  );
  if (keys.length === 0) return yield* refused("Name each reading's key with --key.");
  const scored = yield* Effect.forEach(
    scoreFiles,
    (file) =>
      fs.readFileString(file).pipe(
        Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(ScoreFile))),
        Effect.mapBoth({
          onSuccess: (scores) => ({ file, scores }),
          onFailure: (cause) => refused(`${file} is no score file: ${cause.message}`),
        })
      ),
    { concurrency: 1 }
  );
  const unknown = scored.filter((file) => !keys.some((key) => key.reading === file.scores.reading));
  const problems = [
    ...unknown.map((file) => `${file.file} scores the reading ${file.scores.reading}, which no key names`),
    ...keys.flatMap((key) =>
      scoreFileProblems(
        key,
        scored.filter((file) => file.scores.reading === key.reading)
      )
    ),
  ];
  if (problems.length > 0)
    return yield* refused(`The score files cannot be imported:\n- ${problems.join("\n- ")}`);

  const results: ReadingResult[] = keys.map((key) =>
    scoreReading(
      key,
      scored.filter((file) => file.scores.reading === key.reading)
    )
  );
  const stops = results.flatMap((result) =>
    readingStops(result).map((stop) => `reading ${result.reading}: ${stop}`)
  );
  const sections = results.flatMap((result) => [...renderReading(result), ""]);
  const reportFile = keyFiles[0]?.replace(/\.key\.json$|\.json$/u, "") ?? "reading";
  const write = (text: string) =>
    fs
      .writeFileString(`${reportFile}.report.md`, text)
      .pipe(Effect.mapError((cause) => refused(cause.message)));
  if (stops.length > 0) {
    const text = [
      "# Fuse skill evals: the blind reading",
      "",
      ...sections,
      "**The reading does not count yet:**",
      "",
      ...stops.map((stop) => `- ${stop}`),
      "",
    ].join("\n");
    yield* Console.log(text);
    yield* write(text);
    return yield* new ReadingOpen({ message: `The reading does not count yet:\n- ${stops.join("\n- ")}` });
  }

  if (keys.every((key) => key.entries.every((entry) => entry.kind === "planted"))) {
    const text = [
      "# Fuse skill evals: the dry reading",
      "",
      ...sections,
      "The reviewers scored every planted app as its label says. A dry reading holds no cells, so it gives no verdict.",
      "",
    ].join("\n");
    yield* Console.log(text);
    yield* write(text);
    return text;
  }

  // The reading counts: each cell it holds passes when every rule passed by majority.
  const byCell = new Map<string, "pass" | "fail">();
  for (const [key, result] of keys.map((entry, index) => [entry, results[index]] as const)) {
    for (const entry of key.entries) {
      if (entry.kind !== "cell" || result === undefined) continue;
      const rules = [...(result.majority.get(entry.id)?.values() ?? [])];
      byCell.set(
        `${entry.model}\n${entry.task}\n${entry.arm}\n${String(entry.repeat)}\n${String(entry.attempt)}`,
        rules.every((rule) => rule === "pass") ? "pass" : "fail"
      );
    }
  }
  const readingOf: Reading = (model, cell) =>
    byCell.get(`${model}\n${cell.task}\n${cell.arm}\n${String(cell.repeat)}\n${String(cell.attempt)}`) ??
    "unread";
  const pool = yield* poolPasses(yield* readPasses([...new Set(keys.flatMap((key) => key.passes))]));
  const verdict = decideVerdict(
    pool.plan,
    pool.tasks,
    pool.passes.map((pass) => pass.record),
    readingOf
  );
  const extension = extensionTasks(verdict);
  const base = pool.passes.find((pass) => pass.record.execution.round === "base");
  const text = [
    "# Fuse skill evals: the blind reading and the verdict",
    "",
    ...sections,
    ...renderVerdict(verdict),
    "",
    ...(extension.length === 0 || base === undefined
      ? []
      : [
          "Run the extension, then package its cells with `--read-before` this reading's key:",
          "",
          "```sh",
          `pnpm skill-evals --extend ${path.dirname(base.directory)} ${extension.map((task) => `--task ${task}`).join(" ")}`,
          "```",
          "",
        ]),
    ...(base === undefined ? [] : renderFreeze(base.record.freeze)),
    "",
  ].join("\n");
  yield* Console.log(text);
  yield* write(text);
  if (!isSettled(verdict)) return yield* new ReadingOpen({ message: "A skill has no verdict yet." });
  return text;
});
