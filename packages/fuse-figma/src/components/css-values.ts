/**
 * Read compiled CSS values as Figma fields. A value that is exactly a synced variable's web
 * code syntax binds that variable. Any other value must reduce to a number or a color once
 * Tailwind's own variables are substituted, or it stays unmapped.
 */
import * as CssColor from "@elmeragroup/color/css-color";
import * as Hex from "@elmeragroup/color/hex";
import * as Srgb from "@elmeragroup/color/srgb";

import type { CoverageRow } from "./coverage";
import type { ColorSpec, NumberSpec, ShadowSpec, VariableRef } from "./kit-spec";

/** The root font size the catalog assumes when it turns `rem` into pixels. */
const ROOT_FONT_SIZE_PX = 16;

/**
 * Finds the synced variable whose web code syntax a CSS value spells. The sync writes
 * `var(--primary)` for a token and the rung's `calc()` for a radius rung.
 */
export type VariableIndex = {
  readonly lookup: (value: string) => VariableRef | undefined;
  /**
   * The synced variable whose code syntax is the same affine length as a value the builder made
   * itself, such as a padding less a margin, which no class spells the way the formula does.
   * Undefined where none is, or the value is no affine length.
   */
  readonly lookupAffine: (value: string) => VariableRef | undefined;
  /** The code syntax the sync writes for a synced variable, or undefined for one it does not know. */
  readonly syntaxOf: (ref: VariableRef) => string | undefined;
  /** The smallest value a FLOAT variable holds in any mode, or undefined when unknown. */
  readonly minimum: (ref: VariableRef) => number | undefined;
  /** The largest value a FLOAT variable holds in any mode, or undefined when unknown. */
  readonly maximum: (ref: VariableRef) => number | undefined;
  /** Whether a custom property is a synced variable, which substitution must keep. */
  readonly owns: (customProperty: string) => boolean;
  /** Whether a COLOR variable is fully opaque in every mode, false where any mode lets light through or it is unknown. */
  readonly opaque: (ref: VariableRef) => boolean;
};

/**
 * Index synced variables by their web code syntax.
 *
 * @param variables - Each synced variable with the code syntax the sync writes for it, the smallest
 *   and largest values it holds in any mode when it is a FLOAT variable, and, for a COLOR variable,
 *   whether it is fully opaque in every mode.
 * @returns The index.
 */
export function makeVariableIndex(
  variables: readonly {
    readonly ref: VariableRef;
    readonly webSyntax: string;
    readonly minimum?: number | undefined;
    readonly maximum?: number | undefined;
    readonly opaque?: boolean;
  }[]
): VariableIndex {
  const owned = new Set<string>();
  for (const { webSyntax } of variables) {
    const single = singleVar(webSyntax);
    if (single !== undefined) {
      owned.add(single.name);
    }
  }
  // The builder reads values with Tailwind's variables substituted, which drops the fallback of
  // every synced variable, so the index compares code syntax the same way. It spells each number one
  // way, so the shipped CSS's `.25rem` meets a formula's `0.25rem`.
  const canonical = (value: string): string =>
    canonicalCss(
      substituteVars(
        value,
        () => undefined,
        (name) => owned.has(name),
        new Set()
      ) ?? value
    );
  const bySyntax = new Map<string, VariableRef>();
  const minimums = new Map<string, number>();
  const maximums = new Map<string, number>();
  const opaques = new Set<string>();
  const syntaxes = new Map<string, string>();
  for (const { ref, webSyntax, minimum, maximum, opaque } of variables) {
    bySyntax.set(canonical(webSyntax), ref);
    syntaxes.set(refKey(ref), webSyntax);
    if (opaque === true) {
      opaques.add(refKey(ref));
    }
    if (minimum !== undefined) {
      minimums.set(refKey(ref), minimum);
    }
    if (maximum !== undefined) {
      maximums.set(refKey(ref), maximum);
    }
  }
  const byAffine = [...bySyntax].flatMap(([syntax, ref]) => {
    const length = affineLength(syntax);
    return length === undefined || length.coefficients.size === 0 ? [] : [{ length, ref }];
  });
  return {
    lookup: (value) => bySyntax.get(canonical(value)),
    lookupAffine: (value) => {
      const length = affineLength(canonical(value));
      return length === undefined
        ? undefined
        : byAffine.find((entry) => sameAffine(entry.length, length))?.ref;
    },
    syntaxOf: (ref) => syntaxes.get(refKey(ref)),
    minimum: (ref) => minimums.get(refKey(ref)),
    maximum: (ref) => maximums.get(refKey(ref)),
    owns: (customProperty) => owned.has(customProperty),
    opaque: (ref) => opaques.has(refKey(ref)),
  };
}

/**
 * The synced variables as one mode of a collection resolves them: each variable `pin` answers for
 * holds that mode's least and greatest value, and every other keeps its bounds across all modes.
 * Lookups by code syntax stay the same.
 *
 * @param index - The synced variables.
 * @param pin - The bounds a variable holds in the mode, or undefined for one the mode leaves alone.
 * @returns The variables in the mode.
 */
export function pinnedIndex(
  index: VariableIndex,
  pin: (ref: VariableRef) => { readonly minimum: number; readonly maximum: number } | undefined
): VariableIndex {
  return {
    ...index,
    minimum: (ref) => pin(ref)?.minimum ?? index.minimum(ref),
    maximum: (ref) => pin(ref)?.maximum ?? index.maximum(ref),
  };
}

/**
 * One mode of a collection, named as `Collection / Mode`, with the variables as it resolves them.
 * `collection` names the collection whose mode the view pins.
 */
export type ModeView = {
  readonly name: string;
  readonly collection: string;
  readonly variables: VariableIndex;
};

function refKey(ref: VariableRef): string {
  return `${ref.collection}/${ref.name}`;
}

/**
 * Collapse the whitespace CSS ignores, so two spellings of one value compare equal.
 *
 * @param value - A CSS value.
 * @returns The value with single spaces and none inside parentheses or around commas.
 */
export function normalizeCss(value: string): string {
  return value
    .trim()
    .replaceAll(/\s+/g, " ")
    .replaceAll(/\(\s+/g, "(")
    .replaceAll(/\s+\)/g, ")")
    .replaceAll(/\s*,\s*/g, ",");
}

/** The length units a zero needs none of (CSS Values 4 §5.1). */
const LENGTH_UNITS: ReadonlySet<string> = new Set([
  "px",
  "rem",
  "em",
  "ex",
  "ch",
  "lh",
  "rlh",
  "vw",
  "vh",
  "vmin",
  "vmax",
  "dvw",
  "dvh",
  "svw",
  "svh",
  "lvw",
  "lvh",
  "cm",
  "mm",
  "in",
  "pt",
  "pc",
  "q",
]);

