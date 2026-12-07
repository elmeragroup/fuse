/**
 * How a renderer inlines core: the source closure a renderer's build emits, which follows
 * `@elmeragroup/fuse-core/<path>` imports into core's `src`, where each core module lands in the
 * renderer's `dist/core`, and the packed check that nothing published names core. Each renderer's
 * build and package check import this module, so both inline core the same way. Node only: core's
 * `src` is what gets inlined, and this folder never is.
 */

import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative } from "node:path";
import { parseSync, Visitor } from "oxc-parser";
import type { Expression, StringLiteral } from "oxc-parser";

import { tarballEntries } from "./tarball.ts";

function toPosix(path: string): string {
  return path.replaceAll("\\", "/");
}

/** The extensions a source module may have, in the order a specifier without one tries them. */
export const SOURCE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx"] as const;

/**
 * Whether a source file stays out of a build: a test, a type test, a story, a demo or a snapshot.
 *
 * @param relativePath - The file's path.
 * @returns Whether the walk and the build skip it.
 */
export function isSkippedSourceFile(relativePath: string): boolean {
  const posix = toPosix(relativePath);
  if (posix.includes("/__snapshots__/")) {
    return true;
  }
  return (
    posix.endsWith(".test.ts") ||
    posix.endsWith(".test.tsx") ||
    posix.endsWith(".browser.test.tsx") ||
    posix.endsWith(".test-d.tsx") ||
    posix.includes(".stories.") ||
    posix.includes(".demo.")
  );
}

/**
 * Whether a path is an existing file.
 *
 * @param path - The path.
 * @returns Whether a file is there.
 */
