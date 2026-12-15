"use client";

import { useLayoutEffect, useState } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import type { ThemeAttributeName, ThemeAttributes } from "@elmeragroup/fuse-core/theme/theme-attributes";
import type { ThemeInput } from "@elmeragroup/fuse-core/theme/theme-input";

import { ThemeContext, useResolvedTheme } from "./theme-context";
import type { Theme } from "./theme-context";
import { createThemeScopeContainerStore, ThemeScopeContainerContext } from "./theme-scope-container";

/** Props for `ThemeScope`, a native `div`'s props without the `data-theme-*` attributes. */
export type ThemeScopeProps = Omit<useRender.ComponentProps<"div">, ThemeAttributeName> & {
  /**
   * The subtree's theme. The scope validates it with `validateTheme`, which gives the rule for an
   * invalid theme.
   */
  theme: ThemeInput;
};

/**
 * An element that re-themes its subtree. It renders a `div`, or the `render` element, with the
 * theme's `data-theme-identity`, `data-theme-brand` and `data-theme-segment` attributes.
 * `useTheme` below it returns this theme, unless a closer `ThemeScope` or document `ThemeProvider`
 * encloses the caller. A Fuse overlay whose popup part renders inside the scope portals into the
 * scope's element and takes the scope's theme, unless it names its own `container`. The scope
 * changes neither the color scheme nor the density, which belong to the document. It works without
 * a `ThemeProvider` above it.
 */
export function ThemeScope({ theme, render, ref, children, ...rest }: ThemeScopeProps) {
  const resolved = useResolvedTheme(theme);
  return (
    <ThemeScopeElement
      {...rest}
      render={render}
      ref={ref}
      theme={resolved.theme}
      attributes={resolved.attributes}>
      {children}
    </ThemeScopeElement>
  );
}

// The throw for an invalid theme directly follows the one hook it depends on in ThemeScope;
// the element's own hooks run only for a valid theme.
function ThemeScopeElement({
  theme,
  attributes,
  render,
  ref,
  children,
  ...rest
}: Omit<ThemeScopeProps, "theme"> & { theme: Theme; attributes: ThemeAttributes }) {
  const [container] = useState(createThemeScopeContainerStore);
  // Runs on mount and again on every reveal of a Suspense boundary that hid the scope, where an
  // element deleted while hidden never had its ref detached a second time.
  useLayoutEffect(() => {
    container.revalidate();
  }, [container]);

  const rendered = useRender({
    defaultTagName: "div",
    render,
    ref: ref === undefined ? container.attach : [ref, container.attach],
    props: mergeProps<"div">(rest, {
      ...attributes,
      children,
    }),
  });

  return (
    <ThemeContext.Provider value={theme}>
      <ThemeScopeContainerContext.Provider value={container}>{rendered}</ThemeScopeContainerContext.Provider>
    </ThemeContext.Provider>
  );
}
