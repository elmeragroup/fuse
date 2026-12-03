/**
 * Walks a component's recipe surface: its own implementation files plus every
 * package-relative module they pull in (shared style utilities, overlay class
 * vocabulary, …). The library spans two source roots: Fuse's `src` and core's `src`, which
 * mirrors Fuse's layout and which Fuse imports as `@elmeragroup/fuse-core/<path>`. A component's
 * own folder is its folder under either root. Tests and locale dictionaries are excluded — they
 * are not part of what the component renders. (Demos need no exclusion: they live in the docs app,
 * outside this walk.)
 *
 * `collectRecipeSources` lists every module the component reaches, which the studio's slot index
 * reads. `collectRecipeTokenSources` gives the token extraction what the component paints, by
 * running recipes where a whole-file read would list rows the component never selects.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseSync } from "oxc-parser";
import type { EcmaScriptModule } from "oxc-parser";

import { CLASS_JOINERS, importUses } from "./import-uses.ts";
import type { ImportUse } from "./import-uses.ts";
import { recipeStrings } from "./recipe-values.ts";
import type { LoadModule, ModuleExports, ModuleValue } from "./recipe-values.ts";

const SOURCE_EXTENSIONS = [".ts", ".tsx"] as const;
const EXCLUDED_DIRECTORIES = new Set(["intl", "__snapshots__"]);
const LIBRARY_IMPORT = /(?:from|import)\s+"(\.[^"]+|@elmeragroup\/fuse-core\/[^"]+)"/g;
const CORE_SPECIFIER = "@elmeragroup/fuse-core/";

/** The library's source roots. Core's mirrors Fuse's layout, so a component's folder exists under each. */
export type SourceRoots = {
  /** Fuse's `src`. */
  readonly fuse: string;
  /** Core's `src`. */
  readonly core: string;
};

/** One TS or TSX module a walk read. */
export type SourceModule = {
  /** The module's absolute path. */
  readonly path: string;
  /** The module's text. */
  readonly text: string;
};

function isTestFile(file: string): boolean {
  return /\.(?:test|test-d|browser\.test)\.[cm]?tsx?$/.test(file) || file.endsWith(".d.ts");
}

function resolveRelative(fromFile: string, specifier: string): string | null {
  return resolveBase(path.resolve(path.dirname(fromFile), specifier));
}