/** A CSS number, without its unit. */
const NUMBER = String.raw`-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;

/** A number with its unit, not inside an identifier or a hex color. */
const DIMENSION = new RegExp(String.raw`(?<![\w#-])(${NUMBER})([a-z%]*)(?![\w-])`, "gi");

/** A whole number, dimension or percentage. */
const NUMERIC = new RegExp(`^${NUMBER}(?:[a-z]+|%)?$`, "i");

/** A whole dimension, its unit captured. */
const DIMENSION_TERM = new RegExp(`^${NUMBER}([a-z]+)$`, "i");

/**
 * A value spelled one way for each meaning its notation can take: whitespace as
 * {@link normalizeCss} collapses it, each number in its shortest decimal form, each time in seconds,
 * each zero length as `0`, or as `0px` inside a math function, a zero length added or taken last in
 * a length sum dropped, and a `calc()` that fills a math function's argument whole unwrapped. So
 * `0.25rem` and `.25rem`, `200ms` and `.2s`, and `0px` and `0` spell alike, as a minifier rewrites
 * them. Units stay apart otherwise, so `1px` and `1rem` do not. A math function type-checks its
 * arguments (CSS Values 4 §10.9), so there a unitless `0` is a number and keeps apart from `0px`:
 * `max(0, <length>)` is invalid, and so is `calc(4px + 0)`.
 *
 * @param value - A CSS value.
 * @returns The value in its canonical spelling.
 */
export function canonicalCss(value: string): string {
  const dropped = dropZeroLengthTerms(normalizeCss(value));
  const math = insideMath(dropped);
  const spelled = dropped.replaceAll(DIMENSION, (_whole, number: string, unit: string, offset: number) => {
    const amount = Number(number);
    const lower = unit.toLowerCase();
    if (lower === "ms") {
      return `${String(amount / 1000)}s`;
    }
    if (amount === 0 && LENGTH_UNITS.has(lower)) {
      return math[offset] === true ? "0px" : "0";
    }
    return `${String(amount)}${lower}`;
  });
  return unwrapArgumentCalc(spelled);
}

/** For each UTF-16 index of a value, whether a math function's parentheses hold it. */
function insideMath(value: string): readonly boolean[] {
  const functions: string[] = [];
  return Array.from({ length: value.length }, (_, index) => {
    if (value[index] === "(") {
      functions.push(/[\w-]*$/.exec(value.slice(0, index))?.[0] ?? "");
    } else if (value[index] === ")") {
      functions.pop();
    }
    return functions.some((name) => TYPE_CHECKED_FUNCTIONS.has(name.toLowerCase()));
  });
}

/**
 * A zero length added or taken last in a parenthesized sum, as the gutter Frame's
 * `calc(<inset> - 0px)` takes its `--frame-overhang` of 0px from its text inset. The space on each
 * side marks a `calc()` operator (CSS Values 4 §10.1). A unitless `0` is a number, not a length.
 */
const ZERO_LENGTH_TERM = new RegExp(
  String.raw` [+-] (?:0+(?:\.0*)?|\.0+)(?:${[...LENGTH_UNITS].join("|")})(?=[),])`,
  "gi"
);

/**
 * Drop each zero length added or taken last in a math expression's sum that another term proves a
 * length, which leaves the sum as it is. A sum of a length with a number or another dimension is
 * invalid CSS (CSS Values 4 §10.9), so Chromium computes no value from it. Where no other term
 * proves the type, the zero may be the term that makes the sum invalid, so the sum keeps it.
 *
 * @param value - A value {@link normalizeCss} spelled, with no space beside a parenthesis or comma.
 * @returns The value with each such zero dropped.
 */
function dropZeroLengthTerms(value: string): string {
  for (const match of value.matchAll(ZERO_LENGTH_TERM)) {
    const terms = sumBefore(value, match.index);
    if (terms?.some(provesLength) === true) {
      return dropZeroLengthTerms(
        `${value.slice(0, match.index)}${value.slice(match.index + match[0].length)}`
      );
    }
  }
  return value;
}

/**
 * The top-level terms of the sum that ends at `end`, when that sum fills a math function's
 * argument or a parenthesis inside one, or undefined where it does not.
 */
function sumBefore(value: string, end: number): readonly string[] | undefined {
  let depth = 0;
  let start = end;
  for (let index = end - 1; index >= 0; index -= 1) {
    const char = value[index];
    if (char === ")") {
      depth += 1;
    } else if (char === "(" && depth > 0) {
      depth -= 1;
    } else if (depth === 0 && (char === "(" || char === ",")) {
      start = index + 1;
      const open = char === "(" ? index : openingParenthesis(value, index);
      const name = open === undefined ? undefined : (/[\w-]*$/.exec(value.slice(0, open))?.[0] ?? "");
      if (name === undefined || !(MATH_FUNCTIONS.has(name) || name === "")) {
        return undefined;
      }
      return splitSum(value.slice(start, end));
    }
  }
  return undefined;
}

/** The index of the parenthesis that opens the group holding `at`, or undefined at the top level. */
function openingParenthesis(value: string, at: number): number | undefined {
  let depth = 0;
  for (let index = at - 1; index >= 0; index -= 1) {
    depth += value[index] === ")" ? 1 : value[index] === "(" ? -1 : 0;
    if (depth < 0) {
      return index;
    }
  }
  return undefined;
}

/** The terms a sum adds or takes, split at its top-level `+` and `-` operators. */
function splitSum(sum: string): readonly string[] {
  const terms: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < sum.length; index += 1) {
    const char = sum[index];
    depth += char === "(" ? 1 : char === ")" ? -1 : 0;
    if (depth === 0 && /^ [+-] $/.test(sum.slice(index, index + 3))) {
      terms.push(sum.slice(start, index));
      start = index + 3;
      index += 2;
    }
  }
  terms.push(sum.slice(start));
  return terms;
}

/**
 * Whether a sum's term is a length: a length dimension, or a `calc()`, `min()`, `max()`, `clamp()` or
 * parenthesis that holds one in a sum. A valid sum's terms share one type, so one length among them
 * types the whole. A `var()` or a product proves nothing.
 */
function provesLength(term: string): boolean {
  const unit = DIMENSION_TERM.exec(term)?.[1];
  if (unit !== undefined) {
    return LENGTH_UNITS.has(unit.toLowerCase());
  }
  const group = /^([\w-]*)\(/.exec(term);
  if (group === null || !(MATH_FUNCTIONS.has(group[1] ?? "") || group[1] === "")) {
    return false;
  }
  const open = (group[1] ?? "").length;
  if (closingParenthesis(term, open) !== term.length - 1) {
    return false;
  }
  return splitTopLevel(term.slice(open + 1, -1), ",").some((argument) =>
    splitSum(argument).some(provesLength)
  );
}

/**
 * The math functions whose arguments a nested `calc()` may fill whole, and whose sums a zero length
 * may leave. `round()` is none: its first argument may be a strategy, so a `var()` in a bare
 * argument may supply the strategy and its comma, which a `calc()` around it holds in one argument.
 */
const MATH_FUNCTIONS: ReadonlySet<string> = new Set(["calc", "min", "max", "clamp"]);

/**
 * The math functions that type-check their arguments (CSS Values 4 §10.9), so a zero length there
 * keeps its unit, named in lower case: CSS reads a function's name case-insensitively.
 */
const TYPE_CHECKED_FUNCTIONS: ReadonlySet<string> = new Set([...MATH_FUNCTIONS, "round"]);

/**
 * Drop the `calc()` around a whole argument of a math function, which CSS reads as parentheses
 * there (CSS Values 4 §10.1), and parentheses around a whole argument change nothing. So a Table
 * body highlight's `max(0px, calc(<corner> - 1px))` spells as the synced `max(0px, <corner> - 1px)`.
 * A `calc()` beside other terms in its argument keeps its wrapper, since it groups them, and so does
 * one that holds no calculation, such as two arguments or a keyword. So `clamp(none,10px,20px)`
 * and `clamp(calc(none),10px,20px)` keep apart: Chromium accepts the first and rejects the second.
 * A `calc()` that holds one `var()` alone keeps its wrapper too, since the variable may hold a
 * keyword such as `none`, which the bare argument accepts and the `calc()` turns invalid.
 *
 * @param value - A value {@link normalizeCss} spelled, with no space beside a parenthesis or comma.
 * @returns The value with each such wrapper dropped.
 */
function unwrapArgumentCalc(value: string): string {
  const functions: string[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "(") {
      functions.push(/[\w-]*$/.exec(value.slice(0, index))?.[0] ?? "");
    } else if (char === ")") {
      functions.pop();
    } else if (
      value.startsWith("calc(", index) &&
      MATH_FUNCTIONS.has(functions.at(-1) ?? "") &&
      ["(", ","].includes(value[index - 1] ?? "")
    ) {
      const close = closingParenthesis(value, index + "calc".length);
      if (close !== undefined && [",", ")"].includes(value[close + 1] ?? "")) {
        const inner = value.slice(index + "calc(".length, close);
        if (!isNumericExpression(inner) || isLoneVar(inner)) {
          continue;
        }
        return unwrapArgumentCalc(`${value.slice(0, index)}${inner}${value.slice(close + 1)}`);
      }
    }
  }
  return value;
}

/** Whether a value is one `var()` and nothing else. */
function isLoneVar(expression: string): boolean {
  return (
    expression.startsWith("var(") && closingParenthesis(expression, "var".length) === expression.length - 1
  );
}

/**
 * Whether a value is one calculation a `calc()` may hold: sums and products whose factors are each a
 * number, dimension or percentage, a `var()`, a parenthesis that holds a calculation, or a math
 * function each of whose arguments does. A keyword or a list of arguments is none.
 */
function isNumericExpression(expression: string): boolean {
  return splitSum(expression).every((term) =>
    splitTopLevel(term, "*")
      .flatMap((factor) => splitTopLevel(factor, "/"))
      .every((factor) => {
        if (NUMERIC.test(factor)) {
          return true;
        }
        const name = /^([\w-]*)\(/.exec(factor)?.[1];
        if (name === undefined || closingParenthesis(factor, name.length) !== factor.length - 1) {
          return false;
        }
        if (name === "var") {
          return true;
        }
        const args = mathArguments(factor.slice(name.length + 1, -1));
        return (
          args !== undefined &&
          (name === "" ? args.length === 1 : MATH_FUNCTIONS.has(name)) &&
          args.every(isNumericExpression)
        );
      })
  );
}

/** The index of the parenthesis that closes the one at `open`, or undefined where none does. */
function closingParenthesis(value: string, open: number): number | undefined {
  let depth = 0;
  for (let index = open; index < value.length; index += 1) {
    depth += value[index] === "(" ? 1 : value[index] === ")" ? -1 : 0;
    if (depth === 0) {
      return index;
    }
  }
  return undefined;
}

/** No synced variables, which a comparison of two literal values reads. */
const NO_VARIABLES = makeVariableIndex([]);

/**
 * Whether two values of a property mean the same: they spell alike in {@link canonicalCss}, or both
 * evaluate to the same length, as `calc(0.25rem * 4)` and `1rem` do, or percentage, as
 * `calc(1 / 2 * 100%)` and `50%` do, or to the same color, as
 * `transparent` and `#0000` do, or, for `opacity`, to the same share, as `50%` and `.5` do (CSS
 * Color 4 §4.2).
 *
 * @param property - The property both values set.
 * @param left - One value.
 * @param right - The other.
 * @returns True where the values mean the same.
 */
export function sameCssValue(property: string, left: string, right: string): boolean {
  if (canonicalCss(left) === canonicalCss(right)) {
    return true;
  }
  const same = <Value>(read: (value: string) => Value | undefined): boolean => {
    const [one, other] = [read(left), read(right)];
    return one !== undefined && other !== undefined && JSON.stringify(one) === JSON.stringify(other);
  };
  const share = (value: string): number | undefined => evaluatePercentage(value) ?? evaluateNumber(value);
  return (
    same(evaluateLength) ||
    same(evaluatePercentage) ||
    same((value) => readColor(value, NO_VARIABLES)) ||
    (property === "opacity" && same(share))
  );
}

type VarCall = { readonly name: string; readonly fallback: string | undefined };

/** The `var()` a whole value consists of, such as `var(--x,1px)`, or undefined. */
function singleVar(value: string): VarCall | undefined {
  const trimmed = value.trim();
  if (!trimmed.startsWith("var(") || matchingParen(trimmed, 3) !== trimmed.length - 1) {
    return undefined;
  }
  const inner = trimmed.slice(4, -1);
  const comma = topLevelIndex(inner, ",");
  return comma === -1
    ? { name: inner.trim(), fallback: undefined }
    : { name: inner.slice(0, comma).trim(), fallback: inner.slice(comma + 1) };
}

/**
 * What a custom property holds where a `var()` reads it. A declared value holds `var()`s of its own,
 * which substitution resolves in turn where the reading element is. A computed value was resolved
 * on the element that declared the property, as a child inherits it (CSS Custom Properties 1 §2),
 * so substitution takes it as it is. A computed value is undefined where a `var()` with no value and
 * no fallback left the property guaranteed-invalid (§3), and the reading `var()` takes its fallback.
 *
 * A declared value whose own `var()`s fail to resolve is invalid at computed-value time (§3): an
 * unregistered property then holds the guaranteed-invalid value, and the reading `var()` takes its
 * fallback, while a property registered with `@property` computes as `unset` would (CSS Properties
 * and Values API 1), to its parent's computed value where it inherits and to its initial value
 * where it does not, which `unset` computes only where the declared value fails.
 */
export type CustomValue =
  | { readonly value: string; readonly computed: false; readonly unset?: () => string | undefined }
  | { readonly value: string | undefined; readonly computed: true };

/**
 * Replace every `var()` the resolver knows, and keep the synced variables. A `var()` the
 * resolver does not know falls back to its fallback, as CSS does for an unset property.
 *
 * @param value - A CSS value.
 * @param resolve - What a custom property holds, or undefined when nothing sets it.
 * @param keep - Whether a custom property stays a `var()` reference.
 * @param read - Collects each custom property the substitution read.
 * @returns The value with known variables substituted, or undefined when a `var()` has no
 *   value and no fallback.
 */
export function substituteVars(
  value: string,
  resolve: (customProperty: string) => CustomValue | undefined,
  keep: (customProperty: string) => boolean,
  read: Set<string>,
  depth = 0
): string | undefined {
  if (depth > 32) {
    throw new Error(`custom properties nest more than 32 deep in ${value}`);
  }
  let result = "";
  let index = 0;
  while (index < value.length) {
    const start = value.indexOf("var(", index);
    if (start === -1) {
      result += value.slice(index);
      break;
    }
    result += value.slice(index, start);
    const end = matchingParen(value, start + 3);
    const call = singleVar(value.slice(start, end + 1));
    if (call === undefined) {
      throw new Error(`a malformed var() in ${value}`);
    }
    index = end + 1;
    if (keep(call.name)) {
      result += `var(${call.name})`;
      continue;
    }
    const own = resolve(call.name);
    if (own !== undefined) {
      read.add(call.name);
    }
    // A custom property set to the CSS-wide `initial` holds the guaranteed-invalid value (§2.2),
    // as a Fuse field box resets the field size, so the reading `var()` takes its fallback.
    const ownValue = own?.value?.trim() === "initial" ? undefined : own?.value;
    if (own?.computed === true && ownValue !== undefined) {
      result += ownValue;
      continue;
    }
    const declared =
      own?.computed === false && ownValue !== undefined
        ? (substituteVars(ownValue, resolve, keep, read, depth + 1) ?? own.unset?.())
        : undefined;
    if (declared !== undefined) {
      result += declared;
      continue;
    }
    // The property holds the guaranteed-invalid value: nothing sets it, it is `initial`, or its own
    // value read one with no fallback, so the reading `var()` takes its fallback.
    const substituted =
      call.fallback === undefined ? undefined : substituteVars(call.fallback, resolve, keep, read, depth + 1);
    if (substituted === undefined) {
      return undefined;
    }
    result += substituted;
  }
  return result;
}

/**
 * Evaluate a length or number: `px`, `rem` at a 16px root, a unitless number, a percentage,
 * and `calc()`, `min()` and `max()` over them.
 *
 * @param value - A CSS value with no `var()` left in it.
 * @returns Pixels for a length, the number for a unitless value, a fraction for a
 *   percentage, or undefined for anything else.
 */
export function evaluateNumber(value: string): number | undefined {
  return finiteQuantity(value)?.value;
}

/**
 * A `line-height` as {@link evaluateLineHeight} reads it: a length in pixels, or a number that
 * multiplies the font size of the element it applies to (CSS Inline 3, `line-height`).
 */
export type LineHeightValue =
  | { readonly kind: "length"; readonly px: number }
  | { readonly kind: "factor"; readonly factor: number };

/**
 * Evaluate a `line-height` by the type of its result, so `calc(1.25 / 0.875)`, which Tailwind's
 * `text-sm` writes, and `calc(24px / 16px)` are factors, and `calc(20px + 4px)` and
 * `calc(24px * 16px / 8px)` lengths. A percentage computes to a length where it is declared, at that
 * element's font size, and a child inherits the length, so like `em` it gives neither.
 *
 * @param value - A CSS value with no `var()` left in it.
 * @returns The line height, or undefined for a value that is neither, such as `normal`, `em`, a
 *   percentage, a length plus a percentage, or a length times a length.
 */
export function evaluateLineHeight(value: string): LineHeightValue | undefined {
  const evaluated = finiteQuantity(value);
  switch (evaluated?.unit) {
    case "px":
      return { kind: "length", px: evaluated.value };
    case "":
      return { kind: "factor", factor: evaluated.value };
    case "%":
    case "mixed":
    case undefined:
      return undefined;
  }
}

/**
 * Evaluate a percentage, such as the `calc(1 / 2 * 100%)` that `top-1/2` compiles to.
 *
 * @param value - A CSS value with no `var()` left in it.
 * @returns The fraction, 0.5 for 50%, or undefined for a value that is not a percentage.
 */
export function evaluatePercentage(value: string): number | undefined {
  const evaluated = finiteQuantity(value);
  return evaluated?.unit === "%" ? evaluated.value : undefined;
}

/**
 * Evaluate a length whose percentages take a known length, as a translate's percentage takes the
 * width of the box it moves (CSS Transforms 1).
 *
 * @param value - A CSS value with no `var()` left in it.
 * @param basis - The length in pixels that 100% stands for.
 * @returns The length in pixels, or undefined for anything that is not a finite length. A
 *   unitless number is a length only when it is 0.
 */
export function evaluateLengthOf(value: string, basis: number): number | undefined {
  const evaluated = finiteQuantity(value, basis);
  return evaluated?.unit === "px" || (evaluated?.unit === "" && evaluated.value === 0)
    ? evaluated.value
    : undefined;
}

/**
 * The two lengths Lightning CSS writes for `calc(infinity * 1px)`. One pass writes `3.40282e38px`,
 * the largest single-precision float. Lightning CSS 1.33 reads that back as `2147483647px`, the
 * largest 32-bit integer, and Tailwind's `--optimize` runs it twice, so Fuse's built CSS writes
 * `rounded-full` as the integer. A capture made before Lightning CSS 1.33 holds the float, and so
 * does CSS that went through one 1.33 pass.
 */
const MINIFIED_INFINITE_PX = /^(?:3\.40282e\+?38|2147483647)px$/i;

/**
 * Whether a value is an infinite length, such as the `calc(infinity * 1px)` that `rounded-full`
 * compiles to, or the largest float or integer length a minifier writes for it. CSS clamps it to
 * the largest length the property allows.
 *
 * @param value - A CSS value with no `var()` left in it.
 * @returns True for a length of positive infinity.
 */
export function isInfiniteLength(value: string): boolean {
  const normalized = normalizeCss(value);
  if (MINIFIED_INFINITE_PX.test(normalized)) {
    return true;
  }
  const evaluated = evaluate(normalized);
  return evaluated?.value === Number.POSITIVE_INFINITY && evaluated.unit === "px";
}

/**
 * A number and its unit. The unit is `%` when an operand of the expression was a percentage,
 * since the result then depends on the containing block whatever the operand order, and `mixed`
 * when the expression also has a length, such as `calc(100% - 2px)`, whose value is then no
 * share of anything. Where the evaluation knows the length a percentage takes, the percentage is
 * that many pixels and the unit `px`.
 */
type Quantity = { readonly value: number; readonly unit: "px" | "" | "%" | "mixed" };

/**
 * Evaluate a value to a finite quantity.
 *
 * @param value - A CSS value with no `var()` left in it.
 * @param basis - The length in pixels a percentage stands for. Without it, a percentage stays a
 *   share of an unknown length.
 * @returns The quantity, or undefined for a value that does not evaluate or is infinite.
 */
function finiteQuantity(value: string, basis?: number): Quantity | undefined {
  const evaluated = evaluate(normalizeCss(value), basis);
  return evaluated !== undefined && Number.isFinite(evaluated.value) ? evaluated : undefined;
}

function evaluate(expression: string, basis?: number): Quantity | undefined {
  const trimmed = expression.trim();
  // `infinity` is a CSS math constant, a unitless number that only a `calc()` can hold.
  if (trimmed === "infinity" || trimmed === "-infinity") {
    return { value: trimmed === "infinity" ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY, unit: "" };
  }
  const literal = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|%)?$/.exec(trimmed);
  if (literal !== null) {
    const number = Number(literal[1]);
    switch (literal[2]) {
      case "px":
        return { value: number, unit: "px" };
      case "rem":
        return { value: number * ROOT_FONT_SIZE_PX, unit: "px" };
      case "%":
        return basis === undefined
          ? { value: number / 100, unit: "%" }
          : { value: (number / 100) * basis, unit: "px" };
      default:
        return { value: number, unit: "" };
    }
  }
  const call = /^(calc|min|max|round)\(/.exec(trimmed);
  if (call !== null && matchingParen(trimmed, call[0].length - 1) === trimmed.length - 1) {
    const inner = trimmed.slice(call[0].length, -1);
    if (call[1] === "calc") {
      return evaluateSum(inner, basis);
    }
    if (call[1] === "round") {
      return evaluateRound(inner, basis);
    }
    const args = mathArguments(inner)?.map((arg) => evaluateSum(arg, basis));
    if (args === undefined || args.some((arg) => arg === undefined)) {
      return undefined;
    }
    const defined = args.filter((arg): arg is Quantity => arg !== undefined);
    // `min()` and `max()` compare arguments of one type (CSS Values 4, type checking).
    if (new Set(defined.map(lengthPower)).size > 1) {
      return undefined;
    }
    const pick = call[1] === "min" ? Math.min : Math.max;
    return { value: pick(...defined.map((arg) => arg.value)), unit: commonUnit(defined) };
  }
  if (trimmed.startsWith("(") && matchingParen(trimmed, 0) === trimmed.length - 1) {
    return evaluateSum(trimmed.slice(1, -1), basis);
  }
  return undefined;
}

/**
 * The comma-separated arguments of a math function, such as `round()`, `min()`, `max()` or
 * `clamp()`, or undefined where one is empty, as in `max(5px,)`, which makes the function invalid.
 */
function mathArguments(inner: string): readonly string[] | undefined {
  const args = splitFields(inner, ",");
  return args.includes("") ? undefined : args;
}

/** The rounding strategies `round()` takes before its value (CSS Values 4 §10.7.1). */
const ROUNDING_STRATEGIES: ReadonlySet<string> = new Set(["nearest", "up", "down", "to-zero"]);

/**
 * Round `value` to a multiple of `step` by a `round()` strategy. A negative step rounds by its
 * absolute value (CSS Values 4 §10.3), and `nearest` breaks a tie toward positive infinity, as
 * `Math.round` does (§10.7.1).
 */
function roundTo(strategy: string, value: number, step: number): number {
  const size = Math.abs(step);
  const multiple = value / size;
  switch (strategy) {
    case "up":
      return Math.ceil(multiple) * size;
    case "down":
      return Math.floor(multiple) * size;
    case "to-zero":
      return Math.trunc(multiple) * size;
    default:
      return Math.round(multiple) * size;
  }
}

/**
 * Split a `round()`'s arguments into its strategy, `nearest` when it names none, its value and its
 * step, or undefined for any other form. The step is required here: CSS lets a number omit it, and
 * no length does. An empty argument, as in `round(5px, 2px,)`, makes the function invalid.
 */
function roundArguments(inner: string): { strategy: string; value: string; step: string } | undefined {
  const args = mathArguments(inner);
  if (args === undefined) {
    return undefined;
  }
  const [first, ...rest] = args;
  const named = first !== undefined && ROUNDING_STRATEGIES.has(first);
  const [value, step, ...extra] = named ? rest : args;
  if (value === undefined || step === undefined || extra.length > 0) {
    return undefined;
  }
  return { strategy: named ? first : "nearest", value, step };
}

/**
 * Evaluate a `round()` over two finite quantities of one unit, both pixels or both numbers, with a
 * step other than 0. A percentage without its basis, or a sum that mixes one in, rounds to nothing
 * this evaluation can state.
 */
function evaluateRound(inner: string, basis?: number): Quantity | undefined {
  const parts = roundArguments(inner);
  if (parts === undefined) {
    return undefined;
  }
  const value = evaluateSum(parts.value, basis);
  const step = evaluateSum(parts.step, basis);
  if (
    value === undefined ||
    step === undefined ||
    !Number.isFinite(value.value) ||
    !Number.isFinite(step.value) ||
    step.value === 0 ||
    value.unit !== step.unit ||
    !(value.unit === "px" || value.unit === "")
  ) {
    return undefined;
  }
  return { value: roundTo(parts.strategy, value.value, step.value), unit: value.unit };
}

/**
 * Evaluate `a + b - c` over products. CSS requires spaces around `+` and `-`, so a space-
 * separated token that is `+` or `-` is an operator, and every other token joins a product.
 */
function evaluateSum(expression: string, basis?: number): Quantity | undefined {
  const products: string[][] = [[]];
  const operators: string[] = [];
  for (const token of splitTopLevel(expression, " ")) {
    if (token === "+" || token === "-") {
      operators.push(token);
      products.push([]);
    } else {
      products.at(-1)?.push(token);
    }
  }
  const [first, ...rest] = products.map((tokens) => evaluateProduct(tokens.join(""), basis));
  let total = first;
  for (const [index, next] of rest.entries()) {
    // A sum adds terms of one type (CSS Values 4, type checking): a number and a length do not add.
    if (total === undefined || next === undefined || lengthPower(total) !== lengthPower(next)) {
      return undefined;
    }
    total = {
      value: operators[index] === "+" ? total.value + next.value : total.value - next.value,
      unit: commonUnit([total, next]),
    };
  }
  return total;
}

/** Evaluate `a*b/c`, splitting at the `*` and `/` that sit outside parentheses. */
function evaluateProduct(term: string, basis?: number): Quantity | undefined {
  const factors: string[] = [];
  const operators: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < term.length; index += 1) {
    const char = term.charAt(index);
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if ((char === "*" || char === "/") && depth === 0) {
      factors.push(term.slice(start, index));
      operators.push(char);
      start = index + 1;
    }
  }
  factors.push(term.slice(start));
  const quantities: Quantity[] = [];
  for (const factor of factors) {
    const quantity = evaluate(factor, basis);
    if (quantity === undefined) {
      return undefined;
    }
    quantities.push(quantity);
  }
  // A product's type multiplies its factors' types and a quotient divides them (CSS Values 4, type
  // checking), so `calc(24px * 16px / 8px)` is a length and `calc(24px / 16px)` a number. The build
  // holds only those two, so a product that comes to any other power of a length does not read.
  let value = 1;
  let power = 0;
  for (const [index, quantity] of quantities.entries()) {
    const divides = operators[index - 1] === "/";
    value = divides ? value / quantity.value : value * quantity.value;
    power += divides ? -lengthPower(quantity) : lengthPower(quantity);
  }
  const dimensions = quantities.filter((quantity) => quantity.unit !== "");
  if (power === 0) {
    // A percentage over a length is a share of a length the evaluation does not know.
    return dimensions.every((quantity) => quantity.unit === "px") ? { value, unit: "" } : undefined;
  }
  return power === 1 ? { value, unit: commonUnit(dimensions) } : undefined;
}

/** The power of a length a quantity is: 0 for a number, and 1 for a length or a percentage of one. */
function lengthPower(quantity: Quantity): 0 | 1 {
  return quantity.unit === "" ? 0 : 1;
}

/**
 * The unit of a result: `mixed` when the operands hold both a percentage and a length, `%` when
 * any operand depends on a percentage, else the first unit.
 */
function commonUnit(quantities: readonly Quantity[]): Quantity["unit"] {
  const units = new Set(quantities.map((quantity) => quantity.unit));
  if (units.has("mixed") || (units.has("%") && units.has("px"))) {
    return "mixed";
  }
  return units.has("%") ? "%" : (quantities.find((quantity) => quantity.unit !== "")?.unit ?? "");
}

/**
 * Read a length as a number field. A percentage is a share of the containing block, which a
 * Figma number field cannot hold, so it does not read, `calc()` over one included.
 *
 * @param value - A compiled value with Tailwind's variables already substituted.
 * @param index - The synced variables.
 * @returns The bound variable or the literal pixels, or undefined.
 */
export function readNumber(value: string, index: VariableIndex): NumberSpec | undefined {
  const variable = index.lookup(value);
  if (variable !== undefined) {
    return { kind: "variable", variable };
  }
  const settled = settledMaxima(normalizeCss(value), index);
  const settledVariable = index.lookup(settled);
  if (settledVariable !== undefined) {
    return { kind: "variable", variable: settledVariable };
  }
  const length = evaluateLength(settled);
  return length === undefined ? undefined : { kind: "literal", value: length };
}

/**
 * What a number field read from CSS became, for the coverage table.
 *
 * @param spec - The number field, as {@link readNumber} read it.
 * @returns Bound with the variable's collection and name, or literal with the pixels.
 */
export function describeNumber(spec: NumberSpec): Pick<CoverageRow, "outcome" | "detail"> {
  return spec.kind === "variable"
    ? { outcome: "bound", detail: `${spec.variable.collection} / ${spec.variable.name}` }
    : { outcome: "literal", detail: `${spec.value}px` };
}

/** The viewport a definition declares for a fixed root, in pixels. */
export type Viewport = { readonly width: number; readonly height: number };

/**
 * A value with its dynamic viewport units written as pixels: `1dvh` is a hundredth of the viewport's
 * height and `1dvw` of its width (CSS Values 4 §6.1.2), which a static frame holds still.
 *
 * @param value - A compiled value.
 * @param viewport - The viewport, or undefined for none, which leaves the value as it is.
 * @returns The value.
 */
export function inViewport(value: string, viewport: Viewport | undefined): string {
  if (viewport === undefined) {
    return value;
  }
  return value.replaceAll(
    /(\d*\.?\d+)(dvh|dvw)\b/g,
    (_whole, amount: string, unit: string) =>
      `${(Number(amount) * (unit === "dvh" ? viewport.height : viewport.width)) / 100}px`
  );
}

/**
 * A value with its `em` lengths written as pixels of a known font size, which `1em` stands for
 * (CSS Values 4 §6.1.1), as Link's underline offset and thickness scale with the text they sit
 * under.
 *
 * @param value - A compiled value.
 * @param fontSize - The element's font size in pixels.
 * @returns The value.
 */
export function inFont(value: string, fontSize: number): string {
  return value.replaceAll(
    /([+-]?(?:\d+\.?\d*|\.\d+))em\b/g,
    (_whole, amount: string) => `${Number(amount) * fontSize}px`
  );
}

/**
 * A length that is a constant plus each variable it reads times a coefficient, in pixels, as the
 * sums, differences and scalings `calc()` writes over synced variables give it. Two such lengths
 * are the same wherever the variables take a value exactly when their constants and coefficients
 * match, which {@link sameAffine} checks.
 */
export type AffineLength = {
  readonly constant: number;
  /** Each variable's coefficient, by its custom property, such as `--row-px`. */
  readonly coefficients: ReadonlyMap<string, number>;
};

/** An affine quantity: a length in pixels, or a plain number, which scales a length. */
type Affine = AffineLength & { readonly unit: "px" | "" };

/** How far apart two coefficients may be and still count as one. */
const SAME_COEFFICIENT = 1e-9;

/** The length zero, as an affine length. */
export const ZERO_AFFINE: AffineLength = { constant: 0, coefficients: new Map() };

/**
 * Read a length as an affine expression of the variables it reads. Every `var()` left in the value
 * is a synced variable, a length. A product or quotient that scales a variable by a number, and a
 * `min()` or `max()` over no variable, stay affine. Anything else, a product of two variables, a
 * `min()` or `max()` over one, a percentage or a division by a length, is no affine length.
 *
 * @param value - A CSS value whose `var()`s are synced variables or none.
 * @returns The length, or undefined where the value is no affine length.
 */
export function affineLength(value: string): AffineLength | undefined {
  const read = affine(value);
  return read !== undefined && (read.unit === "px" || isZero(read)) ? read : undefined;
}

/**
 * A length that is a share of the length its percentages take plus a constant, as `calc(50% - 5px)`
 * is half its basis less 5px.
 */
export type ShareLength = {
  /** The fraction of the basis, 0.5 for 50%. */
  readonly share: number;
  /** The pixels added to it. */
  readonly constant: number;
};

/** The variable a percentage reads as, a name no custom property can take. */
const PERCENT_BASIS = "%";

/**
 * Read a length as a share of its basis plus a constant, for every basis. A percentage reads as a
 * variable, so the length is one only where {@link affineLength} reads it: a sum and scalings of
 * percentages and lengths. A `min()` or `max()` over a percentage picks its argument by the basis,
 * as `min(50%, 60px)` is half the basis up to 120px and 60px past it, so it is none.
 *
 * @param value - A CSS value with no `var()` left in it.
 * @returns The share and the constant, or undefined where the value is no such length.
 */
export function shareLength(value: string): ShareLength | undefined {
  const read = affineLength(
    normalizeCss(value).replaceAll(
      /([+-]?(?:\d+\.?\d*|\.\d+))%/g,
      (_whole, amount: string) => `(${amount}*var(${PERCENT_BASIS})/100)`
    )
  );
  if (read === undefined || [...read.coefficients.keys()].some((name) => name !== PERCENT_BASIS)) {
    return undefined;
  }
  return { share: read.coefficients.get(PERCENT_BASIS) ?? 0, constant: read.constant };
}

/**
 * Add affine lengths.
 *
 * @param lengths - The lengths.
 * @returns Their sum.
 */
export function sumAffine(lengths: readonly AffineLength[]): AffineLength {
  return lengths.reduce<AffineLength>((sum, length) => combine(sum, length, 1), ZERO_AFFINE);
}

/**
 * Whether two affine lengths are the same wherever their variables take a value.
 *
 * @param left - A length.
 * @param right - Another length.
 * @returns True when their constants and every variable's coefficient match.
 */
export function sameAffine(left: AffineLength, right: AffineLength): boolean {
  return isZero(combine(left, right, -1));
}

/**
 * The one value an affine length takes wherever its variables take a value.
 *
 * @param length - A length.
 * @returns Its constant when it reads no variable, or undefined.
 */
export function constantOf(length: AffineLength): number | undefined {
  return isZero({ constant: 0, coefficients: length.coefficients }) ? length.constant : undefined;
}

/** Whether an affine quantity is zero wherever its variables take a value. */
function isZero({ constant, coefficients }: AffineLength): boolean {
  return (
    Math.abs(constant) < SAME_COEFFICIENT &&
    [...coefficients.values()].every((coefficient) => Math.abs(coefficient) < SAME_COEFFICIENT)
  );
}

/** `left + sign * right`, keeping the left's unit. */
function combine<Length extends AffineLength>(left: Length, right: AffineLength, sign: 1 | -1): Length {
  const coefficients = new Map(left.coefficients);
  for (const [name, coefficient] of right.coefficients) {
    coefficients.set(name, (coefficients.get(name) ?? 0) + sign * coefficient);
  }
  return { ...left, constant: left.constant + sign * right.constant, coefficients };
}

/**
 * Multiply an affine quantity by a number, keeping its unit.
 *
 * @template Length - The quantity's type, an affine length or one with a unit.
 * @param quantity - The quantity.
 * @param factor - The number.
 * @returns The product.
 */
export function scaleAffine<Length extends AffineLength>(quantity: Length, factor: number): Length {
  return {
    ...quantity,
    constant: quantity.constant * factor,
    coefficients: new Map(
      [...quantity.coefficients].map(([name, coefficient]) => [name, coefficient * factor])
    ),
  };
}

/** Read one operand, a literal, a `var()`, a call or a parenthesised sum, as {@link evaluate} does. */
function affine(expression: string): Affine | undefined {
  const trimmed = expression.trim();
  const literal = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem)?$/.exec(trimmed);
  if (literal !== null) {
    const number = Number(literal[1]);
    return literal[2] === undefined
      ? { unit: "", constant: number, coefficients: new Map() }
      : {
          unit: "px",
          constant: literal[2] === "rem" ? number * ROOT_FONT_SIZE_PX : number,
          coefficients: new Map(),
        };
  }
  const variable = singleVar(trimmed);
  if (variable !== undefined) {
    return { unit: "px", constant: 0, coefficients: new Map([[variable.name, 1]]) };
  }
  const call = /^(calc|min|max|round)\(/.exec(trimmed);
  if (call !== null && matchingParen(trimmed, call[0].length - 1) === trimmed.length - 1) {
    const inner = trimmed.slice(call[0].length, -1);
    if (call[1] === "calc") {
      return affineSum(inner);
    }
    // Over constants `round()` computes what `evaluate` does. A rounded variable is no affine length.
    if (call[1] === "round") {
      const rounded = evaluateRound(inner);
      // A percentage or a mixed sum rounds to no affine length, and neither does an infinite value.
      if (rounded === undefined || !Number.isFinite(rounded.value)) {
        return undefined;
      }
      const { unit, value } = rounded;
      return unit === "px" || unit === "" ? { unit, constant: value, coefficients: new Map() } : undefined;
    }
    // Over no variable, `min()` and `max()` pick a constant. Over one they pick per value.
    const args = mathArguments(inner)?.map(affineSum);
    if (args === undefined) {
      return undefined;
    }
    const constants = args.filter((arg): arg is Affine => arg?.coefficients.size === 0);
    if (constants.length === 0 || constants.length !== args.length) {
      return undefined;
    }
    const pick = call[1] === "min" ? Math.min : Math.max;
    const [first] = constants;
    return first === undefined
      ? undefined
      : {
          unit: first.unit,
          constant: pick(...constants.map((arg) => arg.constant)),
          coefficients: new Map(),
        };
  }
  if (trimmed.startsWith("(") && matchingParen(trimmed, 0) === trimmed.length - 1) {
    return affineSum(trimmed.slice(1, -1));
  }
  return undefined;
}

/** Read `a + b - c` over products, whose operands share a unit, as {@link evaluateSum} splits it. */
function affineSum(expression: string): Affine | undefined {
  const products: string[][] = [[]];
  const operators: string[] = [];
  for (const token of splitTopLevel(expression, " ")) {
    if (token === "+" || token === "-") {
      operators.push(token);
      products.push([]);
    } else {
      products.at(-1)?.push(token);
    }
  }
  const [first, ...rest] = products.map((tokens) => affineProduct(tokens.join("")));
  let total = first;
  for (const [index, next] of rest.entries()) {
    if (total === undefined || next === undefined || total.unit !== next.unit) {
      return undefined;
    }
    total = combine(total, next, operators[index] === "+" ? 1 : -1);
  }
  return total;
}

/**
 * Read `a*b/c`, as {@link evaluateProduct} splits it. A product stays affine where at most one
 * factor reads a variable and at most one is a length, and a quotient where its divisor is a
 * nonzero number.
 */
function affineProduct(term: string): Affine | undefined {
  const factors: string[] = [];
  const operators: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < term.length; index += 1) {
    const char = term.charAt(index);
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if ((char === "*" || char === "/") && depth === 0) {
      factors.push(term.slice(start, index));
      operators.push(char);
      start = index + 1;
    }
  }
  factors.push(term.slice(start));
  const [first, ...rest] = factors.map(affine);
  let product = first;
  for (const [index, next] of rest.entries()) {
    if (product === undefined || next === undefined) {
      return undefined;
    }
    if (operators[index] === "/") {
      if (next.unit !== "" || next.coefficients.size > 0 || next.constant === 0) {
        return undefined;
      }
      product = scaleAffine(product, 1 / next.constant);
      continue;
    }
    const [number, quantity] =
      next.unit === "" && next.coefficients.size === 0 ? [next, product] : [product, next];
    if (number.unit !== "" || number.coefficients.size > 0) {
      return undefined;
    }
    product = scaleAffine(quantity, number.constant);
  }
  return product;
}

