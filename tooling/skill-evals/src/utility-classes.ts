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
import type { JSXAttribute, MemberExpression, ObjectExpression, VariableDeclaration } from "oxc-parser";
import { __unstable__loadDesignSystem } from "tailwindcss";

import { isScript, parseScript, relativeBindings } from "./checks.ts";
import type { SourceFile } from "./checks.ts";

/** Tailwind's design system could not be loaded. */
export class TailwindUnavailable extends Schema.TaggedError<TailwindUnavailable>()("TailwindUnavailable", {
  message: Schema.String,
}) {}

/** A class token an app's `className` holds, with the file that holds it. */
export type ClassToken = { readonly token: string; readonly file: string };

/** A stretch of a file's text, as the parser's offsets give it. */
type Span = { readonly start: number; readonly end: number };

const within = (outer: Span, inner: Span) => inner.start >= outer.start && inner.end <= outer.end;

/** What a file holds that decides which strings a `className` spells. */
type ClassSources = {
  /** Each string literal and template part, with where it is. */
  readonly strings: ReadonlyArray<Span & { readonly text: string }>;
  /** Each identifier read as a value, with where it is. Keys and member properties are left out. */
  readonly references: ReadonlyArray<Span & { readonly name: string }>;
  /** Each `name.key` read on an identifier. */
  readonly members: ReadonlyArray<Span & { readonly object: string; readonly key: string }>;
  /** Each non-computed key of an object literal, with its value's span. */
  readonly properties: ReadonlyArray<Span & { readonly key: string; readonly value: Span }>;
  /** Each `const` identifier, with its initializer's span. */
  readonly constants: ReadonlyMap<string, Span>;
  /** Each `className` attribute's value. */
  readonly classNames: readonly Span[];
};

function classSources(file: SourceFile): ClassSources {
  const strings: Array<Span & { readonly text: string }> = [];
  const identifiers: Array<Span & { readonly name: string }> = [];
  const members: Array<Span & { readonly object: string; readonly key: string }> = [];
  const properties: Array<Span & { readonly key: string; readonly value: Span }> = [];
  const constants = new Map<string, Span>();
  const classNames: Span[] = [];
  /** Identifiers that are not read as values: member properties and object keys. */
  const names = new Set<number>();
  new Visitor({
    VariableDeclaration(node: VariableDeclaration) {
      if (node.kind !== "const") return;
      for (const declarator of node.declarations) {
        if (declarator.id.type === "Identifier" && declarator.init !== null)
          constants.set(declarator.id.name, { start: declarator.init.start, end: declarator.init.end });
      }
    },
    JSXAttribute(node: JSXAttribute) {
      if (node.name.type === "JSXIdentifier" && node.name.name === "className" && node.value !== null)
        classNames.push({ start: node.value.start, end: node.value.end });
    },
    Literal(node) {
      const value = node.value;
      if (Predicate.isString(value)) strings.push({ start: node.start, end: node.end, text: value });
    },
    TemplateElement(node) {
      strings.push({ start: node.start, end: node.end, text: node.value.cooked ?? node.value.raw });
    },
    MemberExpression(node: MemberExpression) {
      if (node.computed || node.property.type !== "Identifier") return;
      names.add(node.property.start);
      if (node.object.type === "Identifier")
        members.push({ start: node.start, end: node.end, object: node.object.name, key: node.property.name });
    },
    ObjectExpression(node: ObjectExpression) {
      for (const property of node.properties) {
        if (property.type !== "Property" || property.computed) continue;
        if (property.key.type === "Identifier" && !property.shorthand) names.add(property.key.start);
        const key =
          property.key.type === "Identifier"
            ? property.key.name
            : property.key.type === "Literal" && Predicate.isString(property.key.value)
              ? property.key.value
              : undefined;
        if (key !== undefined)
          properties.push({
            start: property.start,
            end: property.end,
            key,
            value: { start: property.value.start, end: property.value.end },
          });
      }
    },
    Identifier(node) {
      identifiers.push({ start: node.start, end: node.end, name: node.name });
    },
  }).visit(parseScript(file).program);
  const references = identifiers.filter((identifier) => !names.has(identifier.start));
  return { strings, references, members, properties, constants, classNames };
}

/**
 * The strings a stretch of a file spells, following the constants it names: an identifier bound by
 * a `const` in the same file reads its initializer, one imported from another file of the app reads
 * that file's `const`, and `name.key` on a constant object literal reads that key's value. A
 * package import, such as a CSS module's `styles`, spells nothing.
 */
function spelledStrings(
  files: ReadonlyMap<string, ClassSources & { readonly imports: ReturnType<typeof relativeBindings> }>,
  path: string,
  span: Span
): readonly string[] {
  const found: string[] = [];
  const followed = new Set<string>();
  /** Where a name a file reads is bound to a constant, in that file or the one it imports from. */
  const constantOf = (
    file: string,
    name: string
  ): { readonly file: string; readonly span: Span } | undefined => {
    const source = files.get(file);
    const local = source?.constants.get(name);
    if (local !== undefined) return { file, span: local };
    const imported = source?.imports.get(name);
    const target =
      imported === undefined ? undefined : files.get(imported.file)?.constants.get(imported.name);
    return imported === undefined || target === undefined ? undefined : { file: imported.file, span: target };
  };
  const visit = (file: string, stretch: Span) => {
    const source = files.get(file);
    if (source === undefined) return;
    const members = source.members.filter((member) => within(stretch, member));
    const inMember = (inner: Span) => members.some((member) => within(member, inner));
    found.push(...source.strings.filter((string) => within(stretch, string)).map((string) => string.text));
    for (const reference of source.references.filter((entry) => within(stretch, entry) && !inMember(entry))) {
      const bound = constantOf(file, reference.name);
      const key = `${bound?.file ?? ""}\n${reference.name}`;
      if (bound !== undefined && !followed.has(key)) {
        followed.add(key);
        visit(bound.file, bound.span);
      }
    }
    for (const member of members) {
      const bound = constantOf(file, member.object);
      const owner = bound === undefined ? undefined : files.get(bound.file);
      const property = owner?.properties.find(
        (entry) => bound !== undefined && within(bound.span, entry) && entry.key === member.key
      );
      const key = `${bound?.file ?? ""}\n${member.object}.${member.key}`;
      if (bound !== undefined && property !== undefined && !followed.has(key)) {
        followed.add(key);
        visit(bound.file, property.value);
      }
    }
  };
  visit(path, span);
  return found;
}

/**
 * Every class token in the `className` attributes of the app's scripts: each string the
 * attribute's value spells, inside calls such as `cn("flex", isOpen && "gap-4")` and through the
 * constants it names, such as `const column = "flex flex-col"` here or in a file it imports.
 *
 * @param sources - The app's files.
 * @returns The tokens, each once per file, in file order.
 */
export function classNameTokens(sources: readonly SourceFile[]): readonly ClassToken[] {
  const scripts = sources.filter((file) => isScript(file.path));
  const files = new Map(
    scripts.map(
      (file) => [file.path, { ...classSources(file), imports: relativeBindings(sources, file) }] as const
    )
  );
  return scripts.flatMap((file) => {
    const parsed = files.get(file.path);
    const found =
      parsed === undefined ? [] : parsed.classNames.flatMap((span) => spelledStrings(files, file.path, span));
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
