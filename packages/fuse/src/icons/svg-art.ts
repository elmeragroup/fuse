import { createElement } from "react";
import type { ReactElement, ReactNode } from "react";

import { instanceIds, svgValueText } from "@elmeragroup/fuse-core/icons/svg-art";
import type { LocalId, SvgArt, SvgAttributes, SvgElement } from "@elmeragroup/fuse-core/icons/svg-art";

/**
 * The React prop for each DOM attribute name the artwork writes that React spells otherwise. React
 * renders the prop back under the DOM name, so the markup keeps the artwork's spelling.
 */
const REACT_NAMES = new Map([
  ["class", "className"],
  ["clip-path", "clipPath"],
  ["clip-rule", "clipRule"],
  ["enable-background", "enableBackground"],
  ["fill-rule", "fillRule"],
  ["stop-color", "stopColor"],
  ["stroke-width", "strokeWidth"],
  ["xml:space", "xmlSpace"],
  ["xmlns:xlink", "xmlnsXlink"],
]);

/** An element's React props: attribute text, and `style` as React's style object. */
export type SvgArtProps = Readonly<Record<string, string | Readonly<Record<string, string>>>>;

/** A `style` declaration list as React's style object: `mask-type:alpha` is `{ maskType: "alpha" }`. */
function styleObject(text: string): Record<string, string> {
  return Object.fromEntries(
    text
      .split(";")
      .filter((declaration) => declaration.includes(":"))
      .map((declaration) => {
        const colon = declaration.indexOf(":");
        const property = declaration.slice(0, colon).trim();
        const camel = property.startsWith("--")
          ? property
          : property.replace(/-([a-z])/gu, (_match, letter: string) => letter.toUpperCase());
        return [camel, declaration.slice(colon + 1).trim()];
      })
  );
}

/**
 * An element's attributes as React props, with each id the artwork defines named by `idOf`.
 *
 * @param attributes - The attributes, by DOM name.
 * @param idOf - The text of an id in this instance.
 * @returns The props.
 */
export function svgArtProps(attributes: SvgAttributes, idOf: (id: LocalId) => string): SvgArtProps {
  return Object.fromEntries(
    Object.entries(attributes).map(([name, value]) => {
      const text = svgValueText(value, idOf);
      return [REACT_NAMES.get(name) ?? name, name === "style" ? styleObject(text) : text];
    })
  );
}

function element(
  [tag, attributes, ...children]: SvgElement,
  idOf: (id: LocalId) => string,
  key: number
): ReactElement {
  return createElement(
    tag,
    { key, ...svgArtProps(attributes, idOf) },
    ...children.map((child, index) => element(child, idOf, index))
  );
}

/**
 * The artwork's children as React elements, each id named for the instance `key`, or as the
 * artwork writes it when `key` is `undefined`.
 *
 * @param art - The drawing.
 * @param key - The instance's key.
 * @returns The children.
 */
export function svgArtChildren(art: SvgArt, key: string | undefined): ReactNode[] {
  const idOf = instanceIds(key);
  return art.children.map((child, index) => element(child, idOf, index));
}
