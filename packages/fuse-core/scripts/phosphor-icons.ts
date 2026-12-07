/**
 * Core's Phosphor data: one module per roster icon under `src/icons/phosphor`, holding the path
 * data of the weights Fuse draws, read from the pinned `@phosphor-icons/react` defs. The generator
 * reads each def's elements and takes only `props.d`; it renders nothing, and it fails on any
 * element or attribute other than `<path d>`. `write` brings the folder in line with the roster,
 * and `check` reports a missing, changed or obsolete module instead.
 */
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { PhosphorGlyph, PhosphorWeight } from "../src/icons/phosphor-glyph.ts";
import { iconModuleSlug, PHOSPHOR_ICON_NAMES } from "../src/icons/roster.ts";

/** The folder of core's Phosphor modules. */
export const PHOSPHOR_DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), "../src/icons/phosphor");

/** The weights Fuse draws, in the order a module lists them. */
const WEIGHTS: ReadonlyArray<PhosphorWeight> = ["regular", "bold", "fill"];

const require = createRequire(import.meta.url);

/** A Phosphor def holds something other than `<path d>` elements. */
export class PhosphorDefInvalid extends Schema.TaggedError<PhosphorDefInvalid>()("PhosphorDefInvalid", {
  message: Schema.String,
}) {}

/** A Phosphor def or a core module could not be read or written. */
export class PhosphorIoFailed extends Schema.TaggedError<PhosphorIoFailed>()("PhosphorIoFailed", {
  message: Schema.String,
}) {}

/** A `<path>` element, read as data; its props are decoded strictly by {@link PathProps}. */
const PathElement = Schema.Struct({
  type: Schema.Literal("path"),
  props: Schema.Record(Schema.String, Schema.Unknown),
});

/** A path's props: `d`, and nothing else. */
const PathProps = Schema.Struct({ d: Schema.String });

/** React's `Fragment`, which the defs build each weight with: `Symbol.for("react.fragment")`. */
const REACT_FRAGMENT = Symbol.for("react.fragment");

/** A weight's element: a fragment whose children are `<path>` elements, and nothing else. */
const WeightFragment = Schema.Struct({
  type: Schema.UniqueSymbol(REACT_FRAGMENT),
  props: Schema.Record(Schema.String, Schema.Unknown),
});

/** A fragment's children: `<path>` elements, and nothing else. */
const FragmentChildren = Schema.Union([PathElement, Schema.Array(PathElement)]);

/** A path's props decode strictly: a key the schema does not name fails. */
const STRICT = { onExcessProperty: "error" } as const;

/** A def module: a Map from each weight's name to its element. */
const DefModule = Schema.Struct({ default: Schema.instanceOf(Map) });

/**
 * A glyph's path data in every weight Fuse draws, read from one def's Map: each weight must be a
 * fragment of `<path d>` elements; any other element, such as a `<g transform>` around the paths,
 * or any other prop, fails.
 *
 * @param name - The icon's name, for the failure.
 * @param defs - The def's Map from weight to element.
 * @returns The path data of each weight.
 */
export const phosphorGlyph = (
  name: string,
  defs: ReadonlyMap<unknown, unknown>
): Effect.Effect<PhosphorGlyph, PhosphorDefInvalid> =>
  Effect.gen(function* () {
    const paths = (weight: PhosphorWeight) =>
      Effect.gen(function* () {
        const fragment = yield* Schema.decodeUnknownEffect(WeightFragment)(defs.get(weight));
        // The fragment holds its children and nothing else; each child is read loosely, since a React
        // element carries keys of its own beside `type` and `props`.
        const { children, ...rest } = fragment.props;
        if (Object.keys(rest).length > 0) return yield* new PhosphorDefInvalid({ message: "" });
        const elements = yield* Schema.decodeUnknownEffect(FragmentChildren)(children);
        const ds: string[] = [];
        for (const element of [elements].flat()) {
          ds.push((yield* Schema.decodeUnknownEffect(PathProps)(element.props, STRICT)).d);
        }
        return ds;
      }).pipe(
        Effect.mapError(
          () =>
            new PhosphorDefInvalid({
              message: `${name} ${weight}: the weight is not a fragment of <path d> elements`,
            })
        )
      );
    return { regular: yield* paths("regular"), bold: yield* paths("bold"), fill: yield* paths("fill") };
  });

/** The pinned package version, named in each module's header. */
function phosphorVersion(): string {
  const manifest = Schema.decodeSync(Schema.fromJsonString(Schema.Struct({ version: Schema.String })))(
    readFileSync(require.resolve("@phosphor-icons/react/package.json"), "utf8")
  );
  const version = manifest.version;
  return version;
}

