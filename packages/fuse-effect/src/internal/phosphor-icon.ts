import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { PHOSPHOR_VIEW_BOX } from "@elmeragroup/fuse-core/icons/phosphor-glyph";
import type { PhosphorGlyph, PhosphorWeight } from "@elmeragroup/fuse-core/icons/phosphor-glyph";

import { namingAttributes } from "./bespoke-svg";
import type { SvgBuilder } from "./bespoke-svg";
import { drawOn } from "./svg-art";

/** What a Phosphor icon takes: React Fuse's icon props, and the caller's `<svg>`. */
export type IconOptions<Msg, R = never> = {
  /** The `<svg>` to draw on, such as `h.svg.class("size-4")`. Its own attributes win over the icon's. `h.svg` when left out. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /** The accessible name. Omit it, or pass an empty string, for a decorative icon. */
  readonly title?: string | undefined;
  /** The glyph weight. `bold` when left out, as in React Fuse. */
  readonly weight?: PhosphorWeight | undefined;
  /** The width and height. `1em` when left out. */
  readonly size?: string | number | undefined;
  /** The glyph color. `currentColor` when left out. */
  readonly color?: string | undefined;
  /** Whether to draw the glyph flipped left to right. */
  readonly mirrored?: boolean | undefined;
};

/**
 * A Phosphor icon drawn from core's path data, with the attributes React Fuse's icon writes:
 * Phosphor's `<svg>` attributes, then the naming ones, then the caller's, and inside it the title and
 * the weight's paths.
 *
 * @param glyph - The glyph's path data.
 * @returns The icon's function.
 */
export const phosphorIcon =
  (glyph: PhosphorGlyph) =>
  <Msg, R = never>(h: Html.H<Msg>, options: IconOptions<Msg, R> = {}): SvgBuilder<Msg, R> => {
    const {
      element = h.svg,
      title,
      weight = "bold",
      size = "1em",
      color = "currentColor",
      mirrored = false,
    } = options;
    // Phosphor's `<svg>` attributes in its order, `transform` only for a mirrored glyph.
    const written: Array<readonly [string, string]> = [
      ["xmlns", "http://www.w3.org/2000/svg"],
      ["width", String(size)],
      ["height", String(size)],
      ["fill", color],
      ["viewBox", PHOSPHOR_VIEW_BOX],
    ];
    if (mirrored) written.push(["transform", "scale(-1, 1)"]);
    const defaults = Object.fromEntries([...written, ...Object.entries(namingAttributes(title))]);
    return drawOn(
      h,
      element,
      defaults,
      title,
      glyph[weight].map((d) => View.build(h.path.attr("d", d), []))
    );
  };
