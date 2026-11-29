/**
 * Checks an installed app: it type-checks and builds it, reads its files, the built page and the
 * installed package, resolves its Fuse imports with Node, and hands the text to the pure checks.
 */

import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import {
  bootstrapFunctionOf,
  checkBootstrapBeforeEntry,
  checkDocument,
  checkFuseImports,
  checkSource,
  checkStylesheetMode,
  dataSlotNames,
  fuseImports,
  linkedStylesheets,
  sourceDirectives,
} from "./checks.ts";
import type { CheckResult, Resolution, SourceDirective, SourceFile } from "./checks.ts";
import { outputTail, runCommand, succeeded } from "./command.ts";
import { isInside } from "./isolation.ts";
import type { Environment } from "./isolation.ts";
import type { Task } from "./task.ts";

const CHECK_TIMEOUT = Duration.minutes(5);
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", ".css", ".html"]);
/** Folders that hold no app source: installed packages and build output. */
const SKIPPED_FOLDERS = new Set(["node_modules", "dist"]);

/**
 * Every source file of the app outside `node_modules` and `dist`, by its path from the app root.
 *
 * @param appDirectory - The app.
 * @returns Its scripts, stylesheets and HTML files, in path order.
 */
export const readSources = Effect.fn("checkApp.readSources")(function* (appDirectory: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const files: SourceFile[] = [];
  const walk = (relative: readonly string[]): Effect.Effect<void> =>
    Effect.gen(function* () {
      const entries = yield* fs
        .readDirectoryEntries(path.join(appDirectory, ...relative))
        .pipe(Effect.orElseSucceed(() => []));
      for (const entry of [...entries].sort((left, right) => left.name.localeCompare(right.name))) {
        if (SKIPPED_FOLDERS.has(entry.name) || entry.name.startsWith(".")) continue;
        const segments = [...relative, entry.name];
        if (entry.type === "Directory") {
          yield* walk(segments);
        } else if (entry.type === "File" && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
          const text = yield* fs.readFileString(path.join(appDirectory, ...segments)).pipe(Effect.option);
          if (Option.isSome(text)) files.push({ path: segments.join("/"), text: text.value });
        }
      }
    });
  yield* walk([]);
  return files;
});

const Resolutions = Schema.fromJsonString(
  Schema.Record(
    Schema.String,
    Schema.Union([
      Schema.TaggedStruct("resolved", { file: Schema.String }),
      Schema.TaggedStruct("unresolved", { reason: Schema.String }),
    ])
  )
);
const decodeResolutions = Schema.decodeUnknownOption(Resolutions);

/**
 * Resolves each specifier with Node's ESM resolver, in a child process whose code runs from the
 * app's folder, so the package's `exports` decide it. The resolver returns a URL for a pattern
 * export whose file is missing, so each target must also exist.
 */
const RESOLVER = `
const { existsSync } = await import("node:fs");
const { fileURLToPath } = await import("node:url");
const out = {};
for (const specifier of process.argv.slice(1)) {
  try {
    const file = fileURLToPath(import.meta.resolve(specifier));
    out[specifier] = existsSync(file) ? { _tag: "resolved", file } : { _tag: "unresolved", reason: "no file at " + file };
  } catch (cause) {
    out[specifier] = { _tag: "unresolved", reason: cause.code ?? String(cause) };
  }
}
console.log(JSON.stringify(out));
`;

const resolveImports = Effect.fn("checkApp.resolveImports")(function* (
  appDirectory: string,
  specifiers: readonly string[],
  env: Environment
) {
  const unresolved = (reason: string) =>
    new Map<string, Resolution>(specifiers.map((specifier) => [specifier, { _tag: "unresolved", reason }]));
  if (specifiers.length === 0) return new Map<string, Resolution>();
  const run = yield* runCommand({
    executable: process.execPath,
    args: ["--input-type=module", "-e", RESOLVER, "--", ...specifiers],
    cwd: appDirectory,
    env,
    timeout: Duration.seconds(30),
  }).pipe(Effect.option);
  if (Option.isNone(run) || !succeeded(run.value)) return unresolved("the resolver did not run");
  const decoded = decodeResolutions(run.value.stdout.trim());
  return Option.isNone(decoded)
    ? unresolved("the resolver printed no result")
    : new Map<string, Resolution>(Object.entries(decoded.value));
});