/** The module source for one icon. */
function moduleSource(name: string, version: string, glyph: PhosphorGlyph): string {
  const lines = WEIGHTS.map((weight) => `  ${weight}: ${JSON.stringify(glyph[weight])},`);
  return `/**
 * AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY. \`pnpm --filter @elmeragroup/fuse-core generate:icons\` writes it.
 *
 * Phosphor's \`${name}\` from @phosphor-icons/react ${version}, MIT, Copyright (c) 2020 Phosphor Icons.
 */
import type { PhosphorGlyph } from "../phosphor-glyph";

export const ${name} = {
${lines.join("\n")}
} as const satisfies PhosphorGlyph;
`;
}

/** Every roster icon's module, keyed by its file name, read from the pinned defs. */
export const phosphorModules = Effect.gen(function* () {
  const version = phosphorVersion();
  const defsDirectory = join(dirname(require.resolve("@phosphor-icons/react/package.json")), "dist/defs");
  const modules = new Map<string, string>();
  for (const name of PHOSPHOR_ICON_NAMES) {
    // The def module is parsed where it is loaded: a Map from each weight to its element.
    const defs = yield* Effect.tryPromise({
      try: () => import(pathToFileURL(join(defsDirectory, `${name}.es.js`)).href),
      catch: () => new PhosphorIoFailed({ message: `No Phosphor def for ${name} in ${defsDirectory}` }),
    }).pipe(
      Effect.flatMap((loaded) =>
        Schema.decodeUnknownEffect(DefModule)(loaded).pipe(
          Effect.mapError(() => new PhosphorDefInvalid({ message: `${name}: the def exports no Map` }))
        )
      )
    );
    const glyph = yield* phosphorGlyph(name, defs.default);
    modules.set(`${iconModuleSlug(name)}.ts`, moduleSource(name, version, glyph));
  }
  return modules;
});

/** What `check` found: a module the roster needs and the folder lacks, one that differs, or one no icon needs. */
export type PhosphorDrift = {
  readonly missing: readonly string[];
  readonly changed: readonly string[];
  readonly obsolete: readonly string[];
};

/** Compares the folder with fresh modules, without writing. */
export const checkPhosphorIcons = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const expected = yield* phosphorModules;
  const io = (message: string) => () => new PhosphorIoFailed({ message });
  const exists = yield* fs
    .exists(PHOSPHOR_DIRECTORY)
    .pipe(Effect.mapError(io(`Could not read ${PHOSPHOR_DIRECTORY}`)));
  const present: ReadonlyArray<string> = exists
    ? yield* fs
        .readDirectory(PHOSPHOR_DIRECTORY)
        .pipe(Effect.mapError(io(`Could not read ${PHOSPHOR_DIRECTORY}`)))
    : [];
  const changed: string[] = [];
  for (const file of present) {
    const source = expected.get(file);
    if (source === undefined) continue;
    const text = yield* fs
      .readFileString(join(PHOSPHOR_DIRECTORY, file))
      .pipe(Effect.mapError(io(`Could not read ${file}`)));
    if (text !== source) changed.push(file);
  }
  const drift: PhosphorDrift = {
    missing: [...expected.keys()].filter((file) => !present.includes(file)).toSorted(),
    changed: changed.toSorted(),
    obsolete: present.filter((file) => !expected.has(file)).toSorted(),
  };
  return drift;
});

/** Writes every roster module and removes the ones no icon needs. */
export const writePhosphorIcons = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const expected = yield* phosphorModules;
  const io = (message: string) => () => new PhosphorIoFailed({ message });
  yield* fs
    .makeDirectory(PHOSPHOR_DIRECTORY, { recursive: true })
    .pipe(Effect.mapError(io(`Could not create ${PHOSPHOR_DIRECTORY}`)));
  for (const [file, source] of expected) {
    yield* fs
      .writeFileString(join(PHOSPHOR_DIRECTORY, file), source)
      .pipe(Effect.mapError(io(`Could not write ${file}`)));
  }
  for (const file of yield* fs
    .readDirectory(PHOSPHOR_DIRECTORY)
    .pipe(Effect.mapError(io(`Could not read ${PHOSPHOR_DIRECTORY}`)))) {
    if (!expected.has(file))
      yield* fs.remove(join(PHOSPHOR_DIRECTORY, file)).pipe(Effect.mapError(io(`Could not remove ${file}`)));
  }
  return expected.size;
});
