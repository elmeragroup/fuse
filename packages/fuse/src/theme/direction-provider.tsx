"use client";

import type { ComponentProps, ReactElement } from "react";

import { DirectionProvider as DirectionProviderPrimitive } from "@base-ui/react/direction-provider";

type DirectionProviderPrimitiveProps = ComponentProps<typeof DirectionProviderPrimitive>;

/** Props for `DirectionProvider`, the writing direction and the child tree that reads it. */
export type DirectionProviderProps = DirectionProviderPrimitiveProps & {
  /**
   * The writing direction of the app, `"ltr"` or `"rtl"`. Pass the value the app sets as `dir` on
   * `<html>`.
   */
  direction?: DirectionProviderPrimitiveProps["direction"];
  /** The app, or the part of it that reads in `direction`. */
  children?: DirectionProviderPrimitiveProps["children"];
};

/**
 * A provider of the app's writing direction to the Fuse parts below it that are built on Base UI's
 * direction context. It renders no element and sets no attribute, so a right-to-left app also sets
 * `dir="rtl"` on `<html>`, which the styles read. Wrap a right-to-left app in it with
 * `direction="rtl"`. Without it those parts read left-to-right, so a `Popover.Content` with
 * `side="inline-end"` opens on the right of its trigger. Import it from Fuse. Fuse does not export
 * Base UI's entry, and Base UI is not a peer of Fuse, so a copy of Base UI that the app installs
 * can be a second instance whose context Fuse's parts do not read.
 */
export function DirectionProvider({ direction = "ltr", ...props }: DirectionProviderProps): ReactElement {
  return <DirectionProviderPrimitive direction={direction} {...props} />;
}