/**
 * Type-checks and builds the app, then decides each check from its files.
 *
 * @param appDirectory - The installed app.
 * @param task - The task whose checks to run.
 * @param env - The environment the commands start with.
 * @returns The installed Fuse version and the checks, in report order.
 */
export const checkApp = Effect.fn("checkApp")(function* (appDirectory: string, task: Task, env: Environment) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const command = (id: string, name: string, args: readonly string[]) =>
    runCommand({ executable: "pnpm", args, cwd: appDirectory, env, timeout: CHECK_TIMEOUT }).pipe(
      Effect.map((run): CheckResult => ({
        id,
        name,
        passed: succeeded(run),
        detail: succeeded(run) ? "exit 0" : outputTail(run, 8),
      })),
      Effect.catchTag("CommandUnstartable", (cause) =>
        Effect.succeed({ id, name, passed: false, detail: cause.message })
      )
    );
  const typeCheck = yield* command("type-check", "Type-check passes", ["exec", "tsc", "-b"]);
  const distDirectory = path.join(appDirectory, "dist");
  // A build the agent left behind must not count, so the old output goes first and a failed
  // build reads nothing.
  const cleaned = yield* fs.remove(distDirectory, { recursive: true, force: true }).pipe(Effect.result);
  const build =
    cleaned._tag === "Failure"
      ? {
          id: "build",
          name: "Build passes",
          passed: false,
          detail: `the old dist could not be removed: ${cleaned.failure.message}`,
        }
      : yield* command("build", "Build passes", ["run", "build"]);
  const html = build.passed
    ? Option.getOrUndefined(
        yield* fs.readFileString(path.join(distDirectory, "index.html")).pipe(Effect.option)
      )
    : undefined;
  const shipped =
    html === undefined
      ? undefined
      : yield* Effect.forEach(
          linkedStylesheets(html),
          (href) =>
            fs.readFileString(builtFile(distDirectory, href, path)).pipe(
              Effect.map((text) => ({ href, text })),
              Effect.orElseSucceed(() => ({ href, text: "" }))
            ),
          { concurrency: 1 }
        );
  const fromBuild = (check: CheckResult): CheckResult =>
    build.passed
      ? check
      : {
          ...check,
          passed: false,
          detail:
            cleaned._tag === "Failure"
              ? "the old dist could not be removed"
              : "the build failed, so its output is not read",
        };

  const packageDirectory = path.join(appDirectory, "node_modules/@elmeragroup/fuse");
  const version = yield* fs.readFileString(path.join(packageDirectory, "package.json")).pipe(
    Effect.map(decodeVersion),
    Effect.orElseSucceed(() => Option.none<string>())
  );
  const fuseSlots = yield* fs.readFileString(path.join(packageDirectory, "styles.css")).pipe(
    Effect.map(dataSlotNames),
    Effect.orElseSucceed(() => new Set<string>())
  );
  const packageRealPath = Option.getOrUndefined(yield* fs.realPath(packageDirectory).pipe(Effect.option));

  const sources = yield* readSources(appDirectory);
  const reachingDirectives = new Set<string>();
  // Every positive @source in every stylesheet is resolved here; the check keeps the ones a reached
  // sheet holds. A glob is resolved from its folder before the first segment with a pattern.
  const everyFile = new Set(sources.map((file) => file.path));
  for (const directive of sourceDirectives(sources, everyFile)) {
    if (packageRealPath === undefined) break;
    const target = yield* fs
      .realPath(path.resolve(appDirectory, path.dirname(directive.file), globRoot(directive.path)))
      .pipe(Effect.option);
    if (Option.isSome(target) && isInside(packageRealPath, target.value)) {
      reachingDirectives.add(directiveKey(directive));
    }
  }
  const resolutions = yield* resolveImports(appDirectory, fuseImports(sources), env);
  const srcFiles = sources.filter((file) => file.path.startsWith("src/"));
  const checks: CheckResult[] = [
    typeCheck,
    build,
    fromBuild(checkDocument(html, task.document)),
    fromBuild(
      checkStylesheetMode(
        {
          sources,
          shipped,
          fuseSlots,
          reachesPackage: (directive) => reachingDirectives.has(directiveKey(directive)),
        },
        task.stylesheet
      )
    ),
    checkFuseImports(sources, resolutions),
    ...task.sourceChecks.map((check) => checkSource(srcFiles, check)),
    ...(yield* Effect.forEach(task.scriptChecks, () => bootstrapCheck(appDirectory, html, env), {
      concurrency: 1,
    })).map(fromBuild),
  ];
  return { fuseVersion: Option.getOrUndefined(version), checks };
});

