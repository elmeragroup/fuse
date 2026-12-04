/**
 * The sheets every renderer publishes from core: `themes.css` from the theme generator, core's raw
 * `fuse.css` with the private sheets it imports, and the standalone `styles.css` compiled from the
 * renderer's built JS.
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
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
