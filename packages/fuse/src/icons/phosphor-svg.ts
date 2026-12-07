import { createElement } from "react";
import type { ReactElement, ReactNode, Ref, SVGProps } from "react";

import { PHOSPHOR_VIEW_BOX } from "@elmeragroup/fuse-core/icons/phosphor-glyph";
import type { PhosphorGlyph, PhosphorWeight } from "@elmeragroup/fuse-core/icons/phosphor-glyph";

/** What {@link PhosphorSvg} takes: Phosphor's own icon props, a ref, and the glyph to draw. */
export type PhosphorSvgProps = Omit<SVGProps<SVGSVGElement>, "ref" | "color"> & {
  readonly ref?: Ref<SVGSVGElement> | undefined;
  readonly alt?: string | undefined;
  readonly color?: string | undefined;
  readonly size?: string | number | undefined;
  readonly weight?: PhosphorWeight | undefined;
  readonly mirrored?: boolean | undefined;
  readonly children?: ReactNode;
  readonly glyph: PhosphorGlyph;
};

/**
 * Phosphor's `SSRBase` (`@phosphor-icons/react` 2.1.10, MIT, Copyright (c) 2020 Phosphor Icons),
 * drawing core's path data: an `<svg>` sized by `size`, filled with `color`, on Phosphor's view box,
 * mirrored when asked, then the caller's attributes, and inside it `alt` as a `<title>`, the
 * caller's children, and the weight's paths. React Fuse's icons rendered through Phosphor's own
 * `SSRBase` before core held their data; this keeps that markup.
 *
 * @param props - The icon props, the ref and the glyph.
 * @returns The icon.
 */
export function PhosphorSvg({
  ref,
  alt,
  color = "currentColor",
  size = "1em",
  weight = "regular",
  mirrored = false,
  children,
  glyph,
  ...rest
}: PhosphorSvgProps): ReactElement {
  return createElement(
    "svg",
    {
      ref,
      xmlns: "http://www.w3.org/2000/svg",
      width: size,
      height: size,
      fill: color,
      viewBox: PHOSPHOR_VIEW_BOX,
      transform: mirrored ? "scale(-1, 1)" : undefined,
      ...rest,
    },
    alt ? createElement("title", null, alt) : false,
    children,
    glyph[weight].map((d, index) => createElement("path", { key: index, d }))
  );
}
