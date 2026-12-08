"use client";

import { useId, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { themeSlug } from "@elmeragroup/fuse/theme";

import { docsDensityFor } from "../lib/theme";
import { tv } from "../lib/tv";
import type { DemoLayout } from "./demo-stage";
import { DocsCodePre } from "./docs-code-pre";
import { usePreviewTheme } from "./preview-theme";
import { CopySourceButton, useHighlightedSource } from "./source-code";

type GuidanceDemoProps = {
  /** The theme-tinted stage with the demo in it. */
  stage: ReactNode;
  /** The demo file's path under the docs routes, such as `patterns/forms/demos/forms-anatomy.tsx`. */
  path: string;
  /** The demo file's raw source, which the code region shows until its highlighted markup arrives. */
  sourceText: string;
  /** The route that serves the source's highlighted markup, fetched when the code first opens. */
  sourceHref: string;
  /**
   * `framed`, the default, boxes the stage and names the preview theme and density under it.
   * `comparison` leaves a comparison's cards on the page, with a quiet line of the file and the
   * toggle under them, and boxes the source alone.
   */
  layout?: DemoLayout;
};

const guidanceDemo = tv({
  slots: {
    root: "not-prose",
    footer: "text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-muted-foreground",
    // The path and the toggle wrap as one group, so the toggle never takes a row alone.
    file: "ms-auto flex min-w-0 items-center gap-4",
    path: "min-w-0 wrap-anywhere",
    toggle: "shrink-0 font-sans",
    // The copy action floats in the code's top end corner.
    code: "relative isolate bg-card",
    actions: "absolute end-3 top-3 z-10",
  },
  variants: {
    layout: {
      framed: {
        // The box clips the stage to its corners. It is not positioned, so the popups a demo
        // portals into its stage keep the document as their containing block.
        root: "overflow-hidden rounded-xl border border-border",
        footer: "border-t border-border bg-muted px-4 py-2",
        code: "border-t border-border",
      },
      comparison: {
        footer: "pt-2",
        code: "mt-2 overflow-hidden rounded-xl border border-border",
      },
    },
  },
  defaultVariants: {
    layout: "framed",
  },
});

/**
 * A guidance demo's box: the stage, a footer that names the preview theme, its density and the demo
 * file, and a Show code toggle that opens the file's source under the footer. A comparison's cards
 * stand on the page instead, with the file and the toggle on a line under them.
 *
 * The source region is in the server HTML from the start, hidden until the toggle opens it, so
 * the tools that read a demo's source find it as on a component page. Its highlighted markup loads
 * the first time it opens.
 */
export function GuidanceDemo({
  stage,
  path,
  sourceText,
  sourceHref,
  layout,
}: GuidanceDemoProps): ReactElement {
  const { root, footer, file, path: pathSlot, toggle, code, actions } = guidanceDemo({ layout });
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const html = useHighlightedSource(sourceHref, opened);
  const { theme } = usePreviewTheme();
  const codeId = useId();
  return (
    <div className={root()}>
      {stage}
      <div className={footer()}>
        {layout === "comparison" ? null : (
          <>
            <span>theme = {themeSlug(theme)}</span>
            <span aria-hidden="true">·</span>
            <span>density = {docsDensityFor(theme)}</span>
          </>
        )}
        <div className={file()}>
          <span className={pathSlot()}>{path}</span>
          <Button
            size="sm"
            variant="ghost"
            className={toggle()}
            aria-expanded={open}
            aria-controls={codeId}
            onClick={() => {
              setOpen(!open);
              setOpened(true);
            }}>
            {open ? "Hide code" : "Show code"}
          </Button>
        </div>
      </div>
      <div id={codeId} hidden={!open} data-demo-source className={code()}>
        {opened ? (
          <div className={actions()}>
            <CopySourceButton
              sourceText={sourceText}
              label="Copy code"
              copiedStatus="Code copied to the clipboard"
            />
          </div>
        ) : null}
        <DocsCodePre variant="embedded" code={html === null ? { text: sourceText } : { html }} />
      </div>
    </div>
  );
}
