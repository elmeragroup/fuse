/**
 * Core's density role table, `src/theme/tokens/density-roles.ts`, assembled from one module per
 * component in `src/theme/tokens/density-roles/`. Each module exports `density`, a
 * `DensityRoleModule`. The table lists every module's parts in ascending `order`, then by file
 * name, each module's keys in their own order, as one object literal: the
 * `fuse/declared-density-role` lint rule reads that literal's keys. `write` writes the table, and
 * `check` reports whether the committed one matches a fresh render.
 */
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { DENSITY_ROLES } from "../src/theme/tokens/density-role.ts";

const TOKENS_DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), "../src/theme/tokens");

/** The folder of per-component density role modules. */
export const DENSITY_ROLES_DIRECTORY = join(TOKENS_DIRECTORY, "density-roles");

/** The assembled table. */
export const DENSITY_ROLES_FILE = join(TOKENS_DIRECTORY, "density-roles.ts");

/** The formatter's line width, so the rendered table is already formatted. */
const PRINT_WIDTH = 110;

/** A density role module is malformed, or two modules declare one key. */
export class DensityRolesInvalid extends Schema.TaggedError<DensityRolesInvalid>()("DensityRolesInvalid", {
  message: Schema.String,
}) {}

/** A density role module or the table could not be read or written. */
export class DensityRolesIoFailed extends Schema.TaggedError<DensityRolesIoFailed>()("DensityRolesIoFailed", {
  message: Schema.String,
}) {}

/** A loaded module: its `density` export, with a role from `DENSITY_ROLES` for every key. */
const DensityModule = Schema.Struct({
  density: Schema.Struct({
    order: Schema.Finite,
    parts: Schema.Record(Schema.String, Schema.Literals(DENSITY_ROLES)),
  }),
});

/** A key as the formatter writes it: bare when it is an identifier, quoted otherwise. */
const keyText = (key: string): string => (/^[A-Za-z_$][\w$]*$/u.test(key) ? key : JSON.stringify(key));

/** One table entry, broken after the colon when it would pass the line width, as the formatter breaks it. */
const entryLines = (key: string, role: string): string => {
  const line = `  ${keyText(key)}: ${JSON.stringify(role)},`;
  return line.length <= PRINT_WIDTH ? line : `  ${keyText(key)}:\n    ${JSON.stringify(role)},`;
};

/** The table's source, from the entries in table order. */
const tableSource = (entries: ReadonlyArray<readonly [string, string]>): string => `/**
 * AUTO-GENERATED FILE. DO NOT EDIT DIRECTLY. \`pnpm --filter @elmeragroup/fuse-core generate:density-roles\`
 * writes it from the modules in \`density-roles/\`. Declare a component's parts in
 * \`density-roles/<component>.ts\`, whose \`DensityRoleModule\` type says how the modules are ordered.
 *
 * Every part declares a density role: which density metrics it reads. A part is a \`data-slot\` the
 * package writes. Where one slot renders with two roles, an override key sets the role for the
 * instances that \`[data-slot="slot"]\` plus its suffix matches. An override key is the slot followed
 * by a CSS selector suffix starting with \`[\` or \`:\`, such as \`card[data-direction=horizontal]\`, or
 * \`sidebar-group:where([data-collapsible=icon] *)\` for the collapsed icon rail. The first matching
 * override in table order wins.
 *
 * CONTEXT.md defines the roles. A \`control\`, \`row\`, \`surface\`, \`label\` or \`body\` part reads
 * a metric of its role through its height, padding, gap or type, even one that is the same at both
 * densities, such as \`--surface-pad-sm\`. A \`heading\` part reads dense defaults or comfortable theme roles.
 * A \`layout\` or \`fixed\` part reads none. The \`fuse/declared-density-role\`
 * lint rule requires every literal \`data-slot\` a library module writes to be a key here.
 */
import type { DensityRole } from "./density-role";

export { DENSITY_ROLES } from "./density-role";
export type { DensityRole } from "./density-role";

/** Every part's density role, keyed by \`data-slot\` or by an override key. */
// oxlint-disable-next-line elmera/no-raw-class-map -- a role table, not classes: \`fixed\` is a role name
export const PART_DENSITY = {
${entries.map(([key, role]) => entryLines(key, role)).join("\n")}
} as const satisfies Readonly<Record<string, DensityRole>>;

/** A \`PART_DENSITY\` key: a \`data-slot\`, or the slot followed by a CSS selector suffix. */
export type DensityPart = keyof typeof PART_DENSITY;
`;

/** The table's source, rendered from the modules in the folder. */
export const densityRolesSource = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const files = (yield* fs
    .readDirectory(DENSITY_ROLES_DIRECTORY)
    .pipe(
      Effect.mapError(
        () => new DensityRolesIoFailed({ message: `Could not read ${DENSITY_ROLES_DIRECTORY}` })
      )
    ))
    .filter((file) => file.endsWith(".ts"))
    .toSorted();
  const modules: Array<{ readonly file: string } & (typeof DensityModule.Type)["density"]> = [];
  for (const file of files) {
    const { density } = yield* Effect.tryPromise({
      try: () => import(pathToFileURL(join(DENSITY_ROLES_DIRECTORY, file)).href),
      catch: () => new DensityRolesIoFailed({ message: `Could not load density-roles/${file}` }),
    }).pipe(
      // The module is parsed where it is loaded: a `density` export whose roles are DENSITY_ROLES.
      Effect.flatMap((loaded) =>
        Schema.decodeUnknownEffect(DensityModule)(loaded).pipe(
          Effect.mapError(
            (error) =>
              new DensityRolesInvalid({
                message: `density-roles/${file} must export \`density\`, a DensityRoleModule whose roles are DENSITY_ROLES: ${error.message}`,
              })
          )
        )
      )
    );
    modules.push({ file, ...density });
  }
  if (modules.length === 0) {
    return yield* new DensityRolesInvalid({ message: `${DENSITY_ROLES_DIRECTORY} holds no modules` });
  }
  const owners = new Map<string, string>();
  const entries: Array<readonly [string, string]> = [];
  // `files` is sorted, and the sort is stable, so equal orders keep file-name order.
  for (const { file, parts } of modules.toSorted((left, right) => left.order - right.order)) {
    for (const [key, role] of Object.entries(parts)) {
      const owner = owners.get(key);
      if (owner !== undefined) {
        return yield* new DensityRolesInvalid({
          message: `density-roles/${owner} and density-roles/${file} both declare ${key}`,
        });
      }
      owners.set(key, file);
      entries.push([key, role]);
    }
  }
  return tableSource(entries);
});

/** Whether the committed table matches a fresh render from the modules. */
export const densityRolesCurrent = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const expected = yield* densityRolesSource;
  const committed = yield* fs
    .readFileString(DENSITY_ROLES_FILE)
    .pipe(
      Effect.mapError(() => new DensityRolesIoFailed({ message: `Could not read ${DENSITY_ROLES_FILE}` }))
    );
  return committed === expected;
});

/** Writes the table from the modules. */
export const writeDensityRoles = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const source = yield* densityRolesSource;
  yield* fs
    .writeFileString(DENSITY_ROLES_FILE, source)
    .pipe(
      Effect.mapError(() => new DensityRolesIoFailed({ message: `Could not write ${DENSITY_ROLES_FILE}` }))
    );
});
