/**
 * The light-scheme value table `src/theme/light-theme-values.ts`, rendered from
 * `resolveThemeCatalog()` and `DENSE_HEADINGS`. The `theme-values` entry reads the table, so its
 * published closure imports neither the token contract nor `@elmeragroup/color`: this script
 * converts every value at generation time. `writeThemeValues` writes the table, and `themeValuesCurrent` reports
 * whether the committed one matches a fresh render.
 */
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { join } from "node:path";

import * as Hex from "@elmeragroup/color/hex";
import { DENSE_HEADINGS } from "@elmeragroup/fuse-core/theme/tokens/dense-headings";

import { resolveThemeCatalog } from "../src/theme/resolve-theme-catalog.ts";
import type { ResolvedScheme, ResolvedThemeCatalog, TokenEntry } from "../src/theme/resolve-theme-catalog.ts";
import { packageRootFromScript } from "./paths.ts";

/** The committed table. */
export const THEME_VALUES_FILE = join(
  packageRootFromScript(import.meta.url),
  "src/theme/light-theme-values.ts"
);

/** The table could not be read or written. */
export class ThemeValuesIoFailed extends Schema.TaggedError<ThemeValuesIoFailed>()("ThemeValuesIoFailed", {
  message: Schema.String,
}) {}

/** The committed table differs from a fresh render. */
export class ThemeValuesStale extends Schema.TaggedError<ThemeValuesStale>()("ThemeValuesStale", {
  message: Schema.String,
}) {}

/**
 * A role or metric name as the table spells it, with `_` in place of `-`. Tailwind reads every
 * file of the package for class candidates, in Fuse's own `styles.css` build and in a host that
 * sources the installed package, and a name such as `accent-foreground` is also a utility. The
 * spelling keeps the table from adding rules to either. The entry restores the `-` when it reads
 * the table, so a name that already holds `_` would not round-trip, and the render refuses it.
 */
const tableKey = (name: string): string => {
  if (!/^[a-z][a-z0-9-]*$/u.test(name)) {
    throw new Error(`light-theme-values.ts cannot spell ${JSON.stringify(name)} as a table key.`);
  }
  return name.replaceAll("-", "_");
};

/** A slug key, quoted because it holds `-`. */
const slugKey = (slug: string): string => JSON.stringify(slug);

/** A tuple of table keys, one per line. */
const tupleLines = (names: readonly string[]): string =>
  names.map((name) => `  ${JSON.stringify(tableKey(name))},`).join("\n");

/** A record of `key: value,` lines at an indent, one entry per line. */
const recordLines = (indent: string, entries: ReadonlyArray<readonly [string, string]>): string =>
  entries.map(([key, value]) => `${indent}${tableKey(key)}: ${value},`).join("\n");

/** The tokens of one kind, in `TOKEN_NAMES` order. */
const tokensOfKind = (scheme: ResolvedScheme, kind: TokenEntry["kind"]) =>
  Object.values(scheme.tokens).filter((entry) => entry.kind === kind);

/** The roles of one kind, in `TOKEN_NAMES` order. */
const rolesOfKind = (scheme: ResolvedScheme, kind: TokenEntry["kind"]): string[] =>
  tokensOfKind(scheme, kind).map((entry) => entry.name);

/** A token's value as a TypeScript literal. */
const tokenValue = (entry: TokenEntry): string =>
  entry.kind === "color"
    ? `{ hex: ${JSON.stringify(Hex.formatOpaque(entry.value))}, alpha: ${String(entry.value.alpha)} }`
    : String(entry.value);

/** One theme's light-scheme record. */
const themeRecord = (scheme: ResolvedScheme): string => {
  const lines = (kind: TokenEntry["kind"]) =>
    recordLines(
      "    ",
      tokensOfKind(scheme, kind).map((entry) => [entry.name, tokenValue(entry)])
    );
  return `  color: {
${lines("color")}
  },
  dimension: {
${lines("dimension")}
  },
  fontWeight: {
${lines("fontWeight")}
  },
  buttonLabelPxMin: ${String(scheme.buttonLabelPxMin)},`;
};

