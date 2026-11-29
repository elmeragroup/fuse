/**
 * The blind reading's three commands. `--package` writes what the reviewers get: each trap cell's
 * app and each planted app under a random id, arms and models shuffled together, with the rubrics
 * and the pinned docs, and a key that maps the ids back, written outside the folder. It copies only
 * the file kinds `PACKAGED` lists, then scans every app's text for a marker of the arm and stops
 * on a hit; `--scan` scans a package again after a person has edited it. `--scores` imports the
 * reviewers' locked score files against the key, reports the reading's gates, and applies the rule
 * only once the reading counts.
 */

import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Schema from "effect/Schema";
import { randomBytes, randomInt } from "node:crypto";
import { homedir } from "node:os";

import { cellStates } from "./cell-state.ts";
import { renderFreeze, sha256Text } from "./freeze.ts";
import { pinFuse } from "./fuse-pin.ts";
import { isInside, scrubEnvironment } from "./isolation.ts";
import { encodeJsonText } from "./json-text.ts";
import { loadPlanted } from "./planted.ts";
import { buildPlanted } from "./preflight.ts";
import { loadRubrics } from "./rubric.ts";
import { EvalsUnstartable } from "./run-evals.ts";
import { poolPasses, readPasses } from "./run-plan.ts";
import type { CellRecord, ReadPass } from "./run-plan.ts";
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
const MESSAGE_FILE = "final-message.md";
/** Every packaged file gets this time, so no time says when or in which order an app was made. */
const FIXED_TIME = new Date("2000-01-01T00:00:00.000Z");
const FUSE_PACKAGE = "@elmeragroup/fuse";
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

/**
 * The file kinds a reviewer gets of an app, by its path from the app root. Nothing else is copied:
 * no source map, no Markdown or text file, no lockfile and no configuration but Vite's.
 */
const PACKAGED = {
  /** Files at the app's root, by name. */
  root: [/^index\.html$/u, /^package\.json$/u, /^vite\.config\.[cm]?[jt]s$/u],
  /** Source and style files under `src/`, by extension. */
  src: [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".css"],
  /** The built page, its scripts, styles and static assets under `dist/`, by extension. */
  dist: [
    ".html",
    ".js",
    ".mjs",
    ".css",
    ".svg",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".avif",
    ".ico",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
  ],
} as const;

/** The packaged kinds that are not text, which the scan skips. */
const BINARY = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
]);

/** Whether a file of an app, by its path from the app root, is a kind `PACKAGED` lists. */
function isPackaged(file: string, path: Path.Path): boolean {
  const [top, ...rest] = file.split("/");
  if (rest.length === 0) return PACKAGED.root.some((name) => name.test(file));
  const extension = path.extname(file);
  if (top === "src") return PACKAGED.src.some((kind) => kind === extension);
  if (top === "dist") return PACKAGED.dist.some((kind) => kind === extension);
  return false;
}

/**
 * The texts that would tell a reviewer the arm, the model or the run: the skill names, `skill://`,
 * `SKILL.md`, `with-skill`, each model id and its family name, the passes' folders and the home
 * folder. The scan also looks for the word `skill` itself; it never looks for `baseline`, a CSS value.
 *
 * @param models - The plan's model ids.
 * @param folders - The passes' folders, and the folders their apps were kept in.
 * @param home - The home folder.
 * @returns The texts, without repeats.
 */
function readingMarkers(
  models: readonly string[],
  folders: readonly string[],
  home: string
): readonly string[] {
  const families = models.flatMap((model) =>
    model.split("-").filter((segment) => /^[a-z]+$/u.test(segment) && segment !== "claude")
  );
  return [
    ...new Set([
      ...SkillName.literals,
      "skill://",
      "SKILL.md",
      "with-skill",
      ...models,
      ...families,
      ...folders,
      home,
    ]),
  ];
}

const SKILL_WORD = /\bskills?\b/iu;

/** One line of a packaged file, or a path in the package, that names a marker. */
type MarkerHit = { readonly file: string; readonly line: number | "path"; readonly marker: string };

/**
 * Every line of every text file under a reading's `apps/` folder that names a marker.
 *
 * @param out - The reading's folder.
 * @param markers - The texts to look for, matched without regard to case, and the word `skill`.
 * @returns Each hit, by the file's path from the reading's folder, in path order.
 */
