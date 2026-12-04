import { createElement } from "react";
import type { ReactElement } from "react";

import type { SvgArt } from "@elmeragroup/fuse-core/icons/svg-art";

import { decorativeSvgProps } from "./bespoke-svg";
import type { BespokeSvgProps } from "./bespoke-svg";
import { InstancedSvgArt } from "./instanced-svg-art";
import { svgArtChildren, svgArtProps } from "./svg-art";

/**
 * A bespoke asset drawn from one of core's drawings: the drawing's root attributes, the naming
 * props, then the caller's, and inside it the title, then the drawing.
 *
 * @param art - The drawing.
 * @param name - The public display name.
 * @returns The asset's component.
 */
export function createBespokeSvg(art: SvgArt, name: string): (props: BespokeSvgProps) => ReactElement {
  function BespokeSvg({ title, ...props }: BespokeSvgProps): ReactElement {
    if (art.firstId !== undefined) return createElement(InstancedSvgArt, { art, title, ...props });
    return createElement(
      "svg",
      { ...svgArtProps(art.root, (id) => id.name), ...decorativeSvgProps(title), ...props },
      title ? createElement("title", null, title) : null,
      ...svgArtChildren(art, undefined)
    );
  }
  BespokeSvg.displayName = name;
  return BespokeSvg;
}