function resolveBase(base: string): string | null {
  const candidates = [
    base,
    ...SOURCE_EXTENSIONS.map((extension) => `${base}${extension}`),
    ...SOURCE_EXTENSIONS.map((extension) => path.join(base, `index${extension}`)),
  ];
  for (const candidate of candidates) {
    try {
      if (statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // Not this candidate.
    }
  }
  return null;
}

function isInside(root: string, file: string): boolean {
  const relative = path.relative(root, file);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

/** The root that holds `file`, or undefined when neither does. */
function rootOf(roots: SourceRoots, file: string): string | undefined {
  return [roots.fuse, roots.core].find((root) => isInside(root, file));
}

/** Whether a file lies outside both roots, is a test, or sits in an excluded folder. */
function isExcluded(file: string, roots: SourceRoots): boolean {
  const root = rootOf(roots, file);
  if (root === undefined || isTestFile(path.basename(file))) {
    return true;
  }
  return path
    .relative(root, file)
    .split(path.sep)
    .some((segment) => EXCLUDED_DIRECTORIES.has(segment));
}

/** A component's own folders: its folder under Fuse's root, and the same path under core's when it exists. */
function ownFolders(componentDir: string, roots: SourceRoots): readonly string[] {
  const core = path.join(roots.core, path.relative(roots.fuse, componentDir));
  return isDirectory(core) ? [componentDir, core] : [componentDir];
}

function isDirectory(dir: string): boolean {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

/** Entry files: every non-test source directly inside the component's own folders. */
function entryFiles(folders: readonly string[]): readonly string[] {
  return folders.flatMap((folder) =>
    readdirSync(folder)
      .filter((entry) => SOURCE_EXTENSIONS.some((extension) => entry.endsWith(extension)))
      .filter((entry) => !isTestFile(entry))
      .sort((left, right) => left.localeCompare(right))
      .map((entry) => path.join(folder, entry))
  );
}

/** A breadth-first walk over the files a component reaches under the library's source roots. */
type SourceWalk = {
  /** Queues a file. The walk skips it when it lies outside both roots, is a test or was read. */
  readonly push: (file: string) => void;
  /** Reads the next queued TS or TSX file, or yields null when none is left. */
  readonly next: () => { readonly file: string; readonly text: string } | null;
  /** The text of each CSS file read so far. */
  readonly stylesheets: readonly string[];
};

/**
 * Starts a walk at a component's entry files. Each file is read once. A CSS file goes to
 * `stylesheets`; the walk hands out each TS or TSX file, and the caller queues what it imports.
 */
function walkSources(roots: SourceRoots, entries: readonly string[]): SourceWalk {
  const visited = new Set<string>();
  const queue = [...entries];
  const stylesheets: string[] = [];
  return {
    push: (file) => {
      queue.push(file);
    },
    next: () => {
      for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
        if (visited.has(file) || isExcluded(file, roots)) {
          continue;
        }
        visited.add(file);
        const text = readFileSync(file, "utf8");
        if (!file.endsWith(".css")) {
          return { file, text };
        }
        stylesheets.push(text);
      }
      return null;
    },
    stylesheets,
  };
}

/**
 * Collects the transitive recipe surface of one component: every TS and TSX module it reaches
 * through a relative import or a core import, each read whole.
 *
 * @param componentDir - The component's own folder under Fuse's root.
 * @param roots - The library's source roots; the walk reads nothing outside them.
 * @returns Each module's path and text, in visit order.
 */
export function collectRecipeSources(componentDir: string, roots: SourceRoots): readonly SourceModule[] {
  const walk = walkSources(roots, entryFiles(ownFolders(componentDir, roots)));
  const modules: SourceModule[] = [];
  for (let next = walk.next(); next !== null; next = walk.next()) {
    modules.push({ path: next.file, text: next.text });
    for (const match of next.text.matchAll(LIBRARY_IMPORT)) {
      const resolved = match[1] === undefined ? null : resolveImport(next.file, match[1], roots);
      if (resolved !== null) {
        walk.push(resolved);
      }
    }
  }
  return modules;
}

/**
 * Whether evaluating a module sees every class a use of an imported function paints: a direct call,
 * of a named import or of a namespace's member, whose result a string or `tv()` recipe the module
 * exports holds, or a recipe handed to `tv()` as the base of a recipe the module exports, whose run
 * enumerates the base's variants. Any other use, such as a call in a function body, a call only a
 * private binding holds, an alias or the function passed on as a value, paints classes evaluation
 * never reads.
 */
function coveredByEvaluation(
  use: ImportUse,
  imported: string | null,
  value: ModuleValue | undefined
): boolean {
  switch (use.kind) {
    case "call":
      // A named import is called itself; a namespace through one of its members.
      return (imported === null) === (use.member !== null);
    case "extend":
      return value?._tag === "Recipe";
    case "reference":
      return false;
  }
}

/** One runtime binding an import names: the export it reads, or null for a namespace. */
type ImportedBinding = { readonly imported: string | null; readonly local: string };

/** One relative import or re-export. A side-effect import or `export *` takes the whole module. */
type ImportRef = {
  readonly via: "import" | "re-export";
  readonly target: string;
  readonly bindings: readonly ImportedBinding[] | "whole";
};

/** The relative and core imports and re-exports of a module that bind something at runtime. */
function importRefs(file: string, module: EcmaScriptModule, roots: SourceRoots): readonly ImportRef[] {
  const refs: ImportRef[] = [];
  for (const statement of module.staticImports) {
    const target = resolveImport(file, statement.moduleRequest.value, roots);
    const entries = statement.entries.filter((entry) => !entry.isType);
    if (target === null || (statement.entries.length > 0 && entries.length === 0)) {
      continue;
    }
    refs.push({
      via: "import",
      target,
      bindings:
        statement.entries.length === 0
          ? "whole"
          : entries.map((entry) => ({
              imported:
                entry.importName.kind === "NamespaceObject"
                  ? null
                  : entry.importName.kind === "Default"
                    ? "default"
                    : (entry.importName.name ?? "default"),
              local: entry.localName.value,
            })),
    });
  }
  for (const statement of module.staticExports) {
    for (const entry of statement.entries) {
      const target =
        entry.moduleRequest === null ? null : resolveImport(file, entry.moduleRequest.value, roots);
      if (target === null || entry.isType) {
        continue;
      }
      const name = entry.importName.kind === "Name" ? entry.importName.name : null;
      refs.push({
        via: "re-export",
        target,
        bindings: name === null ? "whole" : [{ imported: name, local: name }],
      });
    }
  }
  return refs;
}

/** The file a relative specifier or a core subpath names, or null for any other specifier. */
function resolveImport(file: string, specifier: string, roots: SourceRoots): string | null {
  if (specifier.startsWith(CORE_SPECIFIER)) {
    return resolveBase(path.join(roots.core, specifier.slice(CORE_SPECIFIER.length)));
  }
  return specifier.startsWith(".") ? resolveRelative(file, specifier) : null;
}

/** What a component paints, as the token extraction reads it. */
export type RecipeTokenSources = {
  /** The text of each file read whole. */
  readonly sources: readonly string[];
  /** CSS files reachable from those sources. */
  readonly stylesheets: readonly string[];
  /** Every class string a recipe or a string binding evaluated to. */
  readonly classes: readonly string[];
};

/** The input of {@link collectRecipeTokenSources}. */
export type RecipeTokenInput = {
  /** The component's own folder under Fuse's root. Its folder under core's root counts as its own too. */
  readonly componentDir: string;
  /** The library's source roots. The walk reads nothing outside them. */
  readonly roots: SourceRoots;
  /** Loads a `.ts` module, or yields null for one that does not load. */
  readonly load: LoadModule;
};

/**
 * Collects what one component paints, for the token extraction.
 *
 * Each of the component's own `.ts` modules that loads is read as text and adds the output of every
 * export. Its imports from outside the folder are not followed, so a shared recipe counts only
 * through the rows the module's exports select. The exceptions are a string it imports, which it
 * adds, and an imported function it uses other than by a direct call whose result an exported string
 * or recipe holds, such as a call in a function body, a call only a private binding holds, an alias
 * or a value passed on, where evaluation cannot see what it paints: a recipe adds its every row, and any other function has its module read as text.
 *
 * Every other file, an own `.tsx` or a module that does not load, is read as text. Each binding it
 * imports from outside the folder adds its classes when it is a string or a recipe. Any other
 * binding, such as a component, a helper function or a namespace, has its module read as text in
 * turn. Type-only imports bind nothing at runtime and are skipped.
 *
 * @param input - The component's folder, the source roots and the module loader.
 * @returns The sources, stylesheets and evaluated classes the token extraction reads.
 * @throws When a source module does not parse, a defect the build would report first.
 */
export async function collectRecipeTokenSources(input: RecipeTokenInput): Promise<RecipeTokenSources> {
  const { componentDir, roots } = input;
  const folders = ownFolders(componentDir, roots);
  const loaded = new Map<string, Promise<ModuleExports | null>>();
  const exportsOf = (file: string): Promise<ModuleExports | null> => {
    const cached = loaded.get(file) ?? input.load(file);
    loaded.set(file, cached);
    return cached;
  };
  const classes = new Set<string>();
  const add = (values: readonly string[]): void => {
    for (const value of values) classes.add(value);
  };
  const entries = entryFiles(folders);
  const walk = walkSources(roots, entries);
  const texts: string[] = [];

  /** Adds an imported binding's classes, or queues its module to be read as text. */
  const evaluateOrRead = async (target: string, name: string | null): Promise<void> => {
    const value = name === null ? undefined : (await exportsOf(target))?.read(name);
    const output = value === undefined ? null : recipeStrings(value);
    if (output === null) {
      walk.push(target);
    } else {
      add(output);
    }
  };

  const ownModules = new Set<string>();
  for (const file of entries) {
    const exports = await exportsOf(file);
    if (exports !== null) {
      ownModules.add(file);
      for (const name of exports.names) {
        const value = exports.read(name);
        add(value === undefined ? [] : (recipeStrings(value) ?? []));
      }
    }
  }

  for (let next = walk.next(); next !== null; next = walk.next()) {
    const { file, text } = next;
    texts.push(text);
    const parsed = parseSync(file, text);
    if (parsed.errors.length > 0) {
      throw new Error(
        `${path.relative(rootOf(roots, file) ?? roots.fuse, file)} does not parse: ${parsed.errors.map((error) => error.message).join("; ")}`
      );
    }
    const shared: ImportRef[] = [];
    for (const ref of importRefs(file, parsed.module, roots)) {
      if (ref.target.endsWith(".css") || folders.includes(path.dirname(ref.target))) {
        walk.push(ref.target);
      } else if (!isExcluded(ref.target, roots)) {
        shared.push(ref);
      }
    }

    if (!ownModules.has(file)) {
      for (const ref of shared) {
        if (ref.bindings === "whole") {
          walk.push(ref.target);
          continue;
        }
        for (const binding of ref.bindings) {
          await evaluateOrRead(ref.target, binding.imported);
        }
      }
      continue;
    }

    // An own module that loaded. Its re-exports are among its evaluated exports, so only its
    // imports count here.
    const bindings = new Map<string, { readonly target: string; readonly imported: string | null }>();
    for (const ref of shared) {
      if (ref.via === "re-export" || ref.bindings === "whole") {
        continue;
      }
      for (const binding of ref.bindings) {
        bindings.set(binding.local, { target: ref.target, imported: binding.imported });
      }
    }
    for (const use of importUses(parsed.program, new Set(bindings.keys()))) {
      const binding = bindings.get(use.local);
      if (binding === undefined) {
        continue;
      }
      // A namespace used other than through one named member hands the whole module on.
      const name = binding.imported ?? use.member;
      if (name === null) {
        walk.push(binding.target);
        continue;
      }
      if (CLASS_JOINERS.has(name)) {
        continue;
      }
      const value = (await exportsOf(binding.target))?.read(name);
      if (value?._tag === "Classes") {
        classes.add(value.classes);
      } else if (value?._tag !== "Other" && !coveredByEvaluation(use, binding.imported, value)) {
        await evaluateOrRead(binding.target, name);
      }
    }
  }

  return { sources: texts, stylesheets: walk.stylesheets, classes: [...classes] };
}
