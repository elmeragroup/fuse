import { expectTypeOf, test } from "vitest";

import type {
  ColorScheme,
  ColorSchemeOptions,
  ColorSchemeScriptElementProps,
  ColorSchemeScriptProps,
  Density,
  DensityAttributes,
  DirectionProviderProps,
  DocumentAttributes,
  LocaleProviderProps,
  ForceColorSchemeProps,
  SupportedLocale,
  ThemeInput,
  ThemeSegment,
  ThemeSlug,
  ThemeProviderProps,
  ThemeScopeProps,
  ThemeIdentity,
  UseColorSchemeResult,
} from "../theme";
import {
  coerceTheme,
  ColorSchemeScript,
  colorSchemeScriptSource,
  DENSITIES,
  densityAttributes,
  documentAttributes,
  ForceColorScheme,
  LEGAL_THEMES,
  THEME_SEGMENTS,
  THEME_IDENTITIES,
  useColorScheme,
} from "../theme";
import type * as ThemeApi from "../theme";
import type { ColorSchemeRootProps } from "./color-scheme-root";

test("ThemeInput and ThemeSlug reject illegal pinned-brand permutations", () => {
  expectTypeOf<{
    identity: "neutral";
    brand: "fkab";
    segment: "company";
  }>().toExtend<ThemeInput>();
  expectTypeOf<{
    identity: "branded";
    brand: "fkse";
    segment: "private";
  }>().toExtend<ThemeInput>();
  expectTypeOf<{
    identity: "neutral";
    brand: "elma";
    segment: "private";
  }>().toExtend<ThemeInput>();
  expectTypeOf<{
    identity: "branded";
    brand: "elma";
    segment: "company";
  }>().toExtend<ThemeInput>();

  expectTypeOf<{
    identity: "branded";
    brand: "ngfi";
    segment: "company";
  }>().toExtend<ThemeInput>();

  expectTypeOf<{
    identity: "neutral";
    brand: "fkab";
    segment: "private";
  }>().not.toExtend<ThemeInput>();
  expectTypeOf<{
    identity: "branded";
    brand: "fkse";
    segment: "company";
  }>().not.toExtend<ThemeInput>();

  expectTypeOf<"neutral-fkab-company">().toExtend<ThemeSlug>();
  expectTypeOf<"branded-fkse-private">().toExtend<ThemeSlug>();
  expectTypeOf<"neutral-elma-private">().toExtend<ThemeSlug>();
  expectTypeOf<"branded-elma-company">().toExtend<ThemeSlug>();
  expectTypeOf<"neutral-ngfi-private">().toExtend<ThemeSlug>();
  expectTypeOf<"branded-ngfi-company">().toExtend<ThemeSlug>();
  expectTypeOf<"neutral-fkab-private">().not.toExtend<ThemeSlug>();
  expectTypeOf<"branded-fkse-company">().not.toExtend<ThemeSlug>();
});

test("DirectionProvider takes a writing direction and needs none", () => {
  expectTypeOf<DirectionProviderProps["direction"]>().toEqualTypeOf<"ltr" | "rtl" | undefined>();
  const _bare: DirectionProviderProps = {};
});

