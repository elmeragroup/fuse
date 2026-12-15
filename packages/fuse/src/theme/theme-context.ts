"use client";

import { createContext, useMemo } from "react";

import { attributesOfValidatedTheme } from "@elmeragroup/fuse-core/theme/theme-attributes";
import type { ThemeAttributes } from "@elmeragroup/fuse-core/theme/theme-attributes";
import { themeSlug } from "@elmeragroup/fuse-core/theme/theme-input";
import type { THEME_AXES } from "@elmeragroup/fuse-core/theme/theme-input";
import type { ThemeInput, ThemeSlug } from "@elmeragroup/fuse-core/theme/theme-input";
import { validateTheme } from "@elmeragroup/fuse-core/theme/validate-theme";

/**
 * A validated theme and its slug, which is what `useTheme` returns: the `identity`, `brand` and
 * `segment` of `ThemeInput`, and `slug`, the theme's canonical name, such as
 * `"branded-fkas-private"`.
 */
export type Theme = ThemeInput & { slug: ThemeSlug };

export const ThemeContext = createContext<Theme | undefined>(undefined);

/** A validated theme and the `data-theme-*` attributes that stamp it. */
type ResolvedTheme = { theme: Theme; attributes: ThemeAttributes };

/**
 * Resolves a theme input once per axis change, so a production pinned-segment coercion warns once
 * per axis change and equal inline theme literals keep their identity. An invalid theme throws its
 * validation error at the calling boundary. A caller with more hooks renders them in a child
 * component, so the throw never changes its hook order.
 *
 * @param theme - The untyped host theme input.
 * @returns The validated theme and its attributes.
 * @throws The validation error for an invalid theme.
 */
export function useResolvedTheme(theme: ThemeInput): ResolvedTheme {
  // SAFETY: untyped CMS or env input is the boundary; optional axis reads keep memo deps from
  // throwing before the memo can validate and report the real error.
  const axes = theme as ThemeInput | null;
  // Every theme axis is one memo key; the length check fails to compile when THEME_AXES gains
  // an axis this list misses.
  const [identity, brand, segment] = [axes?.identity, axes?.brand, axes?.segment] as const satisfies {
    readonly length: (typeof THEME_AXES)["length"];
  };
  return useMemo((): ResolvedTheme => {
    const validated = validateTheme(theme);
    return {
      // SAFETY: validateTheme already coerced pinned segments, so validated satisfies ThemeInput's
      // pin invariant; themeSlug returns the matching slug literal for that member.
      theme: { ...validated, slug: themeSlug(validated) } as Theme,
      attributes: attributesOfValidatedTheme(validated),
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- axis primitives are the equality key; equal inline theme literals must not revalidate
  }, [identity, brand, segment]);
}
