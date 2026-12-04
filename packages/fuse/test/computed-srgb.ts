// React-free, so the Effect UI suites can read computed colors through the pixel helpers too.
import * as CssColor from "@elmeragroup/color/css-color";
import { getOrThrow } from "@elmeragroup/color/result";
import type * as Srgb from "@elmeragroup/color/srgb";

/** A computed color in sRGB. */
export function toSrgb(serialized: string): Srgb.Srgb {
  return CssColor.toSrgb(getOrThrow(CssColor.parse(serialized)));
}