test("SupportedLocale is the four shipped locales and locale is required", () => {
  expectTypeOf<SupportedLocale>().toEqualTypeOf<"nb-NO" | "sv-SE" | "en-US" | "fi-FI">();
  expectTypeOf<LocaleProviderProps>().toHaveProperty("locale");
  expectTypeOf<LocaleProviderProps["locale"]>().toEqualTypeOf<SupportedLocale>();
  expectTypeOf<ThemeProviderProps["theme"]>().toEqualTypeOf<ThemeInput>();
  expectTypeOf<ThemeProviderProps>().toHaveProperty("children");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("storageKey");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("defaultColorScheme");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("enableSystem");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("forcedColorScheme");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("disableTransitionOnChange");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("injectColorSchemeScript");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("nonce");
  expectTypeOf<ThemeProviderProps>().toHaveProperty("scriptProps");
  expectTypeOf<ThemeProviderProps["storageKey"]>().toEqualTypeOf<string | undefined>();
  expectTypeOf<ThemeProviderProps["defaultColorScheme"]>().toEqualTypeOf<ColorScheme | undefined>();
  expectTypeOf<ThemeProviderProps["enableSystem"]>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<ThemeProviderProps["forcedColorScheme"]>().toEqualTypeOf<ColorScheme | undefined>();
  expectTypeOf<ThemeProviderProps["disableTransitionOnChange"]>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<ThemeProviderProps["injectColorSchemeScript"]>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<ThemeProviderProps>().not.toHaveProperty("setTheme");
  expectTypeOf<ThemeProviderProps>().not.toHaveProperty("enableColorScheme");
  expectTypeOf<ThemeProviderProps>().not.toHaveProperty("density");
  expectTypeOf<ThemeProviderProps>().not.toHaveProperty("defaultDensity");
  expectTypeOf<ThemeScopeProps>().not.toHaveProperty("density");

  // @ts-expect-error locale is required
  const _missingLocale: LocaleProviderProps = { children: null };

  // @ts-expect-error locale must be one of the four shipped values
  const _badLocale: LocaleProviderProps = { locale: "nn-NO", children: null };

  const _fkabPrivate: ThemeProviderProps = {
    // @ts-expect-error fkab cannot be private
    theme: { identity: "neutral", brand: "fkab", segment: "private" },
    children: null,
  };

  const _fkseCompany: ThemeProviderProps = {
    // @ts-expect-error fkse cannot be company
    theme: { identity: "branded", brand: "fkse", segment: "company" },
    children: null,
  };
});

test("theme constant tuples are public /theme values", () => {
  expectTypeOf(THEME_IDENTITIES).toEqualTypeOf<readonly ["neutral", "branded"]>();
  expectTypeOf(THEME_SEGMENTS).toEqualTypeOf<readonly ["private", "company"]>();
  expectTypeOf(LEGAL_THEMES).toEqualTypeOf<readonly ThemeInput[]>();
  expectTypeOf<(typeof THEME_IDENTITIES)[number]>().toEqualTypeOf<ThemeIdentity>();
  expectTypeOf<(typeof THEME_SEGMENTS)[number]>().toEqualTypeOf<ThemeSegment>();
  expectTypeOf<typeof ThemeApi>().toHaveProperty("LEGAL_THEMES");
  expectTypeOf<typeof ThemeApi>().not.toHaveProperty("composeTheme");
});

test("coerceTheme is the env-free pin-table parse", () => {
  expectTypeOf(coerceTheme).parameter(0).toEqualTypeOf<unknown>();
  expectTypeOf(coerceTheme).returns.toEqualTypeOf<ThemeInput | null>();
});

test("density helpers stamp a two-value document attribute", () => {
  expectTypeOf<Density>().toEqualTypeOf<"dense" | "comfortable">();
  expectTypeOf(DENSITIES).toEqualTypeOf<readonly ["dense", "comfortable"]>();
  expectTypeOf<(typeof DENSITIES)[number]>().toEqualTypeOf<Density>();
  expectTypeOf<DensityAttributes>().toEqualTypeOf<{ "data-density": Density }>();
  expectTypeOf(densityAttributes).parameter(0).toEqualTypeOf<Density>();
  expectTypeOf(densityAttributes).returns.toEqualTypeOf<DensityAttributes>();
});

test("documentAttributes takes the theme and a required density", () => {
  expectTypeOf(documentAttributes).returns.toEqualTypeOf<DocumentAttributes>();
  expectTypeOf<DocumentAttributes>().toHaveProperty("data-density");
  expectTypeOf<DocumentAttributes>().toHaveProperty("data-theme-identity");
  // @ts-expect-error -- no identity implies a density, so a document must name one.
  documentAttributes({ theme: { identity: "branded", brand: "fkas", segment: "private" } });
  const retired = { identity: "external", brand: "fkas", segment: "private" } as const;
  // @ts-expect-error -- the identity values are neutral and branded.
  documentAttributes({ theme: retired, density: "dense" });
});

