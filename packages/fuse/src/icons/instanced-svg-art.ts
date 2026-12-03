import { createElement, useId } from "react";
import type { ReactElement } from "react";

import { instanceIds } from "@elmeragroup/fuse-core/icons/svg-art";
import type { SvgArt } from "@elmeragroup/fuse-core/icons/svg-art";

import type { BespokeSvgProps } from "./bespoke-svg";
import { decorativeSvgProps } from "./bespoke-svg";
import { svgArtChildren, svgArtProps } from "./svg-art";

/** What {@link InstancedSvgArt} takes: the bespoke props and the drawing. */
export type InstancedSvgArtProps = BespokeSvgProps & { readonly art: SvgArt };

/**
 * A drawing that defines ids, with ids of its own in every instance: the caller's `id`, or one
 * `useId` makes, follows each id the artwork names. Two instances otherwise share ids, and a
 * `url(#…)` in the second then points at the first one's defs, which Chromium does not paint while
 * the first sits in `display: none`. `useId` runs in React's server build too, so this stays a
 * server component.
 *
 * @param props - The drawing and the bespoke props.
 * @returns The `<svg>`.
 */
export function InstancedSvgArt({ art, title, ...props }: InstancedSvgArtProps): ReactElement {
  const generated = useId();
  const key = props.id ?? generated;
  return createElement(
    "svg",
    { ...svgArtProps(art.root, instanceIds(key)), ...decorativeSvgProps(title), ...props },
    title ? createElement("title", null, title) : null,
    ...svgArtChildren(art, key)
  );
}
