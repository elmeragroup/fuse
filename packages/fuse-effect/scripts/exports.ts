/**
 * The package's public entries, read from `src`: each `src/<name>.ts` is the entry `./<name>`, and
 * `src/internal/` holds the private modules. From them come `package.json#exports` and the root
 * barrel, `src/index.ts`, which re-exports every entry except the opt-in ones in
 * `SUBPATH_ONLY_ENTRIES`. `scripts/generate-exports.ts` writes both, and `test/exports.test.ts`
 * holds the committed files to this source.
 */
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import type * as PlatformError from "effect/PlatformError";
import * as Schema from "effect/Schema";
import { join } from "node:path";
import { parseSync } from "oxc-parser";
import type { Statement } from "oxc-parser";

/** Installers run on a bare import, so their export targets go in `sideEffects`. */
const INSTALLER_ENTRIES: ReadonlySet<string> = new Set(["temporal-polyfill"]);

/**
 * The entries the root barrel leaves out, which a consumer imports by subpath only: the artwork
 * entries, the flag assets, the DataTable widgets and their server contract, the chart
 * entry, which loads `d3-array` and `d3-shape` and needs `chart.css`, the Temporal installer, and
 * the color-scheme entry, whose short names, such as `layer` and `set`, read as a namespace. Chart
 * stays out for good, as it does in React Fuse, for the reasons `OPT_IN_COMPONENT_ENTRIES` in
 * `packages/fuse/scripts/entries.ts` gives.
 */
const SUBPATH_ONLY_ENTRIES: ReadonlySet<string> = new Set([
  "chart",
  "color-scheme",
  "data-table",
  "data-table-contract",
  "data-table-filter",
  "emoji",
  "flags",
  "icons",
  "illustrations",
  ...INSTALLER_ENTRIES,
]);

/** The exports that follow the JS entries: the stylesheets and the flag files. */
const FILE_EXPORTS = {
  "./css": "./src/styles/fuse.css",
  "./chart.css": "./dist/chart.css",
  "./styles.css": "./dist/styles.css",
  "./themes.css": "./dist/themes.css",
  "./flags/*.svg": "./dist/core/flags/*.svg",
} as const;

/** The barrel's print width, `printWidth` in `.oxfmtrc.json`, so oxfmt leaves the file as written. */
const PRINT_WIDTH = 110;

/** An entry exports what the barrel cannot re-export by name, or two entries export one name. */
export class ExportsUnreadable extends Schema.TaggedError<ExportsUnreadable>()("ExportsUnreadable", {
  message: Schema.String,
}) {}

/** One entry module's exported names, split as a re-export must name them. */
type EntryExports = {
  /** The entry's name, such as `alert-dialog`. */
  readonly name: string;
  /** Names with a value, each re-exported with `export`. A name that is also a type goes here. */
  readonly values: ReadonlyArray<string>;
  /** Names with only a type, each re-exported with `export type`. */
  readonly types: ReadonlyArray<string>;
};

/** The two files the generator writes, both computed before either is written. */
export type GeneratedExports = {
  /** The text `src/index.ts` holds. */
  readonly barrel: string;
  /** The text `package.json` holds. */
  readonly manifest: string;
};

const sortedNames = (names: Iterable<string>): ReadonlyArray<string> =>
  [...names].toSorted((left, right) => left.localeCompare(right));

/**
 * The public entries' names, sorted, from the `.ts` files directly in `src` other than the barrel.
 *
 * @param packageRoot - The package directory.
 * @returns Each entry's name, such as `switch`.
 */
const entryNames = Effect.fnUntraced(function* (packageRoot: string) {
  const fs = yield* FileSystem.FileSystem;
  const source = join(packageRoot, "src");
  const names: Array<string> = [];
  for (const file of yield* fs.readDirectory(source)) {
    if (!file.endsWith(".ts") || file === "index.ts") continue;
    if ((yield* fs.stat(join(source, file))).type === "File") names.push(file.slice(0, -".ts".length));
  }
  return sortedNames(names);
});