/**
 * Evaluate a length or number in pixels.
 *
 * @param value - A CSS value with no `var()` left in it.
 * @returns The pixels, or undefined for anything that depends on a percentage or is infinite.
 */
export function evaluateLength(value: string): number | undefined {
  const evaluated = finiteQuantity(value);
  return evaluated === undefined || evaluated.unit === "%" || evaluated.unit === "mixed"
    ? undefined
    : evaluated.value;
}

/**
 * A value with each two-argument `max()` of a synced variable and a length written as the argument
 * it picks in every mode. The variable wins where it never falls below the length in any mode, as
 * the 24px target floor on `--control-h-xs` never applies. The length wins where the variable never
 * rises above it, as a Sidebar group label's `--spacing(8)` stays at least the xs control square
 * it floors at. The inner `max()` settles first, so a floor of a floor settles too. A `max()` whose
 * pick changes by mode stays as it is.
 *
 * @param value - A normalized value with Tailwind's variables already substituted.
 * @param index - The synced variables.
 * @returns The value with those `max()`s replaced.
 */
function settledMaxima(value: string, index: VariableIndex): string {
  let settled = value;
  // From the last `max(` back, so an inner one settles before the one around it. Settling one
  // rewrites the text from its own start on, so each earlier start still points at its `max(`.
  for (const match of [...value.matchAll(/(?<![\w-])max\(/g)].reverse()) {
    const start = match.index;
    const end = matchingParen(settled, start + 3);
    const pick = settledPick(settled.slice(start + 4, end), index);
    if (pick !== undefined) {
      settled = settled.slice(0, start) + pick + settled.slice(end + 1);
    }
  }
  return settled;
}

/**
 * The argument a two-argument `max()` of a synced variable and a px length picks in every mode, or
 * undefined where the pick changes by mode or the arguments are no such pair.
 */
function settledPick(argumentsText: string, index: VariableIndex): string | undefined {
  const [first, second, ...rest] = mathArguments(argumentsText) ?? [];
  if (first === undefined || second === undefined || rest.length > 0) {
    return undefined;
  }
  for (const [candidate, other] of [
    [first, second],
    [second, first],
  ] as const) {
    const variable = index.lookup(candidate);
    // A Figma FLOAT holds a length in px, but a CSS number in a scale of its own, as an opacity
    // in percent, so only a px length compares with the variable's extremes.
    const length = finiteQuantity(other);
    if (variable === undefined || length?.unit !== "px") {
      continue;
    }
    const least = index.minimum(variable);
    const most = index.maximum(variable);
    if (least !== undefined && least >= length.value) {
      return candidate;
    }
    if (most !== undefined && most <= length.value) {
      return other;
    }
  }
  return undefined;
}

/**
 * `color-mix()` toward `transparent`, as Tailwind compiles an opacity modifier such as
 * `outline-black/10`: the space, the color and its share.
 */
const TOWARD_TRANSPARENT = /^color-mix\(in [a-z-]+, ?(.+) (\d+(?:\.\d+)?)%, ?transparent\)$/;

/**
 * Read a color as a paint. A synced variable binds, including a role tint whose code syntax is
 * the `color-mix()` toward `transparent` that `bg-error/10` compiles to, and a color literal
 * becomes sRGB. A literal mixed toward `transparent` keeps its channels at that share of its alpha,
 * since a mix interpolates premultiplied colors (CSS Color 5 §2.4), as `outline-black/10` paints
 * black at 10%. A share outside 0% to 100% is no color in CSS's grammar, so it stays unmapped. A
 * variable mix the sync has no tint for stays unmapped, because a Figma paint takes its opacity
 * from the variable it binds.
 *
 * `@elmeragroup/color` parses the color and builds the mixed one. It has no `color-mix()` parser,
 * no mix toward `transparent` in sRGB, and no shorthand hex, so this reader matches the mix's form,
 * checks its share, scales the alpha, and spells a shorthand out.
 *
 * @param value - A compiled value with Tailwind's variables already substituted.
 * @param index - The synced variables.
 * @returns The paint, or undefined for a color the reader cannot express.
 */
export function readColor(value: string, index: VariableIndex): ColorSpec | undefined {
  const normalized = normalizeCss(value);
  const variable = index.lookup(normalized);
  if (variable !== undefined) {
    return { kind: "variable", variable };
  }
  if (normalized === "transparent") {
    return { kind: "literal", color: { r: 0, g: 0, b: 0, a: 0 } };
  }
  const mix = TOWARD_TRANSPARENT.exec(normalized);
  const share = mix === null ? 1 : Number(mix[2]) / 100;
  const srgb = parseLiteral(mix === null ? normalized : (mix[1] ?? ""));
  if (srgb === undefined || share < 0 || share > 1) {
    return undefined;
  }
  const mixed = Srgb.make({ r: srgb.r, g: srgb.g, b: srgb.b, alpha: srgb.alpha * share });
  return mixed._tag === "err"
    ? undefined
    : {
        kind: "literal",
        color: { r: mixed.value.r, g: mixed.value.g, b: mixed.value.b, a: mixed.value.alpha },
      };
}

/**
 * Parse a color literal through `@elmeragroup/color` as sRGB. `CssColor.parse` reads hex only as
 * `#rrggbb` and `Hex.parseTranslucent` only as `#rrggbbaa`, so the reader expands the shorthand
 * forms first. Tailwind's theme writes black and white as `#000` and `#fff`, which expand from
 * `#rgb` to `#rrggbb`. Fuse's built `styles.css` writes a translucent literal as `#rrggbbaa`, as
 * `shadow-xs`'s `#0000000d`, or as `#rgba`, as `transparent`'s `#0000`, which expands to
 * `#rrggbbaa`.
 *
 * @returns The color, or undefined for a value that is no color literal the parser reads.
 */
function parseLiteral(value: string): Srgb.Srgb | undefined {
  // A shorthand with alpha, as the build writes `transparent` as `#0000`, spells out to eight digits.
  const translucentShorthand = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value);
  const translucent =
    translucentShorthand === null
      ? value
      : `#${translucentShorthand
          .slice(1)
          .map((digit) => digit.repeat(2))
          .join("")}`;
  if (/^#[0-9a-f]{8}$/i.test(translucent)) {
    const parsed = Hex.parseTranslucent(translucent);
    return parsed._tag === "err" ? undefined : parsed.value;
  }
  const shorthand = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value);
  const parsed = CssColor.parse(
    shorthand === null
      ? value
      : `#${shorthand
          .slice(1)
          .map((digit) => digit.repeat(2))
          .join("")}`
  );
  return parsed._tag === "err" ? undefined : CssColor.toSrgb(parsed.value);
}

