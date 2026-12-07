import * as Schema from "effect/Schema";
/**
 * The package's public entries, read from `src`: each `src/<name>.ts` is the entry `./<name>`, and
 * `src/internal/` holds the private modules. From them come `package.json#exports` and the root
 * barrel, `src/index.ts`, which re-exports every entry except the opt-in ones in
 * `SUBPATH_ONLY_ENTRIES`. `scripts/generate-exports.ts` writes both, and `test/exports.test.ts`
 * holds the committed files to this source.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The entries the root barrel leaves out, which a consumer imports by subpath only: the artwork
 * entries and the flag assets.
 */
const SUBPATH_ONLY_ENTRIES: ReadonlySet<string> = new Set(["emoji", "flags", "icons", "illustrations"]);

/** The exports that follow the JS entries: the stylesheets and the flag files. */
const FILE_EXPORTS = {
  "./css": "./src/styles/fuse.css",
  "./styles.css": "./dist/styles.css",
  "./themes.css": "./dist/themes.css",
  "./flags/*.svg": "./dist/core/flags/*.svg",
} as const;

/** The barrel's print width, `printWidth` in `.oxfmtrc.json`, so oxfmt leaves the file as written. */
const PRINT_WIDTH = 110;

/** One entry module's exported names, split as a re-export must name them. */
type EntryExports = {
  /** The entry's name, such as `alert-dialog`. */
  readonly name: string;
  /** Names with a value, each re-exported with `export`. A name that is also a type goes here. */
  readonly values: ReadonlyArray<string>;
  /** Names with only a type, each re-exported with `export type`. */
  readonly types: ReadonlyArray<string>;
};

/**
 * The public entries' names, sorted, from the `.ts` files directly in `src` other than the barrel.
 *
 * @param packageRoot - The package directory.
 * @returns Each entry's name, such as `switch`.
 */
function entryNames(packageRoot: string): ReadonlyArray<string> {
  return readdirSync(join(packageRoot, "src"), { withFileTypes: true })
    .filter((file) => file.isFile() && file.name.endsWith(".ts") && file.name !== "index.ts")
    .map((file) => file.name.slice(0, -".ts".length))
    .toSorted((left, right) => left.localeCompare(right));
}

const DECLARATION =
  /^export (?:declare )?(?:async )?(const|let|var|function\*?|class|enum|type|interface) (\w+)/u;
const LIST = /^export (type )?\{([^}]*)\}/u;

/**
 * Reads the exported names from an entry's source. oxfmt starts every top-level statement at the
 * line's start, so each line that starts with `export` begins one export. A form this reader does
 * not know, such as `export *` or a default export, fails: the barrel would have to guess its names.
 *
 * @param file - The path, for the failure's message.
 * @param source - The module's text.
 * @returns The value and type names it exports.
 */
function readExports(file: string, source: string): Pick<EntryExports, "values" | "types"> {
  const values = new Set<string>();
  const types = new Set<string>();
  const lines = source.split("\n");
  for (const [index, line] of lines.entries()) {
    if (!line.startsWith("export ")) continue;
    const declaration = DECLARATION.exec(line);
    if (declaration !== null) {
      const [, keyword, name] = declaration;
      if (keyword === undefined || name === undefined) throw new Error(`${file}: unread export ${line}`);
      (keyword === "type" || keyword === "interface" ? types : values).add(name);
      continue;
    }
    // A list may run over several lines, up to its closing brace.
    const end = lines.findIndex((candidate, at) => at >= index && candidate.includes("}"));
    const list = LIST.exec(lines.slice(index, end + 1).join(" "));
    if (list === null) throw new Error(`${file}: the barrel cannot read the export ${line}`);
    const [, typeOnly, specifiers = ""] = list;
    for (const specifier of specifiers.split(",").map((part) => part.trim())) {
      if (specifier === "") continue;
      const isType = typeOnly !== undefined || specifier.startsWith("type ");
      const name = specifier.split(/\s+as\s+|\s+/u).at(-1);
      if (name === undefined) throw new Error(`${file}: unread specifier ${specifier}`);
      (isType ? types : values).add(name);
    }
  }
  const sorted = (names: Iterable<string>) => [...names].toSorted((left, right) => left.localeCompare(right));
  return { values: sorted(values), types: sorted([...types].filter((name) => !values.has(name))) };
}

/**
 * The root barrel's entries and their exports, failing when two entries export one name.
 *
 * @param packageRoot - The package directory.
 * @returns The entries the barrel re-exports, in its order.
 */
function barrelEntries(packageRoot: string): ReadonlyArray<EntryExports> {
  const owners = new Map<string, string>();
  return entryNames(packageRoot)
    .filter((name) => !SUBPATH_ONLY_ENTRIES.has(name))
    .map((name) => {
      const file = `src/${name}.ts`;
      const entry = { name, ...readExports(file, readFileSync(join(packageRoot, file), "utf8")) };
      for (const exported of [...entry.values, ...entry.types]) {
        const owner = owners.get(exported);
        if (owner !== undefined)
          throw new Error(`The barrel would export ${exported} from ${owner} and ${name}`);
        owners.set(exported, name);
      }
      return entry;
    });
}

/** One re-export statement, on one line when it fits and one name per line when it does not. */
function reExport(keyword: "export" | "export type", names: ReadonlyArray<string>, entry: string): string {
  const line = `${keyword} { ${names.join(", ")} } from "./${entry}";`;
  if (line.length <= PRINT_WIDTH) return line;
  return [`${keyword} {`, ...names.map((name) => `  ${name},`), `} from "./${entry}";`].join("\n");
}

/**
 * The root barrel's source: each entry's values, then its types, by name.
 *
 * @param packageRoot - The package directory.
 * @returns The text `src/index.ts` holds.
 */
export function barrelSource(packageRoot: string): string {
  const statements = barrelEntries(packageRoot).flatMap(({ name, values, types }) => [
    ...(values.length > 0 ? [reExport("export", values, name)] : []),
    ...(types.length > 0 ? [reExport("export type", types, name)] : []),
  ]);
  return [
    "/**",
    " * AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY. `scripts/exports.ts` writes it from the entries in",
    " * `src`. Icons, illustrations, emoji and flags stay subpath-only.",
    " */",
    ...statements,
    "",
  ].join("\n");
}

/**
 * `package.json` with its `exports` written from the entries: the root, each entry by name, then the
 * stylesheets and the flag files. Every other field keeps its value and place.
 *
 * @param packageRoot - The package directory.
 * @returns The text `package.json` holds.
 */
export function manifestSource(packageRoot: string): string {
  const source = (path: string) => ({ types: path, import: path });
  const exports = {
    ".": source("./src/index.ts"),
    ...Object.fromEntries(entryNames(packageRoot).map((name) => [`./${name}`, source(`./src/${name}.ts`)])),
    ...FILE_EXPORTS,
  };
  const manifest = Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Unknown))(
    JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"))
  );
  return `${JSON.stringify({ ...manifest, exports }, null, 2)}\n`;
}