/**
 * The names one top-level statement exports, with whether each is a value or only a type.
 *
 * @param file - The path, for the failure's message.
 * @param statement - A top-level statement of the module.
 * @returns Each exported name and its kind, or `ExportsUnreadable` for a form the barrel cannot name.
 */
const statementExports = (
  file: string,
  statement: Statement
): Effect.Effect<ReadonlyArray<readonly [string, "value" | "type"]>, ExportsUnreadable> => {
  const unreadable = (form: string) =>
    Effect.fail(new ExportsUnreadable({ message: `${file}: the barrel cannot name the exports of ${form}` }));
  switch (statement.type) {
    case "ExportAllDeclaration":
      return unreadable("`export *`");
    case "ExportDefaultDeclaration":
      return unreadable("a default export");
    case "ExportNamedDeclaration": {
      const declaration = statement.declaration;
      if (declaration === null) {
        return Effect.succeed(
          statement.specifiers.map(({ exported, exportKind }) => [
            exported.type === "Identifier" ? exported.name : exported.value,
            statement.exportKind === "type" || exportKind === "type" ? "type" : "value",
          ])
        );
      }
      switch (declaration.type) {
        case "VariableDeclaration": {
          const names: Array<readonly [string, "value"]> = [];
          for (const { id } of declaration.declarations) {
            if (id.type !== "Identifier") return unreadable("a destructured declaration");
            names.push([id.name, "value"]);
          }
          return Effect.succeed(names);
        }
        case "TSTypeAliasDeclaration":
        case "TSInterfaceDeclaration":
          return Effect.succeed([[declaration.id.name, "type"]]);
        case "FunctionDeclaration":
        // An overload signature, which the implementation after it exports again.
        case "TSDeclareFunction":
        case "ClassDeclaration":
        case "TSEnumDeclaration":
          return declaration.id === null
            ? unreadable("an unnamed declaration")
            : Effect.succeed([[declaration.id.name, "value"]]);
        default:
          return unreadable(`a ${declaration.type}`);
      }
    }
    default:
      return Effect.succeed([]);
  }
};

/**
 * Reads the exported names from an entry's source through `oxc-parser`. A form the barrel cannot
 * name, such as `export *` or a default export, fails: the barrel would have to guess its names.
 *
 * @param file - The path, which picks the parser's dialect and names the failure.
 * @param source - The module's text.
 * @returns The value and type names it exports.
 */
const readExports = Effect.fnUntraced(function* (file: string, source: string) {
  const { errors, program } = parseSync(file, source);
  const [error] = errors;
  if (error !== undefined) {
    return yield* new ExportsUnreadable({ message: `${file}: ${error.message}` });
  }
  const values = new Set<string>();
  const types = new Set<string>();
  for (const statement of program.body) {
    for (const [name, kind] of yield* statementExports(file, statement)) {
      (kind === "type" ? types : values).add(name);
    }
  }
  return {
    values: sortedNames(values),
    types: sortedNames([...types].filter((name) => !values.has(name))),
  };
});

/**
 * The root barrel's entries and their exports, failing when two entries export one name.
 *
 * @param packageRoot - The package directory.
 * @returns The entries the barrel re-exports, in its order.
 */
const barrelEntries = Effect.fnUntraced(function* (packageRoot: string) {
  const fs = yield* FileSystem.FileSystem;
  const owners = new Map<string, string>();
  const entries: Array<EntryExports> = [];
  for (const name of yield* entryNames(packageRoot)) {
    if (SUBPATH_ONLY_ENTRIES.has(name)) continue;
    const file = `src/${name}.ts`;
    const entry = {
      name,
      ...(yield* readExports(file, yield* fs.readFileString(join(packageRoot, file)))),
    };
    for (const exported of [...entry.values, ...entry.types]) {
      const owner = owners.get(exported);
      if (owner !== undefined) {
        return yield* new ExportsUnreadable({
          message: `The barrel would export ${exported} from ${owner} and ${name}`,
        });
      }
      owners.set(exported, name);
    }
    entries.push(entry);
  }
  return entries;
});

