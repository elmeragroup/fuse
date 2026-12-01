import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

import { packageRootFromScript } from "./paths";

/** A manifest's `dependencies`: package name to its declared specifier or published range. */
export type Dependencies = Readonly<Record<string, string>>;

/** The `catalog:` block of `pnpm-workspace.yaml`: package name to the exact version the workspace installs. */
export type WorkspaceCatalog = ReadonlyMap<string, string>;

/**
 * Dependencies published at exactly their catalog version rather than a caret range: their
 * styling hooks, data attributes or generated output are part of the rendered result, so a
 * consumer resolving a newer release could change what Fuse renders. `temporal-polyfill` writes
 * the dates and times the date components show in engines without Temporal, through the
 * `Intl.DateTimeFormat` it installs. `sugar-high` writes the token markup and colors `Code`
 * renders, and its 2.6.1 patch release changed them across most JSX sources.
 */
const EXACT_DEPENDENCY_PINS: ReadonlySet<string> = new Set([
  "@base-ui/react",
  "@phosphor-icons/react",
  "sugar-high",
  "temporal-polyfill",
]);

const RELEASE_VERSION = /^\d+\.\d+\.\d+$/;

const CARET_RANGE = /^\^(\d+)(?:\.(\d+)(?:\.(\d+))?)?$/;

/**
 * The first release a caret peer range admits, such as `4.1.0` for `^4.1`.
 *
 * @param range - A caret range: `^<major>[.<minor>[.<patch>]]`.
 * @returns The floor as `<major>.<minor>.<patch>`; throws when the range is not a plain caret range.
 */
export function peerFloorRelease(range: string): string {
  const match = CARET_RANGE.exec(range);
  if (match === null) {
    throw new Error(`Peer range ${range} is not a caret range`);
  }
  const [, major, minor = "0", patch = "0"] = match;
  return `${major}.${minor}.${patch}`;
}

function publishedRange(name: string, version: string): string {
  if (!RELEASE_VERSION.test(version)) {
    throw new Error(`Catalog version ${version} of ${name} is not a plain release version`);
  }
  return EXACT_DEPENDENCY_PINS.has(name) ? version : `^${version}`;
}

/**
 * The published `dependencies`: every workspace dependency, ranged from its catalog version.
 * Exact pins publish the catalog version, and every other dependency publishes `^<catalog version>`.
 *
 * @param declared - The workspace manifest's `dependencies`; every specifier must be `catalog:`.
 * @param catalog - The workspace catalog the `catalog:` specifiers resolve against.
 * @returns The same dependency names with published ranges; throws when a range cannot be derived.
 */
export function publishedDependencies(declared: Dependencies, catalog: WorkspaceCatalog): Dependencies {
  return Object.fromEntries(
    Object.entries(declared).map(([name, specifier]) => {
      if (specifier !== "catalog:") {
        throw new Error(`Workspace dependency ${name} must use catalog:, got ${specifier}`);
      }
      return [name, publishedRange(name, catalogVersion(catalog, name))];
    })
  );
}

/**
 * Parses the `catalog:` block of a `pnpm-workspace.yaml` source. Every entry must be a string
 * version, since a published range is derived from it.
 *
 * @param source - The workspace file's YAML text.
 * @returns The catalog; throws when the file has no catalog or an entry is not a string.
 */
export function parseWorkspaceCatalog(source: string): WorkspaceCatalog {
  const workspace: unknown = parse(source);
  if (!(workspace instanceof Object)) {
    throw new Error("pnpm-workspace.yaml has no catalog mapping");
  }
  // SAFETY: the YAML document is the I/O boundary. Only `catalog` is read, and it stays unknown
  // until the check below rejects every value that is not a mapping.
  const { catalog } = workspace as { readonly catalog?: unknown };
  if (!(catalog instanceof Object) || Array.isArray(catalog)) {
    throw new Error("pnpm-workspace.yaml has no catalog mapping");
  }
  const versions = new Map<string, string>();
  for (const [name, version] of Object.entries(catalog)) {
    // YAML reads an unquoted `2.4` as a number, which would publish a mangled range.
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- workspace-file I/O: a YAML scalar's type is known only at runtime
    if (typeof version !== "string") {
      throw new Error(`pnpm-workspace.yaml catalog entry ${name} must be a version string`);
    }
    versions.set(name, version);
  }
  return versions;
}

/**
 * Reads the catalog of the workspace these scripts belong to. It is located from this module,
 * not from a caller's package root, so a generator run against a scratch copy of the package
 * still resolves the workspace's catalog.
 *
 * @returns The parsed workspace catalog.
 */
export function readWorkspaceCatalog(): WorkspaceCatalog {
  const workspaceRoot = join(packageRootFromScript(import.meta.url), "../..");
  return parseWorkspaceCatalog(readFileSync(join(workspaceRoot, "pnpm-workspace.yaml"), "utf8"));
}

/**
 * The catalog version of a package a check installs.
 *
 * @param catalog - The workspace catalog.
 * @param name - The package name.
 * @returns The exact version the workspace installs; throws when the catalog has no entry.
 */
export function catalogVersion(catalog: WorkspaceCatalog, name: string): string {
  const version = catalog.get(name);
  if (version === undefined) {
    throw new Error(`pnpm-workspace.yaml catalog has no ${name}`);
  }
  return version;
}
