import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { SvgArt } from "@elmeragroup/fuse-core/icons/svg-art";

import { bespokeSvg } from "./bespoke-svg";
import type { BespokeSvgOptions } from "./bespoke-svg";

/** What a logo takes: a drawn asset's options and the logo's form. */
export type LogoOptions<Msg, R = never> = BespokeSvgOptions<Msg, R> & {
  /** `"full"` draws the whole logo, and `"mark"` the symbol alone. `"full"` when left out. */
  readonly variant?: "full" | "mark" | undefined;
};

/**
 * A logo drawn from core's drawings of its full form and its mark, as React Fuse's `createLogo` does.
 *
 * @param art - The full logo's drawing and the mark's.
 * @returns The logo's function.
 */
export const logo = (art: { readonly full: SvgArt; readonly mark: SvgArt }) => {
  const full = bespokeSvg(art.full);
  const mark = bespokeSvg(art.mark);
  return <Msg, R = never>(h: Html.H<Msg>, options: LogoOptions<Msg, R> = {}): View.Content<Msg, R> =>
    (options.variant === "mark" ? mark : full)(h, options);
};