export function fileExists(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

/**
 * The source file a package-relative path without an extension names: the path with a source
 * extension, or its folder's `index`.
 *
 * @param packageRoot - The package directory.
 * @param relativeWithoutExt - The package-relative path, such as `src/theme`.
 * @returns The package-relative file, or `undefined` when none exists.
 */
export function resolveExistingSource(packageRoot: string, relativeWithoutExt: string): string | undefined {
  for (const extension of SOURCE_EXTENSIONS) {
    const candidate = `${relativeWithoutExt}${extension}`;
    if (fileExists(join(packageRoot, candidate))) {
      return toPosix(candidate);
    }
  }
  for (const extension of SOURCE_EXTENSIONS) {
    const candidate = `${relativeWithoutExt}/index${extension}`;
    if (fileExists(join(packageRoot, candidate))) {
      return toPosix(candidate);
    }
  }
  return undefined;
}

/**
 * The specifier an `import()` argument names, decoded: a string literal or a template literal
 * without substitutions. Any other argument is computed and names no file.
 */
function literalSpecifier(argument: Expression): string | undefined {
  if (argument.type === "Literal") {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ESTree tags every literal kind `Literal`; the value's type is the only tag a string literal has
    return typeof argument.value === "string" ? argument.value : undefined;
  }
  if (argument.type === "TemplateLiteral" && argument.expressions.length === 0) {
    return argument.quasis[0]?.value.cooked ?? undefined;
  }
  return undefined;
}

/**
 * Every module specifier a source file loads, read from its syntax tree: static imports
 * (side-effect and type-only ones included), re-exports (empty `export {} from` included, since
 * it still runs the module), `import x = require()`, `import()` of a literal, and a type import
 * expression, `import("./x").X`, which the declarations keep.
 *
 * @param relativePath - The package-relative file, whose extension picks the parser's dialect.
 * @param text - The file's source.
 * @returns The specifiers, duplicates kept.
 * @throws When the file does not parse, since its imports would then go unseen.
 */
function loadedSpecifiers(relativePath: string, text: string): string[] {
  const { errors, program } = parseSync(relativePath, text);
  const [firstError] = errors;
  if (firstError !== undefined) {
    throw new Error(`Cannot parse ${relativePath}: ${firstError.message}`);
  }
  const specifiers: string[] = [];
  const addSource = ({ source }: { readonly source: StringLiteral | null }) => {
    if (source !== null) {
      specifiers.push(source.value);
    }
  };
  new Visitor({
    ImportDeclaration: addSource,
    ExportNamedDeclaration: addSource,
    ExportAllDeclaration: addSource,
    TSExternalModuleReference: ({ expression }) => {
      specifiers.push(expression.value);
    },
    TSImportType: ({ source }) => {
      specifiers.push(source.value);
    },
    ImportExpression: ({ source }) => {
      const specifier = literalSpecifier(source);
      if (specifier !== undefined) {
        specifiers.push(specifier);
      }
    },
  }).visit(program);
  return specifiers;
}

/** The package name of core, which a source file imports by subpath, such as `@elmeragroup/fuse-core/theme/density`. */
const CORE_PACKAGE = "@elmeragroup/fuse-core";

/** The `dist` folder the build emits core's modules into, so no published file imports core by name. */
export const CORE_DIST_DIRECTORY = "core";

/** A module of `@elmeragroup/fuse-core` that the package's source closure imports. */
export type CoreSourceFile = {
  /** The module's path under core's `src`, such as `theme/density.ts`. */
  readonly module: string;
  /** The module's absolute path, with the workspace link resolved. */
  readonly path: string;
  /**
   * Where the build emits it, relative to `dist` and without an extension, such as
   * `core/theme/density`: the build's entry name, and with `.js` the packed file.
   */
  readonly stem: string;
};

/** The files the package's public entries load. */
export type SourceClosure = {
  /** The sorted package-relative files, such as `src/theme.ts`. */
  readonly sourceFiles: string[];
  /** The core modules, sorted by `module`. */
  readonly coreSourceFiles: CoreSourceFile[];
};

/**
 * Core's package directory, reached through the package's own `node_modules` link, real path, once
 * its `exports` hold only the shapes {@link checkCoreExports} allows.
 */
function corePackageRoot(packageRoot: string): string {
  const link = join(packageRoot, "node_modules", CORE_PACKAGE);
  if (!existsSync(link)) {
    throw new Error(`${CORE_PACKAGE} is imported but not linked into ${packageRoot}; add it as a dependency`);
  }
  const root = realpathSync(link);
  checkCoreExports(root);
  return root;
}

/**
 * Fails unless every entry of core's `exports` is a wildcard `./<dir>/*` naming `./<dir>/*.ts`,
 * or the root wildcard `./*` naming `./src/*.ts`. The walk resolves core through Node and the
 * renderers' declaration build through `tsconfig.build.json`, whose `paths` maps
 * `@elmeragroup/fuse-core/*` to `../fuse-core/src/*.ts`: the two read a source import the same way
 * only while `./*` is that one pattern and every other entry is a folder of its own, which the
 * walk never follows into `src`. An exact subpath, a condition object or another target would let
 * them part.
 */
function checkCoreExports(coreRoot: string): void {
  const manifest: unknown = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"));
  const exportsField: unknown =
    manifest instanceof Object ? Object.getOwnPropertyDescriptor(manifest, "exports")?.value : undefined;
  if (!(exportsField instanceof Object)) throw new Error(`${CORE_PACKAGE} has no exports`);
  const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(exportsField);
  for (const [key, target] of entries) {
    const folder = /^\.\/(?:([a-z][a-z-]*)\/)?\*$/u.exec(key);
    const expected = folder === null ? undefined : `./${folder[1] ?? "src"}/*.ts`;
    if (expected === undefined || target !== expected || folder?.[1] === "src") {
      throw new Error(
        `${CORE_PACKAGE}'s export ${key} must be "./*" naming "./src/*.ts" or "./<folder>/*" naming "./<folder>/*.ts", the shapes tsconfig.build.json's paths mirror`
      );
    }
  }
}

/**
 * The core module a `@elmeragroup/fuse-core/<subpath>` specifier names, resolved by Node's own
 * resolver from the renderer package, as a consumer's bundler of the workspace would: through
 * core's `exports`, with no extension or `index` probing. Core's exports carry no conditions, so
 * the CommonJS resolver reads them as the ESM one does.
 *
 * @returns The module's path relative to core's directory, such as `src/theme/density.ts`.
 * @throws When the specifier resolves to nothing, or to a file outside core's `src`.
 */
function resolveCoreModule(
  packageRoot: string,
  coreRoot: string,
  specifier: string,
  importer: string
): string {
  const failure = `${specifier} from ${importer} names no module under ${CORE_PACKAGE}'s src`;
  let resolved: string;
  try {
    resolved = createRequire(join(packageRoot, "package.json")).resolve(specifier);
  } catch (cause) {
    throw new Error(failure, { cause });
  }
  // Checked on the normalized path Node returns, so a `..` segment cannot step out of `src`.
  const inSrc = relative(join(coreRoot, "src"), resolved);
  if (inSrc === "" || inSrc.startsWith("..") || isAbsolute(inSrc)) throw new Error(failure);
  return `src/${toPosix(inSrc)}`;
}

/**
 * Core's `src` directory, reached through the package's own `node_modules` link and resolved to
 * its real path, so no emitted path has a `node_modules` segment.
 *
 * @param packageRoot - The package that links core.
 * @returns The absolute path of core's `src`.
 * @throws When the package does not link core.
 */
export function coreSourceRoot(packageRoot: string): string {
  return join(corePackageRoot(packageRoot), "src");
}

/** One module of the walk: a package file relative to the package, or a core file relative to core. */
type Located = { readonly owner: "package" | "core"; readonly path: string };

const SOURCE_EXTENSION = /\.(?:tsx?|jsx?)$/u;

/**
 * Walk the source graph from `entryFiles` through relative imports, re-exports, literal dynamic
 * imports and type import expressions, read from a parse of each file rather than its text. An
 * import of an `@elmeragroup/fuse-core` subpath resolves through core's `exports` and continues the
 * walk in core's `src`, through core's relative and subpath imports alike.
 *
 * @param packageRoot - The package directory every path is relative to.
 * @param entryFiles - Package-relative source files to start from, such as `src/index.ts`.
 * @returns The closure, entries included, minus tests and demos.
 * @throws When an entry is missing, a file does not parse, a relative specifier resolves to no
 * source file, a core module imports a relative path outside core's `src`, or a core subpath
 * resolves to no file under core's `src`.
 */
export function walkImportedSourceFiles(packageRoot: string, entryFiles: readonly string[]): SourceClosure {
  let coreRoot: string | undefined;
  const pending: Located[] = entryFiles.map((path) => ({ owner: "package", path }));
  const seen = new Map<string, Located>();
  const name = ({ owner, path }: Located): string => (owner === "core" ? `${CORE_PACKAGE}/${path}` : path);
  const rootOf = (owner: Located["owner"]): string => {
    if (owner === "package") return packageRoot;
    coreRoot ??= corePackageRoot(packageRoot);
    return coreRoot;
  };
  /** A module under `src` of its owner, or a failure naming the importer. */
  const located = (
    owner: Located["owner"],
    withoutExt: string,
    importer: Located,
    specifier: string
  ): Located => {
    const path = resolveExistingSource(rootOf(owner), withoutExt);
    if (path === undefined) throw new Error(`Cannot resolve ${specifier} from ${name(importer)}`);
    return { owner, path };
  };

  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const key = `${next.owner}:${next.path}`;
    if (seen.has(key) || isSkippedSourceFile(next.path)) continue;
    const absolute = join(rootOf(next.owner), next.path);
    if (!fileExists(absolute)) throw new Error(`Missing source file ${name(next)}`);
    seen.set(key, next);
    for (const specifier of loadedSpecifiers(next.path, readFileSync(absolute, "utf8"))) {
      if (specifier.startsWith(`${CORE_PACKAGE}/`)) {
        const path = resolveCoreModule(packageRoot, rootOf("core"), specifier, name(next));
        pending.push({ owner: "core", path });
        continue;
      }
      if (!specifier.startsWith(".") || specifier.endsWith(".css")) continue;
      const resolved = toPosix(join(dirname(next.path), specifier)).replace(SOURCE_EXTENSION, "");
      if (!resolved.startsWith("src/")) {
        // A package file may import its own scripts or tests; they are not published. A core module
        // that leaves `src` would put an unpublished file in the build.
        if (next.owner === "core") throw new Error(`${name(next)} imports ${specifier}, outside core's src`);
        continue;
      }
      pending.push(located(next.owner, resolved, next, specifier));
    }
  }

  const byPath = (left: string, right: string) => left.localeCompare(right);
  const modules = [...seen.values()];
  const linkedCore = coreRoot;
  return {
    sourceFiles: modules
      .filter(({ owner }) => owner === "package")
      .map(({ path }) => path)
      .toSorted(byPath),
    coreSourceFiles:
      linkedCore === undefined
        ? []
        : modules
            .filter(({ owner }) => owner === "core")
            .map(({ path }) => path.replace(/^src\//u, ""))
            .toSorted(byPath)
            .map((module) => ({
              module,
              path: join(linkedCore, "src", module),
              stem: `${CORE_DIST_DIRECTORY}/${module.replace(SOURCE_EXTENSION, "")}`,
            })),
  };
}

/**
 * The packed files a consumer's package manager, bundler or compiler reads: manifests, code,
 * declarations and styles. The check skips `.map` files on purpose. A map's `sourcesContent` holds
 * the original source, core's specifiers included, and no tool resolves an import from it.
 */
const CONSUMED_FILE = /(?:^|\/)package\.json$|\.(?:js|d\.ts|css)$/u;

/**
 * The first way the packed tarball fails to inline core: an entry with a `node_modules` segment, a
 * consumed file, the manifest included, that names `@elmeragroup/fuse-core`, or a core module the source closure imports
 * whose `.js` or `.d.ts` is missing from `core/`. The entries come from the archive itself, before a check links any
 * dependencies into an extraction.
 *
 * @param tarball - The packed tarball.
 * @param extracted - Its extracted `package/` folder, read for the consumed files' text.
 * @param coreStems - The packed stems of the core modules the source closure imports, such as `core/theme/density`.
 * @returns The failure, or `undefined` when core is inlined.
 */
export function coreInliningFailure(
  tarball: string,
  extracted: string,
  coreStems: readonly string[]
): string | undefined {
  const files = tarballEntries(tarball);
  const nested = files.find((file) => file.split("/").includes("node_modules"));
  if (nested !== undefined) {
    return `Packed path ${nested} has a node_modules segment`;
  }
  const naming = files.find(
    (file) => CONSUMED_FILE.test(file) && readFileSync(join(extracted, file), "utf8").includes(CORE_PACKAGE)
  );
  if (naming !== undefined) {
    return `Packed ${naming} names ${CORE_PACKAGE}, a dev dependency`;
  }
  const packed = new Set(files);
  const missing = coreStems
    .flatMap((stem) => [`${stem}.js`, `${stem}.d.ts`])
    .find((file) => !packed.has(file));
  if (missing !== undefined) {
    return `Packed tree is missing ${missing}, a core module the source imports`;
  }
  return undefined;
}
