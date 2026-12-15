import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { BESPOKE_ICON_NAMES, LOGO_NAMES, PHOSPHOR_ICON_NAMES } from "@elmeragroup/fuse-core/icons/roster";
import {
  coreSourceRoot,
  fileExists,
  isSkippedSourceFile,
  resolveExistingSource,
  SOURCE_EXTENSIONS,
  walkImportedSourceFiles,
} from "@elmeragroup/fuse-core/scripts/source-closure";
import type { CoreSourceFile } from "@elmeragroup/fuse-core/scripts/source-closure";

import { requireFlagsDirectory } from "./flag-assets.ts";
import { parseFacadeValueExports } from "./parse-facade.ts";
import { packageRootFromScript, toPosix } from "./paths.ts";

/** Public bare component entries, including explicitly deferred entries below. */
export const BARE_COMPONENT_ENTRIES = [
  "accordion",
  "alert",
  "alert-dialog",
  "avatar",
  "badge",
  "breadcrumb",
  "button",
  "button-group",
  "card",
  "chart",
  "checkbox",
  "checkbox-card",
  "code",
  "collapsible",
  "combobox",
  "confirm-button",
  "data-table",
  "description-list",
  "dialog",
  "dropdown-menu",
  "emoji",
  "empty",
  "field",
  "frame",
  "heading",
  "input",
  "input-group",
  "item",
  "list-detail",
  "loader",
  "meter",
  "number-field",
  "pagination",
  "phone-number-field",
  "popover",
  "popover-info-button",
  "radio-group",
  "scroll-area",
  "search-field",
  "select",
  "selection-item",
  "separator",
  "sheet",
  "show",
  "sidebar",
  "skeleton",
  "span",
  "switch",
  "table",
  "tabs",
  "text",
  "text-field",
  "textarea",
  "textarea-field",
  "timeline",
  "toast",
  "toggle",
  "toggle-group",
  "tooltip",
  "tour",
  // plop:component-entry
  "action-bar",
  "carousel",
  "autocomplete-field",
  "combobox-field",
  "autocomplete",
  "file-upload",
  "attachment",
  "aspect-ratio",
  "data-table-filter",
  "toolbar",
  "command",
  "command-virtual",
  "kbd",
  "select-field",
  "slider",
  "form",
  "navigation-menu",
  "link",
  "calendar",
  "range-calendar",
  "date-field",
  "date-picker",
  "date-range-picker",
  "file-trigger",
] as const;

/** Allowlisted entries with no source until they ship. None today. */
export const DEFERRED_ENTRIES: readonly string[] = [];

/**
 * Entries whose public types a committed report in `etc/` guards. `scripts/api-report.ts` fails a
 * type change that the entry's report does not show.
 */
export const API_REPORT_ENTRIES = ["chart", "tour"] as const;

/**
 * Opt-in entries a consumer imports bare for what they install, not for exports. Each source file
 * is the installer itself rather than a facade, exports no value, and stays out of the root
 * barrel. `generate-exports.ts` lists each in `package.json#sideEffects` by the path that manifest
 * resolves, so bundlers keep it.
 */
const INSTALLER_ENTRIES = ["temporal-polyfill"] as const;

export const NON_COMPONENT_JS_ENTRIES = [
  ".",
  "theme",
  "icons",
  "illustrations",
  "flags",
  // Resolved values for renderers without CSS, such as email. Opt-in, so it stays out of the root
  // barrel.
  "theme-values",
  ...INSTALLER_ENTRIES,
] as const;

/** Every registered public JS entry, `.` for the root barrel. */
const PUBLIC_JS_ENTRIES: readonly string[] = [...NON_COMPONENT_JS_ENTRIES, ...BARE_COMPONENT_ENTRIES];

/**
 * In-repo `package.json#exports` only. Neither packed nor in the root barrel.
 */
export const TOOLING_ONLY_JS_ENTRIES = [
  { subpath: "recipe-catalog", sourceFile: "src/components/recipe-catalog.ts" },
  { subpath: "theme-catalog", sourceFile: "src/theme/catalog.ts" },
] as const;

/**
 * In-repo `package.json#exports` only. `build-css` writes each `distFile` into `dist/` beside the
 * published CSS, and the publish `.npmignore` lists the same `distFile`s to keep them out of the tarball.
 */
