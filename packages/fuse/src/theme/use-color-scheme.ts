"use client";

import { use, useSyncExternalStore } from "react";

import type { UseColorSchemeResult } from "./color-scheme";
import { ColorSchemeContext } from "./color-scheme-root";

/**
 * The document's color scheme and its setter. `colorScheme` is the user's preference, and
 * `resolvedColorScheme` is the scheme the document shows. During a server render and hydration,
 * `colorScheme` is the configured default and `resolvedColorScheme` is `undefined`, so render
 * nothing that depends on the resolved scheme until it is set. It throws when rendered outside
 * `ThemeProvider`.
 */
export function useColorScheme(): UseColorSchemeResult {
  const runtime = use(ColorSchemeContext);
  if (runtime === undefined) {
    throw new Error("useColorScheme must be used within ThemeProvider");
  }
  return useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getServerSnapshot);
}
