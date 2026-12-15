"use client";

import { use, useInsertionEffect } from "react";
import type { ReactNode } from "react";

import type { ColorScheme } from "./color-scheme";
import { ColorSchemeForceContext, ColorSchemeForceDepthContext } from "./color-scheme-root";

/** Props for `ForceColorScheme`. */
export type ForceColorSchemeProps = {
  /**
   * The color scheme to force. `"system"` makes the document follow the system setting in place of
   * the user's preference, while `enableSystem` on `ThemeProvider` is on.
   */
  value: ColorScheme;
  /**
   * The content the boundary renders. The force lasts while the `ForceColorScheme` is mounted,
   * with or without children.
   */
  children?: ReactNode;
};

/**
 * A boundary that forces the document's color scheme while it is mounted, such as on a page that
 * exists in one scheme only. It renders its children and no element. The force applies to the whole
 * document, not to the subtree. It changes `data-theme` on `<html>` and the `resolvedColorScheme`
 * that `useColorScheme` returns. It leaves the user's stored preference alone and beats
 * `forcedColorScheme` on `ThemeProvider`. Among several, the most deeply nested one wins. At equal
 * depth, the one that mounted or changed its `value` last wins.
 *
 * The force starts when the boundary mounts on the client, so the first paint of a server-rendered
 * page does not show it. Pass `forcedColorScheme` to `ColorSchemeScript` and `ThemeProvider` for a
 * scheme that holds from first paint. It throws when rendered outside `ThemeProvider`.
 */
export function ForceColorScheme({ value, children }: ForceColorSchemeProps) {
  const force = use(ColorSchemeForceContext);
  const parentDepth = use(ColorSchemeForceDepthContext);
  if (force === undefined) {
    throw new Error("ForceColorScheme must be used within ThemeProvider");
  }

  const depth = parentDepth + 1;

  // The release force() returns is the cleanup, so a value change re-applies at the top.
  useInsertionEffect(() => force(value, depth), [force, depth, value]);

  return (
    <ColorSchemeForceDepthContext.Provider value={depth}>{children}</ColorSchemeForceDepthContext.Provider>
  );
}
