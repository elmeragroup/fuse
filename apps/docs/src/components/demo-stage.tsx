"use client";

import type { ReactElement, ReactNode } from "react";

import { densityAttributes, ThemeScope } from "@elmeragroup/fuse/theme";

import { docsDensityFor } from "../lib/theme";
import { tv } from "../lib/tv";
import { usePreviewTheme } from "./preview-theme";

/**
 * How a demo draws on its page. `framed` puts it in a box: a padded stage, then a footer. A guidance
 * page's `comparison` draws its cards straight on the page, each with its own stage, and only the
 * file line under them.
 */
export type DemoLayout = "framed" | "comparison";

type DemoStageProps = {
  /**
   * `framed`, the default, gives the demo a padded stage inside its frame. `comparison` gives the
   * cards the preview theme alone, since each draws its own stage.
   */
  layout?: DemoLayout;
  children: ReactNode;
};

const demoStage = tv({
  // The stage lays its demo out in block flow, so the browser's own block/inline split decides
  // the demo's width: a block-level root (a Frame, Card, form, table or a stack) fills the stage
  // up to its own `max-w-*`, whatever state its content is in, and an inline-level root (a
  // Button, Badge or Switch) keeps its width on a centred line. The child rules weigh nothing,
  // so a demo's own margin, alignment or justification wins: a capped root centres, its text
  // starts at the start, and a plain wrapper row keeps its controls centred. The stage positions
  // a root but never lays out what is inside a Fuse part, so `justify-center` skips roots with a
  // `data-slot`: a part such as the Switch track or `Avatar.Group` places its own content. A root
  // with a width of its own, such as `w-96`, shrinks to the stage on a phone instead of running
  // out of it, and a smaller cap the demo sets still wins.
  //
  // Every rule that lays out the stage's roots keys off `data-stage-layout`.
  //
  // The stage repaints the page under the preview theme inside the frame's `Frame.Panel`, which
  // states the docs theme's panel as `--surface`. So the stage states its own fill there too, and a
  // chart or field in a demo cuts out of the stage as it would out of the page.
  base: "text-base flow-root text-foreground [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-background)] [&[data-stage-layout]]:text-center [:where(&[data-stage-layout]>*)]:mx-auto [:where(&[data-stage-layout]>*)]:max-w-full [:where(&[data-stage-layout]>*)]:text-start [:where(&[data-stage-layout]>*:not([data-slot]))]:justify-center",
  variants: {
    layout: {
      // A framed stage is at least 256px tall, with a short demo centred in it, so the frames on a
      // page share a floor and the Code view has room to show code.
      framed: "sm:px-8 min-h-64 content-center bg-background px-0 py-11 min-[360px]:px-3",
      // A comparison's cards sit on the page, as the prose around them does.
      comparison: "",
    },
  },
  defaultVariants: {
    layout: "framed",
  },
});

/**
 * The theme-tinted stage of a frame, the one region that renders under the preview theme.
 *
 * A client component, because it consumes the docs-local preview context: driving the header
 * picker re-renders the stage while the frame chrome and the source stay server-rendered. The
 * stage's own theme attributes and `data-density` name the coordinate it renders under, for the
 * tests and tools that need it. Density is the docs site's density for the previewed identity,
 * stamped on the stage so the demo-stage density re-scope in `globals.css` can take effect inside
 * the sandbox. `data-stage-layout` switches on the rules that lay out the demo's roots.
 */
export function DemoStage({ layout, children }: DemoStageProps): ReactElement {
  const { theme } = usePreviewTheme();
  const density = docsDensityFor(theme);

  return (
    <ThemeScope
      theme={theme}
      className={demoStage({ layout })}
      data-demo-stage
      data-stage-layout
      {...densityAttributes(density)}>
      {children}
    </ThemeScope>
  );
}