/** The constant of a row, named after the first theme that holds it, such as `NEUTRAL_FKAS_PRIVATE`. */
const rowName = (slug: string): string => slug.replaceAll("-", "_").toUpperCase();

/** One distinct row: its constant, the first theme that holds it, and its rendered body. */
type DistinctRow = { readonly row: string; readonly firstSlug: string; readonly body: string };

/**
 * Every distinct row once, in legal theme order, and the row each slug points at. Themes whose
 * light-scheme values are equal share one row, so a row is written once however many themes hold it.
 */
const distinctRows = (catalog: ResolvedThemeCatalog) => {
  const rows = new Map<string, DistinctRow>();
  const slugs = catalog.themes.map((theme) => {
    const body = themeRecord(theme.schemes.light);
    const known = rows.get(body);
    if (known !== undefined) {
      return { slug: theme.slug, row: known.row };
    }
    const row = rowName(theme.slug);
    rows.set(body, { row, firstSlug: theme.slug, body });
    return { slug: theme.slug, row };
  });
  return { rows: [...rows.values()], slugs };
};

/** Every heading level, in `DENSE_HEADINGS` order. */
const headingLevels = (): string => DENSE_HEADINGS.map(({ level }) => String(level)).join(", ");

/** One line per heading level with its dense type. */
const denseHeadingLines = (): string =>
  DENSE_HEADINGS.map(
    ({ level, size, leading, weight }) =>
      `  ${String(level)}: { fontSize: ${String(size)}, lineHeight: ${String(leading)}, fontWeight: ${String(weight)} },`
  ).join("\n");

