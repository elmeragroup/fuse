import { createElement } from "react";
import type { ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";

import type { PhosphorGlyph } from "@elmeragroup/fuse-core/icons/phosphor-glyph";

import { decorativeSvgProps } from "./bespoke-svg";
import { PhosphorSvg } from "./phosphor-svg";

/**
 * Props for every curated Phosphor icon.
 *
 * `title` is the only naming prop. A nonempty title renders `role="img"` and a `<title>`. An
 * omitted or empty title renders the icon decorative, with `aria-hidden="true"` and
 * `focusable="false"`. An untitled icon stays `aria-hidden` even with `aria-label`, so name it
 * with `title`. A caller's `aria-hidden` or `role` still overrides the defaults.
 */
export type ElmeraIconProps = ComponentPropsWithoutRef<"svg"> &
  RefAttributes<SVGSVGElement> & {
    /** The glyph color. Defaults to `currentColor`. */
    color?: string;
    /** The width and height. Defaults to `1em`. */
    size?: string | number;
    /** Whether to draw the glyph flipped left to right. */
    mirrored?: boolean;
    /** The accessible name. Omit it, or pass an empty string, for a decorative icon. */
    title?: string;
    /**
     * The glyph weight. Defaults to `"bold"`. `"regular"` draws a thinner stroke than `"bold"`, and
     * `"fill"` marks a selected or active state.
     */
    weight?: "regular" | "bold" | "fill";
  };

/**
 * Wraps one of core's Phosphor glyphs in the public icon adapter.
 *
 * @param glyph - The glyph's path data in each weight.
 * @param name - The public display name.
 * @returns A server-safe icon component that follows the titled-or-decorative SVG contract.
 */
export function createElmeraIcon(
  glyph: PhosphorGlyph,
  name: string
): (props: ElmeraIconProps) => ReactElement {
  // Bold is the default because Phosphor's regular stroke draws about 28% less ink than the
  // Lucide set the products used before, at every size; bold tracks it within a few percent.
  function ElmeraIcon({ title, weight = "bold", ...props }: ElmeraIconProps): ReactElement {
    // The title renders as the `<title>` element, as Phosphor's `alt` did.
    return createElement(PhosphorSvg, { ...decorativeSvgProps(title), ...props, alt: title, weight, glyph });
  }
  ElmeraIcon.displayName = name;
  return ElmeraIcon;
}