export const TOOLING_ONLY_CSS_ENTRIES = [
  // Re-scopes both densities onto the docs' demo stage; no consumer surface depends on it.
  { subpath: "demo-stage-density.css", distFile: "demo-stage-density.css" },
] as const;

export const CSS_ENTRY_NAMES = ["css", "styles.css", "themes.css", "chart.css"] as const;

/** Runtime packages that published JS is allowed to import. */
export const runtimeDependencies = [
  "react",
  "react-dom",
  "@base-ui/react",
  "clsx",
  "tailwind-merge",
  "tailwind-variants",
  "@internationalized/string",
  "sugar-high",
  "libphonenumber-js",
  // Only the temporal-polyfill installer entry imports it.
  "temporal-polyfill",
  // The chart layouts.
  "d3-array",
  "d3-shape",
  // Only OPTIONAL_PEER_ENTRIES import these optional peers.
  "@tanstack/react-table",
  "@tanstack/react-virtual",
] as const;

/**
 * Bare component entries that import an optional peer, keyed to that peer. They stay out of the
 * root barrel, like icons, so `import { Button } from "@elmeragroup/fuse"` never
 * resolves a package the consumer may not have installed.
 */
export const OPTIONAL_PEER_ENTRIES = {
  "data-table": "@tanstack/react-table",
  "data-table-filter": "@tanstack/react-table",
  "command-virtual": "@tanstack/react-virtual",
} as const;

/**
 * Bare component entries that stay opt-in subpaths for what they bring. The chart entry depends on
 * `d3-array` and `d3-shape` and needs its own stylesheet, `chart.css`. A runtime that does not
 * tree-shake, such as Node without a bundler, a test runner that externalizes dependencies or a dev
 * server's dependency pre-bundle, loads every module the root barrel re-exports, so chart in the
 * barrel would load the chart modules and d3 for a consumer that renders no chart. Adding an entry
 * to the barrel later breaks no consumer, and taking one out after 1.0.0 would.
 */
export const OPT_IN_COMPONENT_ENTRIES = ["chart"] as const;

export const PUBLISHED_PEER_RANGES = {
  react: "^19",
  "react-dom": "^19",
  // Shipped classes use the 4.1 utilities `wrap-anywhere` and `wrap-break-word`. package:check
  // compiles the packed CSS with this floor's first release.
  tailwindcss: "^4.1",
  // Optional. The data-table entry shares the consumer's copy, because TanStack's contexts and
  // feature objects must be the same instances on both sides.
  "@tanstack/react-table": "^9.2",
  // Optional. The command-virtual entry uses it as its virtualizer, and the consumer installs it
  // beside Fuse.
  "@tanstack/react-virtual": "^3.14",
} as const;

function isOptionalPeerEntry(subpath: string): boolean {
  return Object.hasOwn(OPTIONAL_PEER_ENTRIES, subpath);
}

function isOptInComponentEntry(subpath: string): boolean {
  return OPT_IN_COMPONENT_ENTRIES.some((name) => name === subpath);
}

function isBareComponent(subpath: string): boolean {
  for (const name of BARE_COMPONENT_ENTRIES) {
    if (name === subpath) {
      return true;
    }
  }
  return false;
}

function isDeferredEntry(subpath: string, deferred: readonly string[] = DEFERRED_ENTRIES): boolean {
  return deferred.includes(subpath);
}

const IMPLEMENTATION_DIRECTORIES = new Set(["components", "hooks", "icons", "styles", "theme"]);

export type JsExportEntry = {
  subpath: string;
  sourceFile: string;
  runtimeExports: readonly string[];
  inRootBarrel: boolean;
};

export type CssExportEntry = {
  subpath: string;
  sourceFile: string;
  publishFile: string;
};

export type AssetPatternExport = {
  subpath: string;
  sourceFile: string;
  publishFile: string;
};

export type ExportCondition = {
  types: string;
  import: string;
};

export type DiscoveredEntries = {
  jsEntries: JsExportEntry[];
  cssEntries: CssExportEntry[];
  assetPatterns: AssetPatternExport[];
  sourceFiles: string[];
  coreSourceFiles: CoreSourceFile[];
};