/** The table's source, from a resolved catalog. */
const renderTable = (catalog: ResolvedThemeCatalog): string => {
  const [first] = catalog.themes;
  const light = first.schemes.light;
  const metricNames = catalog.density.map((metric) => metric.name);
  const densityRecord = (density: "dense" | "comfortable"): string =>
    recordLines(
      "    ",
      catalog.density.map((metric) => [metric.name, String(metric.px[density])])
    );
  const { rows, slugs } = distinctRows(catalog);
  const rowConstants = rows
    .map(
      ({ row, firstSlug, body }) =>
        `/** The light-scheme values of ${firstSlug}, and of every theme with equal values. */\nconst ${row}: LightThemeRecord = {\n${body}\n};`
    )
    .join("\n\n");
  const themes = slugs.map(({ slug, row }) => `  ${slugKey(slug)}: ${row},`).join("\n");
  return `/**
 * AUTO-GENERATED FILE. DO NOT EDIT DIRECTLY. \`pnpm --filter @elmeragroup/fuse generate:theme-values\`
 * writes it from \`resolveThemeCatalog()\` and \`DENSE_HEADINGS\`, and the test beside it fails when
 * it is stale.
 *
 * Every legal theme's role tokens in the light scheme, every density metric at both densities, and
 * the dense type of every heading level.
 * A color is \`#RRGGBB\` in capitals with a separate alpha, a dimension and a metric are px at the
 * 16px root, and a font weight is the CSS number. \`buttonLabelPxMin\` is the identity's Button label
 * floor in px. The \`theme-values\` entry reads this table, so its published code imports neither the
 * token contract nor the color library. Every name is spelled with \`_\` in place of \`-\`, so
 * Tailwind finds no utility in it, and the entry restores the \`-\`.
 */
import type { Density } from "@elmeragroup/fuse-core/theme/density";
import type { ThemeSlug } from "@elmeragroup/fuse-core/theme/theme-input";

/** Every role token that holds a color, in token contract order. */
const COLOR_KEYS = [
${tupleLines(rolesOfKind(light, "color"))}
] as const;

/** Every role token that holds a length, in token contract order. */
const DIMENSION_KEYS = [
${tupleLines(rolesOfKind(light, "dimension"))}
] as const;

/** Every role token that holds a font weight, in token contract order. */
const FONT_WEIGHT_KEYS = [
${tupleLines(rolesOfKind(light, "fontWeight"))}
] as const;

/** Every density metric, in \`fuse.css\` order. */
const DENSITY_METRIC_KEYS = [
${tupleLines(metricNames)}
] as const;

/** Every heading level, in \`DENSE_HEADINGS\` order. */
const HEADING_LEVELS = [${headingLevels()}] as const;

/** A table key, the name it spells with \`-\` restored. */
export type KeyName<Key extends string> = Key extends \`\${infer Head}_\${infer Tail}\`
  ? \`\${Head}-\${KeyName<Tail>}\`
  : Key;

/** A table key of a color role. */
type ColorKey = (typeof COLOR_KEYS)[number];

/** A table key of a length role. */
type DimensionKey = (typeof DIMENSION_KEYS)[number];

/** A table key of a font-weight role. */
type FontWeightKey = (typeof FONT_WEIGHT_KEYS)[number];

/** A table key of a density metric. */
type DensityMetricKey = (typeof DENSITY_METRIC_KEYS)[number];

/** A role token that holds a color, such as \`primary\`. */
export type ColorRole = KeyName<ColorKey>;

/** A role token that holds a length, such as \`radius\`. */
export type DimensionRole = KeyName<DimensionKey>;

/** A role token that holds a font weight. */
export type FontWeightRole = KeyName<FontWeightKey>;

/** A density metric, such as the md control height. */
export type DensityMetric = KeyName<DensityMetricKey>;

/** A heading level, \`1\` to \`6\`. */
export type HeadingLevel = (typeof HEADING_LEVELS)[number];

/** One theme's light-scheme values, keyed by table key. */
type LightThemeRecord = {
  /** Every color role as \`#RRGGBB\` in capitals and an alpha from 0 to 1. */
  readonly color: { readonly [K in ColorKey]: { readonly hex: \`#\${string}\`; readonly alpha: number } };

  /** Every length role in px at the 16px root. */
  readonly dimension: { readonly [K in DimensionKey]: number };

  /** Every font-weight role as the CSS number. */
  readonly fontWeight: { readonly [K in FontWeightKey]: number };

  /** The least inline padding of a Button label edge, in px. */
  readonly buttonLabelPxMin: number;
};

/** Every legal theme's light-scheme values, keyed by slug. */
type LightThemeTable = { readonly [S in ThemeSlug]: LightThemeRecord };

/** Every density metric in px at the 16px root, per density. */
type DensityValueTable = { readonly [D in Density]: { readonly [K in DensityMetricKey]: number } };

/** Every heading level's dense type, in px at the 16px root, with its weight as the CSS number. */
type DenseHeadingTable = {
  readonly [L in HeadingLevel]: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: number;
  };
};

${rowConstants}

/**
 * Every legal theme's light-scheme values, keyed by slug in legal theme order. Themes with equal
 * values point at one row, so a caller copies a row before handing it out.
 */
export const LIGHT_THEME_VALUES: LightThemeTable = {
${themes}
};

/** Every density metric in px at the 16px root, per density. */
export const DENSITY_VALUES: DensityValueTable = {
  dense: {
${densityRecord("dense")}
  },
  comfortable: {
${densityRecord("comfortable")}
  },
};

/**
 * Every heading level's dense type, in px at the 16px root, with its weight as the CSS number.
 * \`fuse.css\` sets it on a dense document. A comfortable document resets it, so its headings read
 * the theme's heading roles.
 */
export const DENSE_HEADING_VALUES: DenseHeadingTable = {
${denseHeadingLines()}
};
`;
};

/**
 * The table's source, rendered from a fresh catalog. The catalog throws only on a defect in a
 * token module, which this effect keeps as a defect.
 */
export const themeValuesSource = Effect.sync(() => renderTable(resolveThemeCatalog()));

/** Whether the committed table matches a fresh render. */
export const themeValuesCurrent = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const expected = yield* themeValuesSource;
  const committed = yield* fs
    .readFileString(THEME_VALUES_FILE)
    .pipe(Effect.mapError(() => new ThemeValuesIoFailed({ message: `Could not read ${THEME_VALUES_FILE}` })));
  return committed === expected;
});

/** Writes the table from a fresh catalog. */
export const writeThemeValues = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const source = yield* themeValuesSource;
  yield* fs
    .writeFileString(THEME_VALUES_FILE, source)
    .pipe(
      Effect.mapError(() => new ThemeValuesIoFailed({ message: `Could not write ${THEME_VALUES_FILE}` }))
    );
});
