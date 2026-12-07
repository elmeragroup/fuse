/**
 * Hand-drawn SVG artwork as data, which each renderer draws: Fuse's bespoke icons, logos,
 * illustration and emoji faces. A tree keeps the markup's order, its DOM attribute names (`fill-rule`,
 * `class`, `xmlns:xlink`) and its style declarations as written. An id the artwork defines and the
 * `url(#…)` references to it are typed references, so a renderer can give every drawn instance ids
 * of its own: a second instance otherwise points at the first one's defs, which Chromium does not
 * paint while the first is inside `display: none`.
 */

/** An id the artwork defines, by its name. */
export type LocalId = { readonly _tag: "LocalId"; readonly name: string };

/** A `url(#…)` reference to an id the artwork defines. */
export type LocalUrl = { readonly _tag: "LocalUrl"; readonly id: LocalId };

/** An attribute's value: text, an id the artwork defines, or a reference to one. */
export type SvgValue = string | LocalId | LocalUrl;

/** An element's attributes, by DOM name, in markup order. */
export type SvgAttributes = Readonly<Record<string, SvgValue>>;

/** An element: its tag, its attributes, then its children in order. */
export type SvgElement = readonly [tag: string, attributes: SvgAttributes, ...children: SvgElement[]];

/** A drawing: the root `<svg>`'s own attributes and its children. */
export type SvgArt = {
  readonly root: SvgAttributes;
  readonly children: readonly SvgElement[];
  /**
   * The name of the first id the drawing defines, or `undefined` for a drawing that defines none.
   * A drawing that defines ids needs its own in each drawn instance, and a renderer scopes an
   * instance's key to the drawing by this name.
   */
  readonly firstId: string | undefined;
};

/**
 * An id the artwork defines.
 *
 * @param name - The id as the artwork writes it, such as `contract-mask`.
 * @returns The reference.
 */
export const local = (name: string): LocalId => ({ _tag: "LocalId", name });

/**
 * A `url(#…)` reference to an id the artwork defines.
 *
 * @param id - The id.
 * @returns The reference.
 */
export const url = (id: LocalId): LocalUrl => ({ _tag: "LocalUrl", id });

/**
 * Whether a value refers to an id the artwork defines. Text is a primitive and a reference an
 * object, so the class of the value decides.
 *
 * @param value - An attribute's value.
 * @returns Whether it is a reference.
 */
export const isReference = (value: SvgValue): value is LocalId | LocalUrl => value instanceof Object;

/** The first id an element list defines or refers to, in document order. */
const firstLocal = (elements: readonly SvgElement[]): string | undefined => {
  for (const [, attributes, ...children] of elements) {
    for (const value of Object.values(attributes)) {
      if (isReference(value)) return value._tag === "LocalId" ? value.name : value.id.name;
    }
    const nested = firstLocal(children);
    if (nested !== undefined) return nested;
  }
  return undefined;
};

/**
 * A drawing from its root attributes and children.
 *
 * @param root - The root `<svg>`'s own attributes, such as its size and view box.
 * @param children - The elements inside it.
 * @returns The drawing.
 */
export const svgArt = (root: SvgAttributes, ...children: SvgElement[]): SvgArt => ({
  root,
  children,
  firstId: firstLocal([["svg", root, ...children]]),
});

/**
 * An attribute's text, with each id the artwork defines named by `idOf`.
 *
 * @param value - The attribute's value.
 * @param idOf - The text of an id in the drawn instance.
 * @returns The text to write.
 */
export function svgValueText(value: SvgValue, idOf: (id: LocalId) => string): string {
  if (!isReference(value)) return value;
  return value._tag === "LocalId" ? idOf(value) : `url(#${idOf(value.id)})`;
}

/**
 * An instance key as text an id and a `url(#…)` fragment can both carry: letters, digits and `-`
 * stay, `_` doubles, and any other character becomes `_` and its code point in hex and `_`, so a
 * caller's id such as `invoice (2026)` cannot end the unquoted `url()` early, and two keys never
 * share an encoding: `invoice.2026` gives `invoice_2e_2026`, and `invoice_2e_2026` gives
 * `invoice__2e__2026`.
 *
 * @param key - The instance's key.
 * @returns The encoded key.
 */
export const encodeIdKey = (key: string): string =>
  key.replaceAll(/[^A-Za-z0-9-]/gu, (character) =>
    character === "_" ? "__" : `_${(character.codePointAt(0) ?? 0).toString(16)}_`
  );

/**
 * The id text of a drawn instance: the artwork's name for the id, followed by the instance's
 * encoded key, or the name alone for a drawing drawn once. A renderer resolves the root's and the
 * descendants' values through the same function.
 *
 * @param key - The instance's key, or `undefined`.
 * @returns How the instance names an id.
 */
export const instanceIds =
  (key: string | undefined) =>
  (id: LocalId): string =>
    key === undefined ? id.name : `${id.name}-${encodeIdKey(key)}`;
