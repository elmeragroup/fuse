"use client";

import type { ReactElement, ReactNode } from "react";

import { tv } from "tailwind-variants";

import { densityAttributes, ThemeScope } from "@elmeragroup/fuse/theme";

import { docsDensityFor } from "../../lib/theme";
import { usePreviewTheme } from "../preview-theme";

const patternStage = tv({
  slots: {
    // The stage repaints the page under the preview theme, as a component demo's stage does, but
    // lays its demo out from the start edge, the way the pattern designs pose a screen.
    stage:
      "text-base sm:p-8 block bg-background p-4 text-foreground [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-background)]",
    footer:
      "text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border bg-muted px-4 py-2.5 font-mono text-muted-foreground",
    file: "ms-auto text-muted-foreground no-underline hover:text-foreground hover:underline",
  },
});

const { stage, footer, file } = patternStage();

type PatternStageProps = {
  children: ReactNode;
};

/**
 * A pattern demo's stage, the one region that renders under the preview theme. It stamps the
 * theme attributes and `data-density` the demo-stage density sheet reads, as `DemoStage` does.
 */
export function PatternStage({ children }: PatternStageProps): ReactElement {
  const { theme } = usePreviewTheme();
  return (
    <ThemeScope
      theme={theme}
      className={stage()}
      data-demo-stage
      {...densityAttributes(docsDensityFor(theme))}>
      {children}
    </ThemeScope>
  );
}

type PatternStageFooterProps = {
  /** The demo file's path under the docs routes, as shown. */
  path: string;
  /** Where the file is browsed. */
  href: string;
};

/** The stage's caption: the theme and density it renders under, and the demo's file. */
export function PatternStageFooter({ path, href }: PatternStageFooterProps): ReactElement {
  const { theme } = usePreviewTheme();
  return (
    <div className={footer()}>
      <span>
        theme = {theme.identity}-{theme.brand}-{theme.segment}
      </span>
      <span aria-hidden="true">·</span>
      <span>density = {docsDensityFor(theme)}</span>
      <a className={file()} href={href} rel="noreferrer">
        {path}
      </a>
    </div>
  );
}