/** The JS files and directory indexes in `src` that no registered public entry claims. */
function unexpectedJsEntryFiles(packageRoot: string): string[] {
  const isEntry = (baseName: string) => PUBLIC_JS_ENTRIES.includes(baseName === "index" ? "." : baseName);
  const unexpected: string[] = [];
  const dir = join(packageRoot, "src");
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return unexpected;
  }

  for (const entry of readdirSync(dir)) {
    const stat = statSync(join(dir, entry));
    const relativePath = `src/${entry}`;
    if (stat.isFile()) {
      if (!SOURCE_EXTENSIONS.some((extension) => entry.endsWith(extension))) {
        continue;
      }
      if (isSkippedSourceFile(relativePath)) {
        continue;
      }
      if (!isEntry(entry.replace(/\.(tsx|ts|jsx|js)$/u, ""))) {
        unexpected.push(toPosix(relativePath));
      }
      continue;
    }
    if (!stat.isDirectory() || IMPLEMENTATION_DIRECTORIES.has(entry)) {
      continue;
    }
    const index = resolveExistingSource(packageRoot, relativePath);
    if (index?.startsWith(`${relativePath}/`) && !isEntry(entry)) {
      unexpected.push(index);
    }
  }
  return unexpected;
}

function iconRuntimeExports(): readonly string[] {
  return [...PHOSPHOR_ICON_NAMES, ...BESPOKE_ICON_NAMES, ...LOGO_NAMES, "BrandLogo"];
}

function sortedNames(names: readonly string[]): string[] {
  return [...names].toSorted((left, right) => left.localeCompare(right));
}

/** Whether an entry is an installer: it exports nothing and its statements are the install. */
export function isInstallerEntry(subpath: string): boolean {
  return INSTALLER_ENTRIES.some((name) => name === subpath);
}

function facadeRuntimeExports(subpath: string, sourceFile: string, packageRoot: string): readonly string[] {
  if (isInstallerEntry(subpath)) {
    return [];
  }
  const parsed = parseFacadeValueExports(sourceFile, readFileSync(join(packageRoot, sourceFile), "utf8"));
  if (subpath === "icons") {
    const roster = iconRuntimeExports();
    if (sortedNames(parsed).join("\0") !== sortedNames(roster).join("\0")) {
      throw new Error(
        `${sourceFile} facade exports do not match the icons roster (parse the facade, do not ignore it)`
      );
    }
    return roster;
  }
  return parsed;
}

function barrelCollisionMessage(name: string, firstSubpath: string, secondSubpath: string): string {
  return `Duplicate barrel export ${name} from ${firstSubpath} and ${secondSubpath}`;
}

function uniqueBarrelRuntimeExports(jsEntries: readonly JsExportEntry[]): string[] {
  const ownerByName = new Map<string, string>();
  const names: string[] = [];
  for (const entry of jsEntries) {
    if (!entry.inRootBarrel || entry.subpath === ".") {
      continue;
    }
    for (const name of entry.runtimeExports) {
      const owner = ownerByName.get(name);
      if (owner !== undefined) {
        throw new Error(barrelCollisionMessage(name, owner, entry.subpath));
      }
      ownerByName.set(name, entry.subpath);
      names.push(name);
    }
  }
  return names.toSorted((left, right) => left.localeCompare(right));
}

/** The package-relative path to the source chart stylesheet that `build-css` compiles to `dist/chart.css`. */
export const CHART_CSS_SOURCE = "src/components/chart/chart.css";

function cssEntries(packageRoot: string): CssExportEntry[] {
  const rawCss = "src/styles/fuse.css";
  if (!fileExists(join(packageRoot, rawCss))) {
    throw new Error(`Missing required CSS source ${rawCss}`);
  }
  return [
    { subpath: "css", sourceFile: rawCss, publishFile: "styles/fuse.css" },
    { subpath: "styles.css", sourceFile: "dist/styles.css", publishFile: "styles.css" },
    { subpath: "themes.css", sourceFile: "dist/themes.css", publishFile: "themes.css" },
    { subpath: "chart.css", sourceFile: CHART_CSS_SOURCE, publishFile: "chart.css" },
  ];
}