const scanApps = Effect.fn("reading.scanApps")(function* (out: string, markers: readonly string[]) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const lowered = markers.map((marker) => ({ marker, lower: marker.toLowerCase() }));
  const named = (text: string) => {
    const lower = text.toLowerCase();
    return [
      ...lowered.flatMap((marker) => (lower.includes(marker.lower) ? [marker.marker] : [])),
      ...(SKILL_WORD.test(text) ? ["the word skill"] : []),
    ];
  };
  const hits: MarkerHit[] = [];
  const walk = (relative: readonly string[]): Effect.Effect<void, PlatformError.PlatformError> =>
    Effect.gen(function* () {
      const entries = yield* fs.readDirectoryEntries(path.join(out, ...relative));
      for (const entry of [...entries].sort((a, b) => (a.name < b.name ? -1 : 1))) {
        const segments = [...relative, entry.name];
        for (const marker of named(entry.name)) hits.push({ file: segments.join("/"), line: "path", marker });
        if (entry.type === "Directory") {
          yield* walk(segments);
          continue;
        }
        if (entry.type !== "File" || BINARY.has(path.extname(entry.name))) continue;
        const lines = (yield* fs.readFileString(path.join(out, ...segments))).split("\n");
        lines.forEach((text, index) => {
          for (const marker of named(text)) hits.push({ file: segments.join("/"), line: index + 1, marker });
        });
      }
    });
  yield* walk(["apps"]);
  return hits;
});

/** The scan's hits as the refusal prints them. */
const hitLines = (hits: readonly MarkerHit[]) =>
  hits.map((hit) =>
    hit.line === "path"
      ? `${hit.file} names ${hit.marker} in its path`
      : `${hit.file}:${String(hit.line)} names ${hit.marker}`
  );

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

/** The folder a pass keeps a cell's app in; a rescore's cells are kept in the pass it scored. */
function keptApp(pass: ReadPass, cell: CellRecord, path: Path.Path): string {
  return path.join(
    pass.kept,
    cell.task,
    `${cell.arm}-${String(cell.repeat)}${cell.attempt === 0 ? "" : `-rerun-${String(cell.attempt)}`}`,
    "app"
  );
}

/** Every file under a folder, by its path from it, `node_modules` left out. */
const filesUnder = Effect.fn("reading.filesUnder")(function* (directory: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const files: string[] = [];
  const walk = (relative: readonly string[]): Effect.Effect<void, PlatformError.PlatformError> =>
    Effect.gen(function* () {
      for (const entry of yield* fs.readDirectoryEntries(path.join(directory, ...relative))) {
        const segments = [...relative, entry.name];
        if (entry.type === "Directory") {
          if (entry.name !== "node_modules") yield* walk(segments);
        } else if (entry.type === "File") files.push(segments.join("/"));
      }
    });
  yield* walk([]);
  return files.sort();
});

const PackageManifest = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));
const DependencyMap = Schema.Record(Schema.String, Schema.String);

/** A `package.json` text with every dependency on Fuse set to the pinned version, or the text as it is. */
function pinManifest(text: string, version: string): string {
  const manifest = Schema.decodeOption(PackageManifest)(text);
  if (manifest._tag === "None") return text;
  const pinned = Object.fromEntries(
    Object.entries(manifest.value).map(([field, value]) => {
      const dependencies = DEPENDENCY_FIELDS.includes(field)
        ? Schema.decodeUnknownOption(DependencyMap)(value)
        : undefined;
      if (dependencies === undefined || dependencies._tag === "None") return [field, value];
      return [
        field,
        Object.fromEntries(
          Object.entries(dependencies.value).map(([name, range]) => [
            name,
            name === FUSE_PACKAGE ? version : range,
          ])
        ),
      ];
    })
  );
  return `${JSON.stringify(pinned, null, 2)}\n`;
}