/**
 * Read a `box-shadow` list as drop shadows. A layer with zero offsets, blur and spread is
 * Tailwind's empty placeholder and drops out. The blur and spread bind a synced variable whose
 * code syntax they spell, such as the outline Button's `max()` over its outline width.
 *
 * @param value - A compiled value with Tailwind's variables already substituted.
 * @param index - The synced variables.
 * @returns The shadows, or undefined when a layer is an inset shadow or does not parse.
 */
export function readShadows(value: string, index: VariableIndex): readonly ShadowSpec[] | undefined {
  const shadows: ShadowSpec[] = [];
  for (const layer of splitTopLevel(normalizeCss(value), ",")) {
    const tokens = splitTopLevel(layer, " ");
    if (tokens.includes("inset")) {
      return undefined;
    }
    const [x, y, blur = "0", spreadBy = "0", ...extra] = tokens.slice(0, -1);
    const offsetX = x === undefined ? undefined : evaluateNumber(x);
    const offsetY = y === undefined ? undefined : evaluateNumber(y);
    const radius = readNumber(blur, index);
    const spread = readNumber(spreadBy, index);
    if (
      offsetX === undefined ||
      offsetY === undefined ||
      radius === undefined ||
      spread === undefined ||
      extra.length > 0
    ) {
      return undefined;
    }
    // Tailwind fills unused layers with `0 0 #0000`, which paints nothing whatever its color.
    if ([offsetX, offsetY, literalOf(radius), literalOf(spread)].every((length) => length === 0)) {
      continue;
    }
    const color = readColor(tokens.at(-1) ?? "", index);
    if (color === undefined) {
      return undefined;
    }
    shadows.push({ color, offsetX, offsetY, radius, spread });
  }
  return shadows;
}