/**
 * The `bootstrap-before-entry` check over the built page: it reads the built files the page's
 * scripts name and the installed package's bootstrap function.
 */
const bootstrapCheck = Effect.fn("checkApp.bootstrapCheck")(function* (
  appDirectory: string,
  html: string | undefined,
  env: Environment
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const distDirectory = path.join(appDirectory, "dist");
  const scripts = new Map<string, string>();
  for (const src of html === undefined ? [] : scriptSources(html)) {
    const text = yield* fs.readFileString(builtFile(distDirectory, src, path)).pipe(Effect.option);
    if (Option.isSome(text)) scripts.set(src, text.value);
  }
  return checkBootstrapBeforeEntry(
    html,
    (src) => scripts.get(src),
    yield* bootstrapFunction(appDirectory, env)
  );
});

/**
 * The file a URL in the built page names under `dist`: its pathname, without the query or the
 * fragment, so `/theme-init.js?v=1` names `theme-init.js`.
 */
function builtFile(distDirectory: string, url: string, path: Path.Path): string {
  const pathname = url.replace(/[?#].*$/su, "").replace(/^\.?\//u, "");
  return path.join(distDirectory, ...pathname.split("/"));
}

/** The local `src` of every script element in the built page; a URL with a scheme is left out. */
function scriptSources(html: string): readonly string[] {
  return [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']?(?<src>[^"'\s>]+)/giu)].flatMap((match) => {
    const src = match.groups?.src;
    return src === undefined || /^[a-z][a-z0-9+.-]*:|^\/\//iu.test(src) ? [] : [src];
  });
}

/**
 * The bootstrap function the installed package's `colorSchemeScriptSource` wraps, read by a child
 * process whose code runs from the app's folder, or `undefined` when Fuse is not installed there.
 */
const bootstrapFunction = Effect.fn("checkApp.bootstrapFunction")(function* (
  appDirectory: string,
  env: Environment
) {
  const run = yield* runCommand({
    executable: process.execPath,
    args: [
      "--input-type=module",
      "-e",
      'const { colorSchemeScriptSource } = await import("@elmeragroup/fuse/theme"); console.log(JSON.stringify(colorSchemeScriptSource()));',
    ],
    cwd: appDirectory,
    env,
    timeout: Duration.seconds(30),
  }).pipe(Effect.option);
  if (Option.isNone(run) || !succeeded(run.value)) return undefined;
  const source = Schema.decodeOption(Schema.fromJsonString(Schema.String))(run.value.stdout.trim());
  return Option.isSome(source) ? bootstrapFunctionOf(source.value) : undefined;
});

/** The folder a glob starts from: its segments before the first one with a pattern character. */
function globRoot(source: string): string {
  const segments = source.split("/");
  const first = segments.findIndex((segment) => /[*?[\]{}]/u.test(segment));
  return first === -1 ? source : segments.slice(0, first).join("/") || ".";
}

function directiveKey(directive: SourceDirective): string {
  return `${directive.file}\n${directive.path}`;
}

const decodeVersion = (text: string): Option.Option<string> =>
  Option.map(
    Schema.decodeOption(Schema.fromJsonString(Schema.Struct({ version: Schema.String })))(text),
    (parsed) => parsed.version
  );
