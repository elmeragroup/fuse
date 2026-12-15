"use client";

import { use } from "react";
import type { ReactNode } from "react";

import type { ThemeAttributes } from "@elmeragroup/fuse-core/theme/theme-attributes";
import type { ThemeInput } from "@elmeragroup/fuse-core/theme/theme-input";

import type { ColorSchemeOptions, ColorSchemeScriptElementProps } from "./color-scheme";
import { ColorSchemeRoot } from "./color-scheme-root";
import { DocumentWriterContext, useDocumentBrand } from "./document-brand";
import { ThemeContext, useResolvedTheme } from "./theme-context";
import type { Theme } from "./theme-context";

/** Props for `ThemeProvider`, the document's theme and its color scheme options. */
export type ThemeProviderProps = ColorSchemeOptions & {
  /**
   * The document's theme. The provider validates it with `validateTheme`, which gives the rule for
   * an invalid theme.
   */
  theme: ThemeInput;
  /** The app that reads the theme and the color scheme. */
  children: ReactNode;
  /**
   * Whether the provider suppresses CSS transitions while it changes `data-theme`, so a color
   * scheme change does not animate every color. Defaults to `false`.
   */
  disableTransitionOnChange?: boolean;
  /**
   * Whether the provider renders the color scheme script itself, before its children. Defaults to
   * `false`, because a `ColorSchemeScript` that the host places in `<head>` sets the color scheme
   * before first paint. Turn it on only when the host places none. The injected script runs only
   * from server-rendered HTML, where it runs before the provider's children paint. React does not
   * run a script it creates on the client, so a mount without server-rendered HTML gets no
   * first-paint script. In development, the provider warns when it is on and another color scheme
   * script already ran.
   */
  injectColorSchemeScript?: boolean;
  /**
   * The CSP nonce for the injected script and for the style that `disableTransitionOnChange`
   * adds.
   */
  nonce?: string;
  /** Extra attributes for the injected script. Without `injectColorSchemeScript` it has no effect. */
  scriptProps?: ColorSchemeScriptElementProps;
};

/**
 * The provider of the document's theme and color scheme. Render one around the app.
 *
 * A `ThemeProvider` inside another one only validates its `theme`. It writes nothing and ignores
 * its color scheme props, and `useTheme` below it returns the same theme as above it. Use
 * `ThemeScope` to re-theme a subtree.
 *
 * A second React root with its own top-level `ThemeProvider` gets its own color-scheme state.
 * `setColorScheme` in one root does not reach the other root's readers, and the other provider can
 * write its own scheme back to `data-theme` when it next commits. Render a widget that needs the
 * theme under the app's provider, and use a portal from that subtree if the widget belongs
 * elsewhere in the DOM. In development, Fuse warns once per document when two such providers from
 * the same copy of Fuse are mounted at the same time.
 *
 * The provider sets no attributes on `<html>` in a server render. For the first paint, spread
 * `documentAttributes` on `<html>` and place `ColorSchemeScript` in `<head>`. On the client, the
 * provider writes the theme's `data-theme-*` attributes on `<html>`. It never writes
 * `data-density`. In development, its first commit warns when the document has no color scheme
 * script, when that script's options differ from the provider's, and when `data-theme-*`
 * attributes already on `<html>` differ from its theme.
 *
 * On the client, the provider also keeps `data-theme` on `<html>` at the resolved color scheme. It
 * follows a preference that another tab stores, and the system setting while `enableSystem` is on.
 * `setColorScheme` changes the preference and stores it when storage accepts the write.
 */
export function ThemeProvider(props: ThemeProviderProps) {
  const hasDocumentWriter = use(DocumentWriterContext);
  if (hasDocumentWriter) {
    return <NestedThemeValidator theme={props.theme}>{props.children}</NestedThemeValidator>;
  }
  return <DocumentThemeWriter {...props} />;
}

// Nested providers never fork the document writer; they only validate their own theme.
// useResolvedTheme memoizes on primitive axis values so a production coercion warns once per
// illegal theme, not on every re-render.
function NestedThemeValidator({ theme, children }: { theme: ThemeInput; children: ReactNode }) {
  useResolvedTheme(theme);
  return children;
}

// The throw for an invalid theme directly follows the one hook it depends on; everything the
// writer does with a valid theme lives in DocumentBrandWriter and ColorSchemeRoot below.
function DocumentThemeWriter({ theme, children, ...colorScheme }: ThemeProviderProps) {
  const resolved = useResolvedTheme(theme);
  return (
    <DocumentBrandWriter theme={resolved.theme} attributes={resolved.attributes}>
      <ColorSchemeRoot {...colorScheme}>{children}</ColorSchemeRoot>
    </DocumentBrandWriter>
  );
}

function DocumentBrandWriter({
  theme,
  attributes,
  children,
}: {
  theme: Theme;
  attributes: ThemeAttributes;
  children: ReactNode;
}) {
  useDocumentBrand(attributes);

  return (
    <DocumentWriterContext.Provider value={true}>
      <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
    </DocumentWriterContext.Provider>
  );
}

/**
 * The theme of the nearest `ThemeScope` or document `ThemeProvider` above the caller, whichever is
 * closer. A `ThemeProvider` nested inside another does not count, because it only validates its
 * `theme`. It throws when called outside both.
 */
export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (theme === undefined) {
    throw new Error("useTheme must be used within ThemeProvider or ThemeScope");
  }
  return theme;
}