/** One re-export statement, on one line when it fits and one name per line when it does not. */
function reExport(keyword: "export" | "export type", names: ReadonlyArray<string>, entry: string): string {
  const line = `${keyword} { ${names.join(", ")} } from "./${entry}";`;
  if (line.length <= PRINT_WIDTH) return line;
  return [`${keyword} {`, ...names.map((name) => `  ${name},`), `} from "./${entry}";`].join("\n");
}

/** The root barrel's source: each entry's values, then its types, by name. */
const barrelSource = (entries: ReadonlyArray<EntryExports>): string =>
  [
    "/**",
    " * AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY. `scripts/exports.ts` writes it from the entries in",
    " * `src`. Icons, illustrations, emoji, flags, the DataTable entries, the chart and",
    " * color-scheme entries and the Temporal installer stay subpath-only.",
    " */",
    ...entries.flatMap(({ name, values, types }) => [
      ...(values.length > 0 ? [reExport("export", values, name)] : []),
      ...(types.length > 0 ? [reExport("export type", types, name)] : []),
    ]),
    "",
  ].join("\n");

const Manifest = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown), { space: 2 });

/**
 * `package.json` with its `exports` written from the entries: the root, each entry by name, then the
 * stylesheets and the flag files. Keep bare imports of the stylesheets and installer through tree shaking.
 *
 * @param packageRoot - The package directory.
 * @returns The text `package.json` holds.
 */
const manifestSource = Effect.fnUntraced(function* (packageRoot: string) {
  const fs = yield* FileSystem.FileSystem;
  const source = (path: string) => ({ types: path, import: path });
  const names = yield* entryNames(packageRoot);
  const entryPath = (name: string) => `./src/${name}.ts`;
  const exports = {
    ".": source("./src/index.ts"),
    ...Object.fromEntries(names.map((name) => [`./${name}`, source(entryPath(name))])),
    ...FILE_EXPORTS,
  };
  const manifest = yield* Schema.decodeEffect(Manifest)(
    yield* fs.readFileString(join(packageRoot, "package.json"))
  ).pipe(
    Effect.mapError(
      (error) => new ExportsUnreadable({ message: `package.json is not a JSON object: ${error.message}` })
    )
  );
  const sideEffects = ["**/*.css", ...names.filter((name) => INSTALLER_ENTRIES.has(name)).map(entryPath)];
  const text = yield* Schema.encodeEffect(Manifest)({ ...manifest, sideEffects, exports }).pipe(
    Effect.mapError(
      (error) => new ExportsUnreadable({ message: `package.json cannot be written: ${error.message}` })
    )
  );
  return `${text}\n`;
});

/**
 * The root barrel and `package.json` generated from the package's entries.
 *
 * @param packageRoot - The package directory.
 * @returns Both files' text, or the first failure to read an entry or the manifest.
 */
export const generatedExports = (
  packageRoot: string
): Effect.Effect<GeneratedExports, ExportsUnreadable | PlatformError.PlatformError, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    const barrel = barrelSource(yield* barrelEntries(packageRoot));
    const manifest = yield* manifestSource(packageRoot);
    return { barrel, manifest };
  });

/**
 * Writes the root barrel and `package.json`. Both are computed first, so a failure in either
 * writes neither.
 *
 * @param packageRoot - The package directory.
 * @returns Nothing, or the first failure to read an entry, read the manifest or write a file.
 */
export const writeExports = (
  packageRoot: string
): Effect.Effect<void, ExportsUnreadable | PlatformError.PlatformError, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const { barrel, manifest } = yield* generatedExports(packageRoot);
    yield* fs.writeFileString(join(packageRoot, "src/index.ts"), barrel);
    yield* fs.writeFileString(join(packageRoot, "package.json"), manifest);
  });
