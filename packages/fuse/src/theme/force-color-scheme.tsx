"use client";

import { use, useEffect, useInsertionEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

import type { ColorSchemeRuntime } from "@elmeragroup/fuse-core/theme/color-scheme-runtime";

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
   * The content the boundary renders. The force lasts while the `ForceColorScheme` is mounted and
   * shown, with or without children.
   */
  children?: ReactNode;
};

type HeldForceProps = {
  readonly force: ColorSchemeRuntime["force"];
  readonly value: ColorScheme;
  readonly depth: number;
};

/**
 * Holds the boundary's force. It renders before the children, so its layout effect runs before
 * theirs, and their first one already reads the forced scheme.
 *
 * React destroys layout effects both when Activity hides the boundary and when a Suspense boundary
 * shows its fallback. Only hiding ends the force, so the layout effect has no cleanup, and two
 * others release: the passive effect, which React destroys for Activity alone, and the insertion
 * effect, which it cleans up before paint on an unmount and on a changed `value`. After a
 * transition hides the boundary, the passive release can come one frame late.
 */
function HeldForce({ force, value, depth }: HeldForceProps): null {
  const releaseRef = useRef<(() => void) | null>(null);
  useInsertionEffect(
    () => () => {
      releaseRef.current?.();
      releaseRef.current = null;
    },
    [force, value, depth]
  );
  useLayoutEffect(() => {
    releaseRef.current ??= force(value, depth);
  }, [force, value, depth]);
  useEffect(
    () => () => {
      releaseRef.current?.();
      releaseRef.current = null;
    },
    []
  );
  return null;
}

/**
 * A boundary that forces the document's color scheme while it is mounted and shown, such as on a
 * page that exists in one scheme only. It renders its children and no element. The force applies to
 * the whole document, not to the subtree. It changes `data-theme` on `<html>` and the
 * `resolvedColorScheme` that `useColorScheme` returns. It ends while React's `Activity` hides the
 * boundary, as a router that keeps the last page does, and holds while a Suspense boundary shows its
 * fallback. It leaves the user's stored preference alone and beats `forcedColorScheme` on
 * `ThemeProvider`. Among several, the most deeply nested one wins. At equal depth, the one that
 * mounted, came back from hidden or changed its `value` last wins.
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

  return (
    <ColorSchemeForceDepthContext.Provider value={depth}>
      <HeldForce force={force} value={value} depth={depth} />
      {children}
    </ColorSchemeForceDepthContext.Provider>
  );
}