/** Copies the `PACKAGED` files of an app into the reading, its `package.json` pinned to the version. */
const copyPackaged = Effect.fn("reading.copyPackaged")(function* (from: string, to: string, version: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  for (const file of (yield* filesUnder(from)).filter((entry) => isPackaged(entry, path))) {
    const source = path.join(from, ...file.split("/"));
    const target = path.join(to, ...file.split("/"));
    yield* fs.makeDirectory(path.dirname(target), { recursive: true });
    if (file === "package.json")
      yield* fs.writeFileString(target, pinManifest(yield* fs.readFileString(source), version));
    else yield* fs.copyFile(source, target);
  }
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
 * @param passDirectories - The passes, which must pool for the plan. A rescore folder stands for
 *   the pass it scored: its checks decide which cells go in, and the pass's own folder gives the
 *   frozen inputs and the apps.
 * @param outDirectory - The reading's folder, which must not exist, and must lie outside the
 *   checkout and every pass.
 * @param readBefore - Keys of earlier readings, whose cells this one leaves out, so an extension's
 *   reading holds only the new cells.
 * @param plantedDirectory - The planted apps' folder, `fixtures/planted` in the package.
 * @param contents - `cells-and-planted` for a reading of a run, or `planted-only` for the dry
 *   reading that proves the rubrics and the reviewers on the planted apps before any money is spent.
 * @param repoRoot - The checkout.
 * @returns The reading's folder and the key's path, outside it, or `EvalsUnstartable` when the
 *   inputs are refused or the written package names a marker of the arm.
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
    for (const folder of [repoRoot, ...pool.passes.flatMap((pass) => [pass.directory, pass.kept])]) {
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
    const rubricsDirectory = path.join(first.kept, "inputs/rubrics");
    const rubrics = yield* loadRubrics(rubricsDirectory, pool.plan.tasks).pipe(Effect.mapError(refused));
    // The reviewers score the rubrics the freeze recorded, byte for byte.
    const recorded = new Map(first.record.freeze.hashes.map((input) => [input.name, input.sha256]));
    const rubricDigests: string[] = [];
    for (const task of pool.plan.tasks) {
      const name = `rubrics/${task}.md`;
      const now = sha256Text(
        yield* fs.readFileString(path.join(rubricsDirectory, `${task}.md`)).pipe(Effect.mapError(refused))
      );
      const before = recorded.get(name);
      if (before === undefined)
        return yield* refused({ message: `The freeze of ${first.directory} records no digest for ${name}.` });
      if (before !== now)
        return yield* refused({
          message: `${path.join(rubricsDirectory, `${task}.md`)} differs from the rubric the freeze recorded, so the reading would score other rules than the run froze.`,
        });
      rubricDigests.push(`${name} ${now}`);
    }
    const rubricsDigest = sha256Text(rubricDigests.join("\n"));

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
    for (const { pass, cell } of cells) {
      const page = path.join(keptApp(pass, cell, path), "dist/index.html");
      if (!(yield* fs.exists(page).pipe(Effect.orElseSucceed(() => false))))
        return yield* refused({
          message: `${page} is missing, so the reviewers would get no built app for a cell the checks passed.`,
        });
    }
    const planted = (yield* loadPlanted(plantedDirectory).pipe(Effect.mapError(refused))).filter((app) =>
      pool.plan.tasks.includes(app.task)
    );
    for (const app of planted) {
      const rules = rubrics.get(app.task)?.rules.map((rule) => rule.id) ?? [];
      if (app.expect === "fail" && (app.breaks === undefined || app.breaks === null))
        return yield* refused({
          message: `The planted app ${app.name} expects a fail and its label names no rule it breaks. Name one of the ${app.task} rubric's rules in its breaks: ${rules.join(", ")}.`,
        });
      if (app.breaks !== undefined && app.breaks !== null && !rules.includes(app.breaks))
        return yield* refused({
          message: `The planted app ${app.name} breaks ${app.breaks}, which the ${app.task} rubric has no rule for.`,
        });
    }

    type Item =
      | { readonly kind: "cell"; readonly pass: ReadPass; readonly cell: CellRecord }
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
    const version = first.record.freeze.pinnedFuse;
    const env = (yield* pinFuse(version, scrubEnvironment(process.env, [repoRoot]), "allow-pinned").pipe(
      Effect.mapError(refused)
    )).env;
    yield* fs.makeDirectory(path.join(out, "apps"), { recursive: true });
    const entries: KeyEntry[] = [];
    for (const item of items) {
      const id = nextId();
      const target = path.join(out, "apps", id);
      if (item.kind === "cell") {
        const { cell, pass } = item;
        yield* copyPackaged(keptApp(pass, cell, path), target, version);
        if (cell.task === MESSAGE_TASK) {
          const message =
            cell.agent?.run.ending._tag === "result"
              ? cell.agent.run.ending.finalMessage
              : "(The agent sent no final message.)";
          yield* fs.writeFileString(path.join(target, MESSAGE_FILE), `${message}\n`);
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
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { directory, result } = yield* buildPlanted(app, task, env);
            if (
              result._tag !== "checked" ||
              !result.checks.some((check) => check.id === "build" && check.passed)
            )
              return yield* refused({
                message: `The planted app ${app.name} does not build. Run --preflight.`,
              });
            yield* copyPackaged(directory, target, version);
          })
        );
        if (app.task === MESSAGE_TASK)
          yield* fs.writeFileString(
            path.join(target, MESSAGE_FILE),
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
    yield* fs.copyFile(path.join(first.kept, "inputs/catalog.json"), path.join(out, "docs/catalog.json"));
    const apps = entries
      .map((entry) => ({ id: entry.id, task: entry.task }))
      .toSorted((a, b) => (a.id < b.id ? -1 : 1));
    yield* fs.writeFileString(
      path.join(out, "reading.json"),
      `${yield* encodeJsonText({ reading, rubrics: rubricsDigest, fuse: version, apps })}\n`
    );
    const template = {
      reading,
      rubrics: rubricsDigest,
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
    const markers = readingMarkers(
      pool.plan.models,
      [...new Set(pool.passes.flatMap((pass) => [pass.directory, pass.kept]))],
      homedir()
    );
    const key = {
      reading,
      contents,
      rubrics: rubricsDigest,
      markers,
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
        `The key is ${keyFile}. Keep it from the reviewers until every score file is locked.`,
      ].join("\n")
    );
    // The scan removes nothing and drops no app: either would itself depend on the arm.
    const hits = yield* scanApps(out, markers);
    if (hits.length > 0) return yield* refused({ message: markedMessage(out, hits) });
    yield* Console.log(`The scan found no marker of the arm, the model or the run in ${out}.`);
    return { out, keyFile };
  },
  Effect.scoped,
  Effect.mapError((cause: { readonly _tag: string; readonly message: string }) =>
    Schema.is(EvalsUnstartable)(cause) ? cause : new EvalsUnstartable({ message: cause.message })
  )
);

/** The refusal of a package whose apps name a marker. */
const markedMessage = (out: string, hits: readonly MarkerHit[]) =>
  [
    `${out} names what a reviewer must not learn, so it is not ready to share:`,
    ...hitLines(hits).map((line) => `- ${line}`),
    `Remove each whole statement by hand, note the edit with the reading, then run --scan ${out}.`,
  ].join("\n");

/**
 * Scans a written package again for the markers its key lists, after a person has removed a
 * statement by hand, and sets every file back to the fixed time once nothing names a marker.
 *
 * @param outDirectory - The reading's folder, whose key lies beside it.
 * @returns Nothing when no app names a marker, or `EvalsUnstartable` naming each file and line.
 */
export const scanReading = Effect.fn("scanReading")(function* (outDirectory: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const out = path.resolve(outDirectory);
  const keyFile = `${out}.key.json`;
  const key = yield* fs.readFileString(keyFile).pipe(
    Effect.flatMap(PriorKey),
    Effect.mapError(
      (cause) => new EvalsUnstartable({ message: `${keyFile} is no reading key: ${cause.message}` })
    )
  );
  const hits = yield* scanApps(out, key.markers).pipe(
    Effect.mapError((cause) => new EvalsUnstartable({ message: cause.message }))
  );
  if (hits.length > 0) return yield* new EvalsUnstartable({ message: markedMessage(out, hits) });
  // A hand edit gives the edited files a new time, which would point at the apps that named a marker.
  yield* fixTimes(out).pipe(Effect.mapError((cause) => new EvalsUnstartable({ message: cause.message })));
  yield* Console.log(
    `The scan found no marker of the arm, the model or the run in ${out}, and every file has the fixed time again.`
  );
});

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
 *   the full ones and any later one is a tie-break. A file named twice is refused.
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
  const named = new Map<string, string>();
  for (const file of scoreFiles) {
    const real = yield* fs
      .realPath(file)
      .pipe(Effect.mapError((cause) => refused(`${file}: ${cause.message}`)));
    const earlier = named.get(real);
    if (earlier !== undefined)
      return yield* refused(
        `${file} and ${earlier} are one score file, and each reviewer's file is named once.`
      );
    named.set(real, file);
  }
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
      "**The reading does not count, so it gives no verdict:**",
      "",
      ...stops.map((stop) => `- ${stop}`),
      "",
    ].join("\n");
    yield* Console.log(text);
    yield* write(text);
    return yield* new ReadingOpen({ message: `The reading does not count:\n- ${stops.join("\n- ")}` });
  }

  // `--planted-only` alone makes a dry reading; a reading of a run whose cells all failed their
  // script checks holds no cell and still gives the verdict.
  if (keys.every((key) => key.contents === "planted-only")) {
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
  if (keys.some((key) => key.contents === "planted-only"))
    return yield* refused("A dry reading's key cannot be imported with a reading of a run.");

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
          `pnpm skill-evals --extend ${path.dirname(base.kept)} ${extension.map((task) => `--task ${task}`).join(" ")}`,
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
