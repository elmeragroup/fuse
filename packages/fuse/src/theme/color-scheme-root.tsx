"use client";

import { createContext, useEffect, useInsertionEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { createBrowserColorSchemePlatform } from "@elmeragroup/fuse-core/dom/color-scheme-browser-platform";
import { createColorSchemeRuntime } from "@elmeragroup/fuse-core/theme/color-scheme-runtime";
import type {
  ColorSchemeRuntime,
  ColorSchemeRuntimeConfig,
} from "@elmeragroup/fuse-core/theme/color-scheme-runtime";

import { resolveColorSchemeOptions } from "./color-scheme";
import type { ColorSchemeOptions, ColorSchemeScriptElementProps } from "./color-scheme";
import { diagnoseColorSchemeBootstrap } from "./color-scheme-diagnostics";
import { InjectedColorSchemeScript } from "./color-scheme-script";

/**
 * The document's color-scheme runtime, provided by the one `ColorSchemeRoot`. Readers subscribe to
 * the runtime themselves. The value never changes after mount, because a changed context value
 * reaches Suspense boundaries that have not hydrated yet, and React client-renders a boundary it
 * cannot hydrate on the spot. That deletes the server's markers for streamed content.
 */
export const ColorSchemeContext = createContext<ColorSchemeRuntime | undefined>(undefined);

/** The runtime's `force`, for `ForceColorScheme`. It is `undefined` outside a `ColorSchemeRoot`. */
export const ColorSchemeForceContext = createContext<ColorSchemeRuntime["force"] | undefined>(undefined);

/** How many `ForceColorScheme` boundaries enclose a subtree. */
export const ColorSchemeForceDepthContext = createContext(0);

/**
 * Props for `ColorSchemeRoot`, which are `ThemeProvider`'s color-scheme props. They are declared
 * apart from `ThemeProviderProps` so that public type keeps its exact text. A type test checks that
 * the provider's props fit here.
 */
export type ColorSchemeRootProps = ColorSchemeOptions & {
  /** The subtree that reads or forces the color scheme. */
  children: ReactNode;
  /** Whether the runtime suppresses CSS transitions for every `data-theme` write it makes. */
  disableTransitionOnChange?: boolean;
  /** Whether the root renders the bootstrap script instead of expecting the host to place it. */
  injectColorSchemeScript?: boolean;
  /** The CSP nonce for the injected script and the transition-suppression style. */
  nonce?: string;
  /** Extra attributes for the injected script. */
  scriptProps?: ColorSchemeScriptElementProps;
};

/**
 * The provider of the document's color-scheme runtime. It creates the runtime over the browser
 * platform, configures it in the insertion phase of every commit, connects it after mount, runs the
 * one-time bootstrap diagnostics and renders the injected script. Render it exactly once per
 * document, above everything that reads the color scheme.
 *
 * A second React root with its own `ThemeProvider` gets its own runtime, with its own preference
 * and its own `ForceColorScheme` stack. A change made through one runtime does not notify the
 * others on the same document, so after `setColorScheme` in one root the other root's readers keep
 * the old scheme. Another root's provider can write its own scheme back to `data-theme` when it
 * next commits. In development, Fuse warns once per document when two runtimes from the same copy
 * of Fuse are connected at the same time. Render a widget that needs the theme under the app's
 * `ThemeProvider`. Use a portal from that subtree if the widget belongs elsewhere in the DOM.
 *
 * Three reasons decided this for 1.0 (#507). `useDocumentBrand` is also one writer per root, so
 * roots that shared a color scheme could still overwrite each other's brand attributes. A runtime
 * shared between separately built copies of Fuse would fix the runtime's interface for every 1.x
 * release. Sharing a runtime across roots in one bundle can still arrive in a 1.x minor without a
 * breaking change.
 *
 * @param props - The color-scheme options and the subtree.
 * @returns The subtree inside the color-scheme contexts.
 */
export function ColorSchemeRoot({
  children,
  storageKey,
  defaultColorScheme,
  enableSystem,
  forcedColorScheme,
  disableTransitionOnChange = false,
  injectColorSchemeScript = false,
  nonce,
  scriptProps,
}: ColorSchemeRootProps) {
  const manifest = resolveColorSchemeOptions({
    storageKey,
    defaultColorScheme,
    enableSystem,
    forcedColorScheme,
  });
  const config: ColorSchemeRuntimeConfig = { ...manifest, disableTransitionOnChange, nonce };
  const [runtime] = useState(() => createColorSchemeRuntime(config, createBrowserColorSchemePlatform()));
  const diagnosed = useRef(false);

  // No dependency list on purpose: every commit re-runs configure, which is free for an equal
  // config but still corrects a data-theme that host code overwrote. The insertion phase runs
  // before descendant layout effects, and a suspended render never reaches it.
  useInsertionEffect(() => {
    runtime.configure(config);
    if (!diagnosed.current) {
      diagnosed.current = true;
      diagnoseColorSchemeBootstrap(manifest, injectColorSchemeScript);
    }
  });

  useEffect(() => runtime.connect(), [runtime]);

  return (
    <ColorSchemeContext.Provider value={runtime}>
      <ColorSchemeForceContext.Provider value={runtime.force}>
        {injectColorSchemeScript ? (
          <InjectedColorSchemeScript {...manifest} nonce={nonce} scriptProps={scriptProps} />
        ) : null}
        {children}
      </ColorSchemeForceContext.Provider>
    </ColorSchemeContext.Provider>
  );
}