/** A literal's pixels, or undefined for a bound length. */
function literalOf(spec: NumberSpec): number | undefined {
  return spec.kind === "literal" ? spec.value : undefined;
}

/**
 * Split at a separator that sits outside parentheses, dropping empty parts, so a `calc()` with
 * spaces stays one part.
 *
 * @param value - A CSS value.
 * @param separator - The one character to split at, such as a space or a comma.
 * @returns The trimmed parts.
 */
export function splitTopLevel(value: string, separator: string): string[] {
  return splitFields(value, separator).filter((part) => part !== "");
}

/** Split at a separator that sits outside parentheses, keeping empty fields as `""`. */
function splitFields(value: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value.charAt(index);
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if (char === separator && depth === 0) {
      parts.push(value.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(value.slice(start));
  return parts.map((part) => part.trim());
}

function topLevelIndex(value: string, needle: string): number {
  let depth = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value.charAt(index);
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if (char === needle && depth === 0) {
      return index;
    }
  }
  return -1;
}

/** The index of the parenthesis that closes the one at `open`. */
function matchingParen(value: string, open: number): number {
  let depth = 0;
  for (let index = open; index < value.length; index += 1) {
    const char = value.charAt(index);
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  throw new Error(`an unclosed parenthesis in ${value}`);
}