function flagAssetPattern(packageRoot: string): AssetPatternExport | undefined {
  if (requireFlagsDirectory(join(coreSourceRoot(packageRoot), "flags")) === "missing") {
    return undefined;
  }
  // The SVGs live in core. In the workspace `flags/` links to core's folder, so the source export
  // stays inside the package; the build copies them beside core's manifest for the published one.
  return {
    subpath: "flags/*.svg",
    sourceFile: "flags/*.svg",
    publishFile: "core/flags/*.svg",
  };
}

export function discoverJsEntriesFromAllowlist(
  packageRoot: string,
  allow: readonly string[],
  deferred: readonly string[] = DEFERRED_ENTRIES
): JsExportEntry[] {
  const jsEntries: JsExportEntry[] = [];
  const seenSubpaths = new Set<string>();
  let rootSourceFile: string | undefined;

  for (const subpath of allow) {
    if (isDeferredEntry(subpath, deferred)) {
      continue;
    }
    const sourceFile = resolveExistingSource(packageRoot, subpath === "." ? "src/index" : `src/${subpath}`);
    if (sourceFile === undefined) {
      throw new Error(`Missing source entry for ${subpath}`);
    }
    if (seenSubpaths.has(subpath)) {
      throw new Error(`Duplicate public entry ${subpath}`);
    }
    seenSubpaths.add(subpath);
    if (subpath === ".") {
      rootSourceFile = sourceFile;
      continue;
    }
    jsEntries.push({
      subpath,
      sourceFile,
      runtimeExports: facadeRuntimeExports(subpath, sourceFile, packageRoot),
      inRootBarrel:
        subpath === "theme" ||
        (isBareComponent(subpath) && !isOptionalPeerEntry(subpath) && !isOptInComponentEntry(subpath)),
    });
  }

  if (rootSourceFile === undefined) {
    throw new Error("Missing source entry for .");
  }
  jsEntries.unshift({
    subpath: ".",
    sourceFile: rootSourceFile,
    runtimeExports: uniqueBarrelRuntimeExports(jsEntries),
    inRootBarrel: true,
  });
  return jsEntries;
}

export function discoverEntries(packageRoot: string): DiscoveredEntries {
  const unexpected = unexpectedJsEntryFiles(packageRoot);
  if (unexpected.length > 0) {
    throw new Error(
      `Unexpected public entry files (not registered in scripts/entries.ts): ${unexpected.join(", ")}`
    );
  }

  const jsEntries = discoverJsEntriesFromAllowlist(packageRoot, PUBLIC_JS_ENTRIES);

  const css = cssEntries(packageRoot);
  const assetPatterns = flagAssetPattern(packageRoot);
  const { sourceFiles, coreSourceFiles } = walkImportedSourceFiles(
    packageRoot,
    jsEntries.map((entry) => entry.sourceFile)
  );

  return {
    jsEntries,
    cssEntries: css,
    assetPatterns: assetPatterns === undefined ? [] : [assetPatterns],
    sourceFiles,
    coreSourceFiles,
  };
}

export function exportKey(subpath: string): string {
  return subpath === "." ? "." : `./${subpath}`;
}

export function sourceExportTarget(entry: JsExportEntry): ExportCondition {
  const target = `./${entry.sourceFile}`;
  return { types: target, import: target };
}

export function publishExportTarget(entry: JsExportEntry): ExportCondition {
  const withoutSrc = entry.sourceFile.replace(/^src\//, "");
  const withoutExt = withoutSrc.replace(/\.(tsx|ts|jsx|js)$/u, "");
  return {
    types: `./${withoutExt}.d.ts`,
    import: `./${withoutExt}.js`,
  };
}

export function sourceCssTarget(entry: CssExportEntry): string {
  return `./${entry.sourceFile}`;
}

export function publishCssTarget(entry: CssExportEntry): string {
  return `./${entry.publishFile}`;
}

export const entries = {
  /**
   * The build's entries: each package source file by its path, which the build emits relative to
   * `src`, and each core module by its name under `dist/core`, such as `core/theme/density`.
   */
  get buildEntries(): [...string[], Record<string, string>] {
    const { sourceFiles, coreSourceFiles } = discoverEntries(packageRootFromScript(import.meta.url));
    const coreEntries = Object.fromEntries(coreSourceFiles.map(({ stem, path }) => [stem, path]));
    return [...sourceFiles, coreEntries];
  },
  runtimeDependencies,
};
