import * as Predicate from "effect/Predicate";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A value import or re-export of `pkg` or one of its subpaths. A type-only statement is left out,
 * since the compiler erases it and the browser never loads its module.
 */
function specifierPattern(pkg: string): RegExp {
  const name = pkg.replaceAll("/", "\\/");
  return new RegExp(
    `^\\s*(?:import|export)\\s+(?!type\\b)(?:[^;'"]*?\\bfrom\\s+)?["'](${name}(?:\\/[^"']+)?)["']`,
    "gmu"
  );
}

/** A project can share another suite's helpers without loading that suite's cases. */
type SourceRoot = string | { readonly directory: string; readonly exclude: readonly string[] };

/**
 * Every module of `pkg` that the TypeScript sources under `roots` import as values, sorted. A
 * browser project lists them in `optimizeDeps.include`, so Vite bundles each one before the first
 * test runs. A module it found only mid-run would make it optimize again and reload the page, and
 * the running file would fail to import. A component that imports a new module joins the list
 * without editing a config.
 *
 * @param roots - Folders to read, each searched for `.ts` and `.tsx` files at any depth.
 * @param pkg - The package whose root and subpaths to collect, such as `effect`.
 * @returns The specifiers, such as `effect/Schema` or `@base-ui/react/checkbox`.
 */
export function packageSpecifiers(roots: ReadonlyArray<SourceRoot>, pkg: string): ReadonlyArray<string> {
  const pattern = specifierPattern(pkg);
  const specifiers = new Set<string>();
  for (const root of roots) {
    const { directory, exclude } = Predicate.isString(root) ? { directory: root, exclude: [] } : root;
    for (const file of globSync("**/*.{ts,tsx}", {
      cwd: directory,
      exclude: ["**/node_modules/**", ...exclude],
    })) {
      for (const match of readFileSync(join(directory, file), "utf8").matchAll(pattern)) {
        const specifier = match[1];
        if (specifier !== undefined) specifiers.add(specifier);
      }
    }
  }
  return [...specifiers].toSorted();
}

/**
 * Every `effect` module the TypeScript sources under `roots` import as values, sorted.
 *
 * @param roots - Folders to read, each searched for `.ts` and `.tsx` files at any depth.
 * @returns The specifiers, such as `effect/Schema` or `effect/ui/kit`.
 */
export function effectSpecifiers(roots: ReadonlyArray<SourceRoot>): ReadonlyArray<string> {
  return packageSpecifiers(roots, "effect");
}
