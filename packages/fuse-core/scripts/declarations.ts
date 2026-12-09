/**
 * The declaration check both renderers' builds run after tsdown. Each build entry emits its module
 * and its declaration side by side, so a `.d.ts` with no `.js` beside it is a declaration the
 * bundler named by its source path, such as `dist/fuse-core/src/<path>.d.ts`, instead of by its
 * entry. The patch on `rolldown-plugin-dts` in `pnpm-workspace.yaml` names why one can.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Fails when a declaration in `dist` has no module beside it, so turbo never caches the build.
 *
 * @param dist - The renderer's build output.
 * @throws When a `.d.ts` has no `.js` of the same name beside it, naming each one.
 */
export function assertDeclarationsBesideModules(dist: string): void {
  const strays = readdirSync(dist, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".d.ts") && !existsSync(join(dist, `${file.slice(0, -5)}.js`)))
    .toSorted();
  if (strays.length > 0)
    throw new Error(
      `The build wrote declarations with no module beside them, so their entries lost their names:\n${strays.map((file) => `  dist/${file}`).join("\n")}`
    );
}
