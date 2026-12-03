/**
 * Core's flag assets in a renderer's `dist`: the two-letter SVGs, their LICENSE and provenance,
 * copied beside `core/flags/manifest.js`, whose `new URL("./NO.svg", import.meta.url)` entries
 * resolve to them. Both renderers' builds call it, so each package's flag URLs stay its own.
 */
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { coreSourceRoot } from "./source-closure.ts";

/** The files a renderer ships from core's `src/flags`. */
const shipped = (name: string): boolean =>
  name.endsWith(".svg") || name === "LICENSE" || name === "PROVENANCE.md";

/**
 * Copies core's flag assets into `<distDir>/core/flags`.
 *
 * @param packageRoot - The renderer package, which links core.
 * @param distDir - The renderer's `dist`.
 */
export function copyCoreFlags(packageRoot: string, distDir: string): void {
  const source = join(coreSourceRoot(packageRoot), "flags");
  const destination = join(distDir, "core/flags");
  mkdirSync(destination, { recursive: true });
  for (const name of readdirSync(source).filter(shipped)) {
    copyFileSync(join(source, name), join(destination, name));
  }
}
