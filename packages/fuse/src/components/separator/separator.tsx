"use client";

import type { ComponentProps, ReactElement } from "react";

import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";

import { separatorClass } from "@elmeragroup/fuse-core/components/separator/separator-class";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";

type SeparatorPrimitiveProps = ComponentProps<typeof SeparatorPrimitive>;

/** Props for `Separator`, which takes Base UI's separator props. */
export type SeparatorProps = Omit<SeparatorPrimitiveProps, "className"> & {
  /**
   * Extra classes, merged after the line's own. A vertical line stretches to the height of its flex
   * row. For a shorter one, add `data-vertical:h-4 data-vertical:self-auto` and center the row with
   * `items-center`. Both classes need a Tailwind build that imports `@elmeragroup/fuse/css`. For a
   * host on the prebuilt `styles.css` whose own Tailwind build does not import that entry, add
   * `data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-auto!`.
   * The line's own `data-vertical:self-stretch` wins over `self-center`, so `h-4 self-center`
   * leaves the line at the top of the row. For a line on each side of a label in a flex row, such
   * as "or continue with", add `data-horizontal:flex-1` to each line so the two share the room the
   * label leaves. For a host on the prebuilt `styles.css` whose own Tailwind build does not import
   * that entry, add `data-[orientation=horizontal]:flex-1!`.
   */
  className?: SeparatorPrimitiveProps["className"];
};

/** A 1px line in the border color that separates content. */
export function Separator({ className, orientation = "horizontal", ...props }: SeparatorProps): ReactElement {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={mergeClassName(className, separatorClass)}
      {...props}
    />
  );
}

Separator.displayName = "Separator";
