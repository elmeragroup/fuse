/**
 * Fuse's Heading for Effect UI: an `h1` to `h6` in Fuse's heading recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's heading builder in the shape of the kit's
 *   `Separator`. It is a view function that returns the builder, so the consumer chains children
 *   and attributes on the result.
 * - Parts: `heading`, as React Fuse writes it. It adds no markup.
 * - Level: `level` picks the tag, `h2` when left out, and levels 1 to 3 read the theme's
 *   `--heading-<level>-*` roles where `size` or `font` is unset, as in React Fuse. An `element`
 *   given for another level keeps its own tag and takes `level`'s classes, as React Fuse's
 *   `render` does.
 * - Classes: a class on the element merges after the recipe's and wins a conflict, as
 *   `className` does.
 */
import type * as Html from "effect/ui/html/Html";

import { headingClass } from "@elmeragroup/fuse-core/components/heading/heading-class";
import type {
  HeadingClassOptions,
  HeadingLevel,
} from "@elmeragroup/fuse-core/components/heading/heading-class";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

export type { HeadingLevel } from "@elmeragroup/fuse-core/components/heading/heading-class";

/** The tag of a heading builder, `h1` to `h6`. */
export type HeadingTag = `h${HeadingLevel}`;

/**
 * A heading builder: what `Heading` accepts as `element`, from the consumer's `h.h1` to `h.h6`, and
 * what it returns.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type HeadingElement<Msg, R = never> = TagBuilder<Msg, R, HeadingTag>;

/**
 * Options for `Heading`: the recipe axes, the outline level and the element.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type HeadingOptions<Msg, R> = Omit<HeadingClassOptions, "level" | "variant" | "size" | "font"> &
  TextColorProps<HeadingClassOptions["variant"]> & {
    /** The consumer's heading builder, to stack a part on it. `h.h<level>` when left out. */
    readonly element?: HeadingElement<Msg, R> | undefined;
    /**
     * The outline level, `1` to `6`, which picks the tag. For levels 1 to 3 it also picks the
     * theme's size, line height and weight: `--heading-<level>-size` and `--heading-<level>-leading`
     * apply when `size` is unset, and `--heading-<level>-weight` when `font` is unset. `2` when left
     * out.
     */
    readonly level?: HeadingLevel | undefined;
    /**
     * The type size. Setting it replaces the level's theme size and line height with the recipe's,
     * so use it only where a heading must differ from its level. A size class on the element
     * replaces them too.
     */
    readonly size?: HeadingClassOptions["size"];
    /** The font weight. Setting it replaces the level's theme weight, and so does a weight class on the element. */
    readonly font?: HeadingClassOptions["font"];
  };

/**
 * Fuse's Heading. It returns the heading builder, with `data-slot="heading"` and the recipe's
 * classes, so the consumer chains children on the result.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The recipe axes, `level` and `element`.
 * @returns The heading builder.
 */
export const Heading = <Msg, R = never>(
  h: Html.H<Msg>,
  options: HeadingOptions<Msg, R> = {}
): HeadingElement<Msg, R> => {
  const { element, level = 2, variant = "default", ...recipe } = options;
  const base: HeadingElement<Msg, R> = element ?? h[`h${level}`];
  return styled(base.attrs({ "data-slot": "heading" }), headingClass({ ...recipe, level, variant }));
};
