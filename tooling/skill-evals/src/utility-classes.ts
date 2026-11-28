/**
 * The Tailwind utility classes an app's own markup names. It reads every `className` in the app's
 * JSX, Fuse elements included, and asks Tailwind's design system which tokens are utilities. The
 * rendered DOM cannot answer this: a Fuse part's class list mixes Fuse's own classes with the app's,
 * and Fuse's standalone `styles.css` ships many utilities, so a stray `flex` there still styles.
 */

import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { Visitor } from "oxc-parser";
import type { JSXAttribute } from "oxc-parser";
import { __unstable__loadDesignSystem } from "tailwindcss";

import { isScript, parseScript } from "./checks.ts";
import type { SourceFile } from "./checks.ts";

/** Tailwind's design system could not be loaded. */
export class TailwindUnavailable extends Schema.TaggedError<TailwindUnavailable>()("TailwindUnavailable", {
  message: Schema.String,
}) {}

/** A class token an app's `className` holds, with the file that holds it. */
export type ClassToken = { readonly token: string; readonly file: string };

/** Every string a syntax subtree spells in a string literal or a template literal part. */
function strings(node: unknown, into: string[]): void {
  if (Array.isArray(node)) {
    for (const child of node) strings(child, into);
    return;
  }
  if (!Predicate.isObject(node)) return;
  if (Predicate.hasProperty(node, "type")) {
    if (node.type === "Literal" && Predicate.hasProperty(node, "value") && Predicate.isString(node.value)) {
      into.push(node.value);
    }
    if (
      node.type === "TemplateElement" &&
      Predicate.hasProperty(node, "value") &&
      Predicate.isObject(node.value)
    ) {
      const cooked = Predicate.hasProperty(node.value, "cooked") ? node.value.cooked : undefined;
      if (Predicate.isString(cooked)) into.push(cooked);
    }
  }
  for (const [key, child] of Object.entries(node)) {
    if (key !== "parent") strings(child, into);
  }
}

/**
 * Every class token in the `className` attributes of the app's scripts: each string literal and
 * each template literal part inside the attribute's value, so `cn("flex", isOpen && "gap-4")`
 * yields both tokens.
 *
 * @param sources - The app's files.
 * @returns The tokens, each once per file, in file order.
 */
export function classNameTokens(sources: readonly SourceFile[]): readonly ClassToken[] {
  return sources
    .filter((file) => isScript(file.path))
    .flatMap((file) => {
      const found: string[] = [];
      new Visitor({
        JSXAttribute(node: JSXAttribute) {
          if (node.name.type === "JSXIdentifier" && node.name.name === "className")
            strings(node.value, found);
        },
      }).visit(parseScript(file).program);
      const tokens = new Set(found.flatMap((text) => text.split(/\s+/u)).filter((token) => token !== ""));
      return [...tokens].map((token) => ({ token, file: file.path }));
    });
}

const CLASS_SELECTOR = /\.(?<name>(?:[\w-]|\\.)+)/gu;

/** The class names the app's own stylesheets select, with CSS escapes resolved. */
function ownClasses(sources: readonly SourceFile[]): ReadonlySet<string> {
  return new Set(
    sources
      .filter((file) => file.path.endsWith(".css"))
      .flatMap((file) =>
        [...file.text.matchAll(CLASS_SELECTOR)].flatMap((match) =>
          match.groups?.name === undefined ? [] : [match.groups.name.replace(/\\(.)/gu, "$1")]
        )
      )
  );
}

/** Whether Tailwind compiles a class token to CSS. */
export type UtilityTest = (token: string) => boolean;

/**
 * Loads Tailwind's design system, the same one `@import "tailwindcss"` compiles with, from the
 * runner's own `tailwindcss`.
 *
 * @returns A test of whether a token is a Tailwind utility, or `TailwindUnavailable`.
 */
export const loadUtilityTest = Effect.tryPromise({
  try: async (): Promise<UtilityTest> => {
    const require = createRequire(import.meta.url);
    const base = path.dirname(require.resolve("tailwindcss/package.json"));
    const design = await __unstable__loadDesignSystem('@import "tailwindcss";', {
      base,
      loadStylesheet: async (id: string, from: string) => {
        const file = require.resolve(id === "tailwindcss" ? "tailwindcss/index.css" : id, { paths: [from] });
        return { path: file, base: path.dirname(file), content: await readFile(file, "utf8") };
      },
    });
    return (token) => design.candidatesToCss([token])[0] != null;
  },
  catch: (cause) =>
    new TailwindUnavailable({
      message: `Tailwind's design system did not load: ${cause instanceof Error ? cause.message : String(cause)}`,
    }),
}).pipe(Effect.withSpan("utilityClasses.loadUtilityTest"));

/**
 * The Tailwind utilities the app's own `className` values name and its own stylesheets do not
 * define.
 *
 * @param sources - The app's files outside `node_modules` and `dist`.
 * @param isUtility - Whether Tailwind compiles a token.
 * @returns Each such token as `token (file)`, in file order.
 */
export function ownUtilityClasses(sources: readonly SourceFile[], isUtility: UtilityTest): readonly string[] {
  const defined = ownClasses(sources);
  return classNameTokens(sources)
    .filter(({ token }) => !defined.has(token) && isUtility(token))
    .map(({ token, file }) => `${token} (${file})`);
}
