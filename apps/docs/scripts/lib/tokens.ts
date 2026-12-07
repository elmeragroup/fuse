/**
 * Tokens-consumed extraction.
 *
 * Lexical over its inputs: every token comes from a string it is given, the text of a source file
 * or a class string a recipe evaluated to in `sources.ts`. Four shapes are recognized:
 *
 *   1. `var(--token)` written directly in a recipe or CSS file,
 *   2. Tailwind v4's CSS-variable shorthand, `h-(--control-h-md)`,
 *   3. Tailwind color utilities (`bg-primary`, `ring-error/20`), resolved through the
 *      `@theme inline` block of `packages/fuse-core/src/styles/fuse.css`, the library's own
 *      utility-to-token map, so no token name is ever hand-listed here,
 *   4. a utility that reads variables, resolved through `readUtilityTokenMap`: one of fuse.css's
 *      own `@utility` rules, such as `rounded-inner`, a theme text size, such as `text-sm`, a theme
 *      line height, such as `leading-snug`, or a radius rung, such as `rounded-md`.
 *
 * A variable fuse.css's `@theme inline` block defines from others, such as `--radius-md`, also
 * lists the variables its value reads.
 *
 * Only the utility *prefixes* in `COLOR_UTILITY_PREFIXES` and the `text-<size>` names of
 * theme text sizes are Tailwind knowledge, plus `mark-fill`, the library's own fill utility for
 * marks in fuse.css; a candidate becomes a color token only when its suffix is present in that generated map, so `text-primary`
 * resolves to `--primary`.
 */

import { readFileSync } from "node:fs";

import type { TokenRef } from "../../src/lib/docs-model.ts";

/** Tailwind utility namespaces whose value is a color, and fuse.css's own `mark-fill`. */
const COLOR_UTILITY_PREFIXES = [
  "accent",
  "bg",
  "border",
  "border-b",
  "border-e",
  "border-l",
  "border-r",
  "border-s",
  "border-t",
  "border-x",
  "border-y",
  "caret",
  "decoration",
  "divide",
  "fill",
  "from",
  "mark-fill",
  "outline",
  "placeholder",
  "ring",
  "ring-offset",
  "shadow",
  "stroke",
  "text",
  "to",
  "via",
] as const;

export type ColorTokenMap = ReadonlyMap<string, string>;

/** One theme text size: the variable its `text-<size>` class reads, and its line height's. */
type TextSize = { readonly size: string; readonly lineHeight: string | null };

/** The variables utilities and theme variables read where a class name does not spell them. */
export type UtilityTokenMap = {
  /** Each static `@utility` rule of fuse.css that reads variables, by class name. */
  readonly rules: ReadonlyMap<string, readonly string[]>;
  /** Each theme text size, by its class name, such as `text-sm`. */
  readonly textSizes: ReadonlyMap<string, TextSize>;
  /** Each `--leading-<name>` the theme declares, which `leading-<name>` and a `text-<size>/<name>` modifier read. */
  readonly leadings: ReadonlySet<string>;
  /**
   * Each variable fuse.css's `@theme inline` block defines from other variables, with the ones it
   * reads. Tailwind writes an inline variable's value in place of the variable, so a class that
   * names `--radius-md` reads `--radius` and `--radius-step`.
   */
  readonly inline: ReadonlyMap<string, readonly string[]>;
};

/** Each block whose header `start` matches, with its body, nested blocks included. */
function blocks(
  cssText: string,
  start: RegExp
): readonly { readonly header: RegExpExecArray; readonly body: string }[] {
  const found: { header: RegExpExecArray; body: string }[] = [];
  for (const match of cssText.matchAll(start)) {
    const from = match.index + match[0].length;
    let depth = 1;
    let cursor = from;
    while (cursor < cssText.length && depth > 0) {
      const character = cssText[cursor];
      if (character === "{") {
        depth += 1;
      } else if (character === "}") {
        depth -= 1;
      }
      cursor += 1;
    }
    found.push({ header: match, body: cssText.slice(from, cursor - 1) });
  }
  return found;
}

