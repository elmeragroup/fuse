/**
 * These readers parse two kinds of CSS value. Exporters translate the values a theme token holds
 * into design-tool units, and components read lengths from computed style. Each reader returns
 * `undefined` when the value is not in its form, so a caller can try the forms a token kind allows
 * and report the value when none fits. `@elmeragroup/color` reads colors, and it handles every
 * color notation.
 */

const VAR_REFERENCE = /^var\(--([a-z0-9-]+)\)$/;
const LENGTH = /^(-?[0-9]*\.?[0-9]+)(rem|px)$/;
// Unsigned decimal digits with an optional fraction, as token modules write a number.
const PLAIN_NUMBER = /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/;

// CSS Fonts 4 bounds a numeric `font-weight` to the range 1 to 1000, both inclusive.
const MIN_FONT_WEIGHT = 1;
const MAX_FONT_WEIGHT = 1000;

/** The root font size in px the library assumes when it converts between px and rem. */
export const ROOT_FONT_PX = 16;

/**
 * The custom property a `var(--name)` value refers to.
 *
 * @param value - A token's CSS value.
 * @returns The property name without its leading dashes, or `undefined` when the value is not a single `var()` reference.
 */
export function cssVarReference(value: string): string | undefined {
  return VAR_REFERENCE.exec(value)?.[1];
}

/**
 * Reads a `rem` or `px` length as pixels, with `rem` at the 16px root unless the caller passes the
 * document's root font size.
 *
 * @param value - A single `rem` or `px` length with no surrounding whitespace.
 * @param rootFontSize - The root font size in px, which one `rem` equals.
 * @returns The length in pixels, or `undefined` when the value is not a `rem` or `px` length.
 */
export function cssLengthToPx(value: string, rootFontSize = ROOT_FONT_PX): number | undefined {
  const length = LENGTH.exec(value);
  if (length === null) {
    return undefined;
  }
  const amount = Number(length[1]);
  return length[2] === "rem" ? amount * rootFontSize : amount;
}

/** A CSS length in `rem`, such as `2.25rem`, for lengths the library writes in TypeScript. */
export type RemLength = `${number}rem`;

/**
 * Reads a `rem` length as pixels, with `rem` at the 16px root. The type admits only a number before
 * the unit, so the conversion always has a result.
 *
 * @param length - A `rem` length.
 * @returns The length in pixels.
 */
export function remToPx(length: RemLength): number {
  return Number(length.slice(0, -"rem".length)) * ROOT_FONT_PX;
}

/**
 * Writes a length in px at the 16px root as rem, so it grows with the root font size: `96` is
 * `6rem`.
 *
 * @param px - The length in px at the 16px root.
 * @returns The `rem` length.
 */
export function pxToRem(px: number): RemLength {
  return `${px / ROOT_FONT_PX}rem`;
}

/**
 * Reads a numeric font weight. CSS Fonts 4 takes any `<number>` from 1 to 1000 inclusive, fractions
 * included, so `450.5` is a weight. The reader accepts only the plain decimal that token modules
 * write: digits with an optional fraction. It refuses the keywords. `bolder` and `lighter` depend
 * on the parent's weight, and `normal` and `bold` would give a weight a second spelling. It also
 * refuses the rarer `<number>` spellings CSS allows, which are a sign, an exponent such as `4e2`,
 * and `calc()`. It refuses a unit or trailing text, such as `400px`, which `Number.parseFloat`
 * would read past.
 *
 * @param value - A token's CSS value.
 * @returns The weight, or `undefined` when the value is not a plain number from 1 to 1000.
 */
export function cssFontWeight(value: string): number | undefined {
  if (!PLAIN_NUMBER.test(value)) {
    return undefined;
  }
  const weight = Number(value);
  return weight >= MIN_FONT_WEIGHT && weight <= MAX_FONT_WEIGHT ? weight : undefined;
}
