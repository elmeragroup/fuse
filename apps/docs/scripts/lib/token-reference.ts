/**
 * The colour token list of the tokens handbook page: every token a library colour utility reads,
 * each with the description the resolved catalog gives it, the same text the Figma sync sends, and
 * its color where every theme agrees on one.
 */

import * as Hex from "@elmeragroup/color/hex";
import type { ResolvedThemeCatalog } from "@elmeragroup/fuse/theme-catalog";

import type { TokenRef } from "../../src/lib/docs-model.ts";
import type { ColorTokenMap } from "./tokens.ts";

/**
 * Every colour token a utility in the library's `@theme` block reads, in name order, with its
 * catalog description and, when every theme and scheme resolve it to one color, that color.
 *
 * @param colors - The utility-to-token map read from the library's `@theme` block.
 * @param catalog - The resolved theme catalog.
 * @returns One colour reference per token, named with its leading dashes.
 * @throws Error when the block names a token that is neither a role nor a primitive, which the
 *   page could not describe.
 */
export function buildTokenReference(
  colors: ColorTokenMap,
  catalog: ResolvedThemeCatalog
): readonly TokenRef[] {
  // Every theme describes its tokens the same way, so the first one speaks for all.
  const [theme] = catalog.themes;
  const entries = [...Object.values(theme.schemes.light.tokens), ...Object.values(catalog.primitives)];
  const descriptions = new Map(entries.map((entry) => [`--${entry.name}`, entry.description]));
  const values = resolvedHexes(catalog);
  return [...new Set(colors.values())]
    .sort((left, right) => left.localeCompare(right))
    .map((name) => {
      const description = descriptions.get(name);
      if (description === undefined) {
        throw new Error(
          `The @theme block maps a colour utility to ${name}, which the theme catalog does not describe.`
        );
      }
      const resolved = values.get(name);
      const constantValue = resolved?.size === 1 ? [...resolved][0] : undefined;
      return constantValue === undefined
        ? { name, isColor: true, description }
        : { name, isColor: true, description, constantValue };
    });
}

/**
 * Each color token's hex in every theme and scheme, by name with its leading dashes. A primitive
 * has one value for the whole library.
 */
function resolvedHexes(catalog: ResolvedThemeCatalog): ReadonlyMap<string, ReadonlySet<string>> {
  const values = new Map<string, Set<string>>();
  const add = (name: string, hex: string) => {
    const seen = values.get(name) ?? new Set<string>();
    seen.add(hex);
    values.set(name, seen);
  };
  for (const { schemes } of catalog.themes) {
    for (const scheme of [schemes.light, schemes.dark]) {
      for (const entry of Object.values(scheme.tokens)) {
        if (entry.kind === "color") add(`--${entry.name}`, Hex.format(entry.value));
      }
    }
  }
  for (const entry of Object.values(catalog.primitives)) add(`--${entry.name}`, Hex.format(entry.value));
  return values;
}

/**
 * Every theme role that holds a length or a font weight rather than a color, in the contract's
 * order, with its catalog description.
 *
 * @param catalog - The resolved theme catalog.
 * @returns One reference per role, named with its leading dashes.
 */
export function buildOtherRoleReference(catalog: ResolvedThemeCatalog): readonly TokenRef[] {
  // Every theme describes its tokens the same way, so the first one speaks for all.
  const [theme] = catalog.themes;
  return Object.values(theme.schemes.light.tokens).flatMap((entry) =>
    entry.kind === "color"
      ? []
      : [{ name: `--${entry.name}`, isColor: false, description: entry.description }]
  );
}

/**
 * The generated module the tokens handbook page imports.
 *
 * @param tokens - The colour tokens, from {@link buildTokenReference}.
 * @param otherRoles - The roles that are not colors, from {@link buildOtherRoleReference}.
 * @returns The module's source.
 */
export function renderTokenReference(tokens: readonly TokenRef[], otherRoles: readonly TokenRef[]): string {
  return `import type { TokenRef } from "../lib/docs-model";

/** Every colour token a Tailwind utility in the library resolves to, with its description. */
export const COLOR_TOKENS: readonly TokenRef[] = ${JSON.stringify(tokens, null, 2)};

/** Every theme role that holds a length or a font weight, with its description. */
export const OTHER_ROLE_TOKENS: readonly TokenRef[] = ${JSON.stringify(otherRoles, null, 2)};
`;
}