/**
 * A variable a `var()` reads. The name counts only when it ends at a fallback comma or the closing
 * parenthesis. Chart fills in the series key of `var(--chart-color-${key})` at runtime, and its JSDoc
 * writes the same `var(--chart-color-<key>)`, so a partial match would publish `--chart-color-` as
 * a token.
 */
const VAR_READ = String.raw`var\(\s*(--[a-z0-9-]+)\s*[,)]`;

/** The variables a text reads through `var()`, in order of first use. */
function readVariables(text: string): readonly string[] {
  return [...new Set([...text.matchAll(new RegExp(VAR_READ, "gi"))].flatMap((match) => match[1] ?? []))];
}

/**
 * Reads the `--color-<utility>: var(--<token>)` pairs out of the library's
 * `@theme inline` block. The keys are Tailwind utility suffixes; the values are the
 * theme tokens those utilities actually read. A mapping with a fallback,
 * `var(--<token>, …)`, maps to its first token: the role a theme sets, which the utility
 * reads in place of its fallback.
 */
export function readColorTokenMap(fuseCssText: string): ColorTokenMap {
  const block = blocks(fuseCssText, /@theme\s+inline\s*\{/g)[0]?.body;
  if (block === undefined) {
    throw new Error(
      "packages/fuse-core/src/styles/fuse.css has no `@theme inline` block to derive tokens from"
    );
  }
  const map = new Map<string, string>();
  const pattern = new RegExp(String.raw`--color-([a-z0-9-]+)\s*:\s*${VAR_READ}`, "gi");
  let match = pattern.exec(block);
  while (match !== null) {
    const utility = match[1];
    const token = match[2];
    if (utility !== undefined && token !== undefined) {
      map.set(utility, token);
    }
    match = pattern.exec(block);
  }
  if (map.size === 0) {
    throw new Error("packages/fuse-core/src/styles/fuse.css `@theme inline` block declared no color tokens");
  }
  return map;
}

/** The variables each declaration in a CSS text sets. */
function writtenVariables(cssText: string): readonly string[] {
  return [...cssText.matchAll(/(--[a-z0-9-]+)\s*:/gi)].flatMap((declaration) => declaration[1] ?? []);
}

/**
 * Reads the variables a class name does not spell but its CSS reads:
 *
 * - Each static `@utility` rule in fuse.css maps to the variables its body reads and does not set
 *   itself, in a declaration or in a keyframe its `animation` runs, so `rounded-inner` reads
 *   `--inner-corner` and `--radius`. A functional `name-*` rule takes its value from the class,
 *   which the other shapes resolve, so it is left out.
 * - Each `--text-<size>` a theme declares maps `text-<size>` to that variable and, when the theme
 *   declares it, `--text-<size>--line-height`.
 * - Each variable of fuse.css's `@theme inline` block whose value reads other variables maps to
 *   them, except `--color-*`, which the color map resolves to its role.
 *
 * @param fuseCssText - The text of `packages/fuse-core/src/styles/fuse.css`.
 * @param themeCssText - The text of the Tailwind theme Fuse's classes read, `tailwindcss/theme.css`.
 * @returns The utilities, text sizes, line heights and inline variables, with the variables each reads.
 */
export function readUtilityTokenMap(fuseCssText: string, themeCssText: string): UtilityTokenMap {
  const keyframes = new Map(
    blocks(fuseCssText, /@keyframes\s+([a-z0-9-]+)\s*\{/g).flatMap(({ header, body }) =>
      header[1] === undefined ? [] : [[header[1], writtenVariables(body)] as const]
    )
  );
  const rules = new Map<string, readonly string[]>();
  for (const { header, body } of blocks(fuseCssText, /@utility\s+([a-z0-9-]+)\s*\{/g)) {
    const name = header[1];
    if (name === undefined) {
      continue;
    }
    const animations = [...body.matchAll(/animation(?:-name)?\s*:\s*([^;{}]+)/g)].flatMap(
      (declaration) => declaration[1]?.split(/[\s,]+/) ?? []
    );
    const written = new Set([
      ...writtenVariables(body),
      ...animations.flatMap((animation) => keyframes.get(animation) ?? []),
    ]);
    const read = readVariables(body).filter((variable) => !written.has(variable));
    if (read.length > 0) {
      rules.set(name, read);
    }
  }

  const themes = [fuseCssText, themeCssText]
    .flatMap((text) => blocks(text, /@theme\b[^{]*\{/g).map((block) => block.body))
    .join("\n");
  const declared = new Set(writtenVariables(themes));
  const textSizes = new Map<string, TextSize>();
  for (const variable of declared) {
    if (!variable.startsWith("--text-") || variable.includes("--", 2)) {
      continue;
    }
    const lineHeight = `${variable}--line-height`;
    textSizes.set(variable.slice(2), {
      size: variable,
      lineHeight: declared.has(lineHeight) ? lineHeight : null,
    });
  }
  const leadings = new Set([...declared].filter((variable) => variable.startsWith("--leading-")));

  const inline = new Map<string, readonly string[]>();
  const inlineBlock = blocks(fuseCssText, /@theme\s+inline\s*\{/g)[0]?.body ?? "";
  for (const declaration of inlineBlock
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .matchAll(/(--[a-z0-9-]+)\s*:([^;]*);/gi)) {
    const [, variable, value] = declaration;
    if (variable === undefined || value === undefined || variable.startsWith("--color-")) {
      continue;
    }
    const read = readVariables(value);
    if (read.length > 0) {
      inline.set(variable, read);
    }
  }
  return { rules, textSizes, leadings, inline };
}

/** Strips Tailwind variant prefixes (`hover:`, `data-[open]:`) outside bracket groups. */
function stripVariants(candidate: string): string {
  let depth = 0;
  let lastColon = -1;
  for (let index = 0; index < candidate.length; index += 1) {
    const character = candidate[index];
    if (character === "[" || character === "(") {
      depth += 1;
    } else if (character === "]" || character === ")") {
      depth -= 1;
    } else if (character === ":" && depth === 0) {
      lastColon = index;
    }
  }
  return candidate.slice(lastColon + 1);
}

function colorTokenFor(candidate: string, colors: ColorTokenMap): string | null {
  const bare = stripVariants(candidate).replace(/^[!-]+/, "");
  if (bare.includes("[") || bare.includes("(")) {
    return null;
  }
  const withoutOpacity = bare.split("/")[0] ?? bare;
  for (const prefix of COLOR_UTILITY_PREFIXES) {
    if (!withoutOpacity.startsWith(`${prefix}-`)) {
      continue;
    }
    const suffix = withoutOpacity.slice(prefix.length + 1);
    const token = colors.get(suffix);
    if (token !== undefined) {
      return token;
    }
  }
  return null;
}

/** The corner a `rounded-*` utility sets, from `rounded-md` to `rounded-tl-md`, and its size. */
const ROUNDED = /^rounded(?:-(?:[trblse]|tl|tr|br|bl|ss|se|es|ee))?-([a-z0-9]+)$/;

/**
 * The variables a theme utility that a class names reads: `leading-<name>` reads the theme's
 * `--leading-<name>`, and `rounded-<size>` reads what fuse.css's inline `--radius-<size>` reads,
 * because Tailwind writes the inline value in place of the variable.
 */
function themeUtilityTokens(name: string, utilities: UtilityTokenMap): readonly string[] {
  if (name.startsWith("leading-")) {
    const leading = `--${name}`;
    return utilities.leadings.has(leading) ? [leading] : [];
  }
  const size = ROUNDED.exec(name)?.[1];
  return size === undefined ? [] : (utilities.inline.get(`--radius-${size}`) ?? []);
}

function utilityTokensFor(candidate: string, utilities: UtilityTokenMap): readonly string[] {
  const bare = stripVariants(candidate).replace(/^!+/, "").replace(/!$/, "");
  const [name = bare, modifier] = bare.split("/");
  const textSize = utilities.textSizes.get(name);
  if (textSize === undefined) {
    return utilities.rules.get(name) ?? themeUtilityTokens(name, utilities);
  }
  // A modifier sets the line height: a theme `--leading-<name>`, or a value that reads no variable.
  const lineHeight = modifier === undefined ? textSize.lineHeight : `--leading-${modifier}`;
  return lineHeight !== null && (modifier === undefined || utilities.leadings.has(lineHeight))
    ? [textSize.size, lineHeight]
    : [textSize.size];
}

/** Every double-quoted string literal in a TS/TSX source, plus raw CSS passed through. */
function stringLiterals(sourceText: string): readonly string[] {
  const literals: string[] = [];
  const pattern = /"((?:[^"\\\n]|\\.)*)"/g;
  let match = pattern.exec(sourceText);
  while (match !== null) {
    const value = match[1];
    if (value !== undefined) {
      literals.push(value);
    }
    match = pattern.exec(sourceText);
  }
  return literals;
}

export type TokenScanInput = {
  /** Recipe and component sources, whose string literals the color and utility maps resolve. */
  sources: readonly string[];
  /** Class strings a recipe evaluated to, each read as a whole class list. */
  classes: readonly string[];
  /** Plain CSS files, scanned for `var(--…)` only. */
  stylesheets: readonly string[];
  colors: ColorTokenMap;
  /** The variables utilities and inline theme variables read, from `readUtilityTokenMap`. */
  utilities: UtilityTokenMap;
};

/** Collects every token the given sources read, sorted and de-duplicated. */
export function extractTokens(input: TokenScanInput): readonly TokenRef[] {
  const found = new Set<string>();
  const colorTokens = new Set(input.colors.values());

  // A theme color read by name, such as `--theme(--color-selection-disabled-hatch)` in an
  // arbitrary value, is the role it maps to, the same hop a color utility takes.
  const record = (token: string): void => {
    const utility = token.startsWith("--color-") ? token.slice("--color-".length) : undefined;
    found.add((utility === undefined ? undefined : input.colors.get(utility)) ?? token);
  };

  const scanForVars = (text: string): void => {
    for (const token of readVariables(text)) {
      record(token);
    }
    // Tailwind v4 CSS-variable shorthand: `h-(--control-h-md)`, `size-(--control-h-lg)`, and
    // the typed form `text-(length:--control-text)` whose data-type hint disambiguates a utility
    // that could read a color or a length. A fallback after a comma, as in
    // `leading-(--paragraph-leading-sm,1.421875rem)`, still names the variable it falls back from.
    const shorthandPattern = /(?<!var)\(\s*(?:[a-z-]+:)?(--[a-z0-9-]+)\s*[,)]/gi;
    let shorthand = shorthandPattern.exec(text);
    while (shorthand !== null) {
      const token = shorthand[1];
      if (token !== undefined) {
        record(token);
      }
      shorthand = shorthandPattern.exec(text);
    }
  };

  for (const stylesheet of input.stylesheets) {
    scanForVars(stylesheet);
  }
  const scanClasses = (classes: string): void => {
    for (const candidate of classes.split(/\s+/)) {
      if (candidate === "") {
        continue;
      }
      const token = colorTokenFor(candidate, input.colors);
      if (token !== null) {
        found.add(token);
      }
      for (const variable of utilityTokensFor(candidate, input.utilities)) {
        found.add(variable);
      }
    }
  };

  for (const source of input.sources) {
    scanForVars(source);
    for (const literal of stringLiterals(source)) {
      scanClasses(literal);
    }
  }
  for (const classes of input.classes) {
    scanForVars(classes);
    scanClasses(classes);
  }

  // One hop through `@theme inline`: Tailwind writes such a variable's value in its place.
  for (const token of [...found]) {
    for (const variable of input.utilities.inline.get(token) ?? []) {
      found.add(variable);
    }
  }

  return [...found]
    .filter((token) => !token.startsWith("--tw-"))
    .sort((left, right) => left.localeCompare(right))
    .map((name) => ({ name, isColor: colorTokens.has(name) }));
}

export function readColorTokenMapFromFile(fuseCssPath: string): ColorTokenMap {
  return readColorTokenMap(readFileSync(fuseCssPath, "utf8"));
}

/**
 * Reads the utility map from files.
 *
 * @param fuseCssPath - The path of `packages/fuse-core/src/styles/fuse.css`.
 * @param themeCssPath - The path of `tailwindcss/theme.css`.
 * @returns The utilities that read variables.
 */
export function readUtilityTokenMapFromFiles(fuseCssPath: string, themeCssPath: string): UtilityTokenMap {
  return readUtilityTokenMap(readFileSync(fuseCssPath, "utf8"), readFileSync(themeCssPath, "utf8"));
}
