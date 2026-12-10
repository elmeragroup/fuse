// The Background part: one of core's tiles repeated over the plot, faded out toward its edges
// through a blurred alpha mask. It is plot output that readers skip.
import type * as Html from "effect/ui/html/Html";

import {
  BACKGROUND_FADE,
  BACKGROUND_SOFTEN,
  BACKGROUND_TILES,
} from "@elmeragroup/fuse-core/components/chart/chart-background-tiles";
import type { ChartBackgroundPattern } from "@elmeragroup/fuse-core/components/chart/chart-types";

import type { SvgBuilder } from "./bespoke-svg";
import type { MarkScope } from "./chart-mark-scope";
import { svg } from "./chart-svg";

/** A Background's options. */
export type ChartBackgroundOptions<Msg, R> = {
  /** The layer the pattern draws in, an `svg`. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /** The pattern drawn behind the marks. Defaults to `dots`. */
  readonly variant?: ChartBackgroundPattern | undefined;
};

/** The Background part. */
export type ChartBackgroundPart<Msg> = <R = never>(
  options?: ChartBackgroundOptions<Msg, R>
) => SvgBuilder<Msg, R>;

/** A tile mark's attribute in SVG's name: React's camel case in kebab case. */
const attributeName = (name: string): string =>
  name.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/**
 * A Background over a plot: the pattern's tile, the soften filter and the fade mask, named from an
 * id unique in the document.
 *
 * @param h - The view helper.
 * @param id - The id the pattern, the filter and the mask are named from.
 * @param options - The element and the pattern.
 * @returns The layer.
 */
export const backgroundOf = <Msg, R = never>(
  h: Html.H<Msg>,
  id: string,
  options: ChartBackgroundOptions<Msg, R> = {}
): SvgBuilder<Msg, R> => {
  const { variant = "dots" } = options;
  const { width, height, transform, marks } = BACKGROUND_TILES[variant];
  return (options.element ?? h.svg)
    .attrs({ "data-slot": "chart-background", "data-variant": variant, "aria-hidden": "true" })
    .children(
      svg("defs").children(
        svg("pattern")
          .attrs({
            id: `${id}-pattern`,
            width: String(width),
            height: String(height),
            patternUnits: "userSpaceOnUse",
            patternTransform: transform,
          })
          .children(
            // A tile's marks never reorder, so the position is their identity.
            marks.map(({ tag, attributes }, index) =>
              svg(tag)
                .key(String(index))
                .attrs(
                  Object.fromEntries(
                    Object.entries(attributes).map(([name, value]) => [attributeName(name), String(value)])
                  )
                )
            )
          ),
        svg("filter")
          .attr("id", `${id}-soften`)
          .children(svg("feGaussianBlur").attr("stdDeviation", String(BACKGROUND_SOFTEN))),
        svg("mask")
          .attrs({ id: `${id}-fade`, maskUnits: "userSpaceOnUse", "mask-type": "alpha" })
          .children(
            svg("rect").attrs({ ...BACKGROUND_FADE, fill: "currentColor", filter: `url(#${id}-soften)` })
          )
      ),
      svg("rect").attrs({
        width: "100%",
        height: "100%",
        fill: `url(#${id}-pattern)`,
        mask: `url(#${id}-fade)`,
      })
    );
};

/**
 * The Background part of one layout.
 *
 * @param scope - The render's mark scope.
 * @param owner - The layout: `ROOT_OWNER` or a Panel's `panelOwner`.
 * @returns The Background part.
 */
export const backgroundPart =
  <Msg>(scope: MarkScope<Msg>, owner: string): ChartBackgroundPart<Msg> =>
  (options = {}) =>
    backgroundOf(
      scope.h,
      `${scope.core.id}-bg-${owner}-${String(scope.ordinal(owner, "background"))}`.replace(/[^\w-]/gu, "_"),
      options
    );