test("color-scheme bootstrap exports share ColorSchemeOptions including document force", () => {
  expectTypeOf(colorSchemeScriptSource).parameter(0).toMatchTypeOf<ColorSchemeOptions | undefined>();
  expectTypeOf(colorSchemeScriptSource).returns.toEqualTypeOf<string>();
  expectTypeOf<ColorSchemeOptions>().toHaveProperty("forcedColorScheme");
  expectTypeOf<ColorSchemeScriptProps>().toMatchTypeOf<ColorSchemeOptions>();
  expectTypeOf<ColorSchemeScriptProps>().toHaveProperty("nonce");
  expectTypeOf<ColorSchemeScriptProps>().toHaveProperty("scriptProps");
  expectTypeOf<ColorSchemeScriptElementProps>().toHaveProperty("data-cfasync");
  expectTypeOf<ColorSchemeScriptElementProps>().not.toHaveProperty("type");
  expectTypeOf<ColorSchemeScriptElementProps>().not.toHaveProperty("src");
  expectTypeOf<ColorSchemeScriptElementProps>().not.toHaveProperty("children");
  expectTypeOf<ColorSchemeScriptElementProps>().not.toHaveProperty("dangerouslySetInnerHTML");

  const _script = (
    <ColorSchemeScript forcedColorScheme="dark" nonce="csp" scriptProps={{ "data-cfasync": "false" }} />
  );

  // @ts-expect-error type cannot replace the classic script
  const _type: ColorSchemeScriptElementProps = { type: "module" };
  // @ts-expect-error src cannot replace the generated body
  const _src: ColorSchemeScriptElementProps = { src: "/theme.js" };
  // @ts-expect-error children cannot replace the generated body
  const _children: ColorSchemeScriptElementProps = { children: "alert(1)" };
  // @ts-expect-error inner HTML cannot replace the generated body
  const _html: ColorSchemeScriptElementProps = { dangerouslySetInnerHTML: { __html: "alert(1)" } };
});

test("useColorScheme takes no options and returns the specified result shape", () => {
  expectTypeOf(useColorScheme).parameters.toEqualTypeOf<[]>();
  expectTypeOf(useColorScheme).returns.toEqualTypeOf<UseColorSchemeResult>();
  expectTypeOf<UseColorSchemeResult>().toEqualTypeOf<{
    colorScheme: ColorScheme;
    resolvedColorScheme: "light" | "dark" | undefined;
    setColorScheme: (value: ColorScheme) => void;
  }>();

  // @ts-expect-error configuration lives only on ThemeProvider
  useColorScheme({ storageKey: "forked" });
});

test("ForceColorScheme is a runtime-only color-scheme lock", () => {
  expectTypeOf<ForceColorSchemeProps>().toHaveProperty("value");
  expectTypeOf<ForceColorSchemeProps["value"]>().toEqualTypeOf<ColorScheme>();
  expectTypeOf<ForceColorSchemeProps>().toHaveProperty("children");
  expectTypeOf(ForceColorScheme).toBeFunction();

  const _forced = <ForceColorScheme value="dark">locked</ForceColorScheme>;

  // @ts-expect-error force is color-scheme only
  const _brand: ForceColorSchemeProps = { value: "fkas" };
});

test("ColorSchemeRoot accepts every ThemeProvider color-scheme prop", () => {
  // ThemeProvider spreads everything but `theme` onto the internal ColorSchemeRoot.
  expectTypeOf<Omit<ThemeProviderProps, "theme">>().toExtend<ColorSchemeRootProps>();
  expectTypeOf<keyof ColorSchemeRootProps>().toEqualTypeOf<Exclude<keyof ThemeProviderProps, "theme">>();
});
