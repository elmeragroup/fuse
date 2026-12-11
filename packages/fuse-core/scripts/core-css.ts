/**
 * The sheets every renderer publishes from core: `themes.css` from the theme generator, core's raw
 * `fuse.css` with the private sheets it imports, and the standalone `styles.css` compiled from the
 * renderer's built JS.
 */
import { Features, browserslistToTargets, transform } from "lightningcss";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { generateThemesCss } from "../src/theme/generate-css.ts";
import { runCommand } from "./run-command.ts";
import { coreSourceRoot } from "./source-closure.ts";

/** The stylesheets core's `fuse.css` imports from its `styles`, which ship beside it. */
const FUSE_CSS_PRIVATE_SHEETS = [
  "frame-variants.css",
  "skeleton-reveal.css",
  "timeline-variants.css",
] as const;

/**
 * Writes `themes.css`, and copies core's `fuse.css` and its private sheets to `styles/`, where the
 * renderer's `css` export points.
 *
 * @param packageRoot - The renderer's directory, which links core.
 * @param distDir - The renderer's `dist`.
 */
export function writeCoreSheets(packageRoot: string, distDir: string): void {
  const coreStyles = join(coreSourceRoot(packageRoot), "styles");
  mkdirSync(join(distDir, "styles"), { recursive: true });
  writeFileSync(join(distDir, "themes.css"), generateThemesCss());
  for (const sheet of ["fuse.css", ...FUSE_CSS_PRIVATE_SHEETS]) {
    copyFileSync(join(coreStyles, sheet), join(distDir, "styles", sheet));
  }
}

/** A renderer's browser floor: the oldest version of each engine its shipped CSS must work in. */
export type BrowserFloor = { readonly chrome: string; readonly safari: string; readonly firefox: string };

/**
 * The lowerings Tailwind's `--optimize` pass leaves out, so a sheet compiled at a floor keeps
 * logical properties, `:dir()` and `light-dark()` as written, as `styles.css` does, and the
 * browser-floor gate still sees them.
 */
const FLOOR_EXCLUDE = Features.LogicalProperties | Features.DirSelector | Features.LightDark;

/**
 * Compiles core's chart sheet to a renderer's `chart.css` at that renderer's floor, as Lightning CSS
 * targets, the same ones Tailwind's `--optimize` pass uses. iOS Safari takes the Safari version, as
 * it does in Tailwind's list. The pass runs unminified: it adds the `-webkit-` prefixes the floor
 * needs, such as `-webkit-mask-image` below Chrome 120 and `-webkit-print-color-adjust` below
 * Chrome 136, and drops the source's comments. The sheet's rules key on `data-slot` and the
 * chart's data attributes, so both renderers' markup reads it.
 *
 * @param packageRoot - The renderer's directory, which links core.
 * @param output - The `chart.css` to write.
 * @param floor - The renderer's browser floor.
 */
export function compileChartCss(packageRoot: string, output: string, floor: BrowserFloor): void {
  const source = join(coreSourceRoot(packageRoot), "components/chart/chart.css");
  const compiled = transform({
    filename: source,
    code: readFileSync(source),
    targets: browserslistToTargets([
      `chrome ${floor.chrome}`,
      `safari ${floor.safari}`,
      `ios_saf ${floor.safari}`,
      `firefox ${floor.firefox}`,
    ]),
    exclude: FLOOR_EXCLUDE,
  });
  writeFileSync(output, compiled.code);
}

/**
 * Compiles the standalone sheet. `--optimize` runs the Lightning CSS pass a Tailwind-source
 * consumer's production build runs, at Tailwind's floor of Chrome 111, Safari 16.4 and Firefox 128.
 * It flattens native CSS nesting, which needs Chrome 112 and Safari 16.5; below that a browser drops
 * each nested `@supports (color: color-mix(...))` block, and a `bg-` color with an alpha paints its opaque
 * fallback. `--minify` stays off so the shipped sheet reads as written.
 *
 * @param packageRoot - The renderer's directory, where `tailwindcss` runs.
 * @param entry - The standalone entry, which sources the built JS.
 * @param output - The `styles.css` to write.
 */
export function compileStandaloneCss(packageRoot: string, entry: string, output: string): void {
  runCommand("pnpm", ["exec", "tailwindcss", "-i", entry, "-o", output, "--optimize"], packageRoot);
}
