import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { instanceIds } from "@elmeragroup/fuse-core/icons/svg-art";
import type { SvgArt } from "@elmeragroup/fuse-core/icons/svg-art";

import { ArtInstance, artChildren, drawOn, svgText } from "./svg-art";

/** The caller's `<svg>` builder. */
export type SvgBuilder<Msg, R = never> = Html.SvgElement<Msg, R, SVGSVGElement, "svg">;

/** What a drawn asset takes: the caller's `<svg>`, its accessible name, and a key for repeated instances. */
export type BespokeSvgOptions<Msg, R = never> = {
  /** The `<svg>` to draw on, such as `h.svg.class("size-6")`. Its own attributes win over the drawing's. `h.svg` when left out. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
  /** The accessible name. Omit it, or pass an empty string, for a decorative asset. */
  readonly title?: string | undefined;
  /**
   * Distinguishes two instances of one asset that defines ids in one view; the `<svg>` builder's
   * own key or id does too. Two different assets need none: each instance key is scoped to its drawing.
   */
  readonly key?: string | undefined;
};

/**
 * The naming attributes of a drawn asset, as React Fuse's `decorativeSvgProps` writes them: `role="img"`
 * for a nonempty title, or hidden and unfocusable without one.
 */
export const namingAttributes = (title: string | undefined): Record<string, string> =>
  title ? { role: "img" } : { "aria-hidden": "true", focusable: "false" };

/**
 * A bespoke asset drawn from one of core's drawings: its root attributes, the naming attributes,
 * the caller's attributes over both, then the title and the drawing. A drawing that defines ids
 * draws each instance with ids of its own: the caller's `<svg>` `id`, or one its instance makes.
 *
 * @param art - The drawing.
 * @returns The asset's function.
 */
export const bespokeSvg =
  (art: SvgArt) =>
  <Msg, R = never>(h: Html.H<Msg>, options: BespokeSvgOptions<Msg, R> = {}): View.Content<Msg, R> => {
    const element: SvgBuilder<Msg, R> = options.element ?? h.svg;
    const naming = namingAttributes(options.title);
    if (art.firstId === undefined) {
      const defaults = { ...svgText(art.root, instanceIds(undefined)), ...naming };
      return drawOn(h, element, defaults, options.title, artChildren(h, art, undefined));
    }
    // The instance's child key is scoped to the drawing, so two different drawings in one view
    // need no key, and two of one drawing take the caller's: the option, else the builder's own
    // key, else its id.
    const callerId = element.elementAttrs.id;
    const callerKey = options.key ?? element.elementKey ?? callerId;
    return ArtInstance(h, {
      key: callerKey === undefined ? art.firstId : `${art.firstId}:${callerKey}`,
      view: ({ key }) => {
        const ids = instanceIds(callerId ?? key);
        return drawOn(
          h,
          element,
          { ...svgText(art.root, ids), ...naming },
          options.title,
          artChildren(h, art, callerId ?? key)
        );
      },
    });
  };
