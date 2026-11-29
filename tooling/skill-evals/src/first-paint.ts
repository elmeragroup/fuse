/**
 * The first of the three first-paint rules the #1181 audit scored by hand, as a check over the
 * app's source: one module holds the theme, and both the `<html>` writer and `ThemeProvider` read
 * it. Two writings of one theme render alike, so only the source can tell them apart. The other two
 * rules, the attributes at build time and the color scheme bootstrap before the module entry, are
 * behavior, and the `first-paint` page check decides them on the served page.
 */

import * as Predicate from "effect/Predicate";
import { Visitor } from "oxc-parser";
import type { CallExpression, JSXOpeningElement, TemplateLiteral, VariableDeclarator } from "oxc-parser";

import { filesReachedFrom, fuseBindings, HTML_COMMENT, isScript, parseScript } from "./checks.ts";
import type { CheckResult, SourceFile } from "./checks.ts";
import type { ExpectedDocument } from "./task.ts";

const HTML_START_TAG = /<html\b(?<attributes>[^>]*)>/iu;
const DOCUMENT_ATTRIBUTE = /\bdata-(?:theme-(?:identity|brand|segment)|density)\b/iu;
/** The Fuse functions that return attributes for `<html>`: `documentAttributes`, or its two halves. */
const HTML_WRITERS = ["documentAttributes", "themeAttributes", "densityAttributes"];

/** What one script holds that the first-paint rules read. */
type ScriptFacts = {
  readonly path: string;
  /** Every string a literal or a template without expressions spells, comments excluded. */
  readonly strings: ReadonlySet<string>;
  /** The Fuse exports it calls, such as `documentAttributes`. */
  readonly fuseCalls: ReadonlySet<string>;
  /** Whether it renders a Fuse `ThemeProvider` element. */
  readonly rendersThemeProvider: boolean;
};

function scriptFacts(file: SourceFile): ScriptFacts {
  const parsed = parseScript(file);
  const bindings = fuseBindings(parsed);
  const named = (local: string, exported: string) => bindings.get(local) === exported;
  const namespaces = new Set([...bindings].flatMap(([local, bound]) => (bound === "*" ? [local] : [])));
  // A name destructured from `await import("@elmeragroup/fuse/theme")` has no static binding, so
  // in a file that imports Fuse dynamically a bare call counts under its own name.
  const importsFuseDynamically = parsed.module.dynamicImports.some((entry) =>
    /^["'`]@elmeragroup\/fuse(?:\/|["'`])/u.test(
      file.text.slice(entry.moduleRequest.start, entry.moduleRequest.end).trim()
    )
  );
  // A name bound to `await import("@elmeragroup/fuse/…")` is a namespace like `import * as`.
  const isFuseImport = (start: number, end: number) =>
    /^\s*\(?\s*await\s+import\s*\(\s*["'`]@elmeragroup\/fuse(?:\/[^"'`]*)?["'`]\s*\)/u.test(
      file.text.slice(start, end)
    );
  const strings = new Set<string>();
  const fuseCalls = new Set<string>();
  const facts = { rendersThemeProvider: false };
  new Visitor({
    VariableDeclarator(node: VariableDeclarator) {
      if (node.id.type === "Identifier" && node.init !== null && isFuseImport(node.init.start, node.init.end))
        namespaces.add(node.id.name);
    },
    Literal(node) {
      const value = node.value;
      if (Predicate.isString(value)) strings.add(value);
    },
    TemplateLiteral(node: TemplateLiteral) {
      if (node.expressions.length === 0)
        strings.add(node.quasis.map((quasi) => quasi.value.cooked ?? "").join(""));
    },
    CallExpression(node: CallExpression) {
      const callee = node.callee;
      if (callee.type === "Identifier") {
        const bound = bindings.get(callee.name);
        if (bound !== undefined && bound !== "*") fuseCalls.add(bound);
        else if (bound === undefined && importsFuseDynamically) fuseCalls.add(callee.name);
      }
      if (callee.type === "MemberExpression" && callee.property.type === "Identifier") {
        const object = callee.object;
        const fromNamespace = object.type === "Identifier" && namespaces.has(object.name);
        // `(await import("@elmeragroup/fuse/theme")).documentAttributes(…)`
        const fromImport = object.type !== "Identifier" && isFuseImport(object.start, object.end);
        if (fromNamespace || fromImport) fuseCalls.add(callee.property.name);
      }
    },
    JSXOpeningElement(node: JSXOpeningElement) {
      const name = node.name;
      if (name.type === "JSXIdentifier" && named(name.name, "ThemeProvider"))
        facts.rendersThemeProvider = true;
      if (
        name.type === "JSXMemberExpression" &&
        name.object.type === "JSXIdentifier" &&
        namespaces.has(name.object.name) &&
        name.property.name === "ThemeProvider"
      ) {
        facts.rendersThemeProvider = true;
      }
    },
  }).visit(parsed.program);
  return { path: file.path, strings, fuseCalls, ...facts };
}

/** The theme attributes the source `index.html` types by hand on its `<html>` start tag. */
function handTypedAttributes(sources: readonly SourceFile[]): readonly string[] {
  const page = sources.find((file) => file.path === "index.html");
  const tag = page === undefined ? undefined : HTML_START_TAG.exec(page.text.replace(HTML_COMMENT, " "));
  const attributes = tag?.groups?.attributes ?? "";
  return [...attributes.matchAll(new RegExp(DOCUMENT_ATTRIBUTE.source, "giu"))].map((match) => match[0]);
}

function scripts(sources: readonly SourceFile[]): readonly ScriptFacts[] {
  return sources.filter((file) => isScript(file.path)).map(scriptFacts);
}

/**
 * Whether one module holds the theme and both `<html>` and `ThemeProvider` read it: exactly one
 * script spells the theme's brand code, the source `index.html` types no theme attribute, and every
 * script that calls `documentAttributes` or renders `ThemeProvider` reaches that module through its
 * relative imports.
 *
 * @param sources - The app's files outside `node_modules` and `dist`, `index.html` and the Vite
 *   config among them.
 * @param expected - The theme the task asks for; its brand code identifies the theme module.
 * @returns The check's result.
 */
export function checkSharedTheme(sources: readonly SourceFile[], expected: ExpectedDocument): CheckResult {
  const id = "shared-theme-module";
  const name = "One module holds the theme, and `<html>` and `ThemeProvider` both read it";
  const facts = scripts(sources);
  const holders = facts.filter((script) => script.strings.has(expected.brand)).map((script) => script.path);
  const typed = handTypedAttributes(sources);
  const problems: string[] = [];
  if (typed.length > 0) problems.push(`the source index.html types ${typed.join(", ")} by hand`);
  const [holder, ...others] = holders;
  if (holder === undefined) problems.push(`no script spells the brand code ${expected.brand}`);
  else if (others.length > 0)
    problems.push(`the brand code ${expected.brand} is written in ${holders.join(", ")}`);
  const readers = (role: string, files: readonly ScriptFacts[]) => {
    if (files.length === 0) {
      problems.push(`no script ${role}`);
      return;
    }
    if (holder === undefined) return;
    for (const file of files) {
      if (!filesReachedFrom(sources, [file.path]).has(holder))
        problems.push(`${file.path} ${role} without reading ${holder}`);
    }
  };
  readers(
    "writes the <html> attributes",
    facts.filter((script) => HTML_WRITERS.some((writer) => script.fuseCalls.has(writer)))
  );
  readers(
    "renders ThemeProvider",
    facts.filter((script) => script.rendersThemeProvider)
  );
  return problems.length === 0
    ? { id, name, passed: true, detail: `${holder ?? ""} holds it` }
    : { id, name, passed: false, detail: problems.join("; ") };
}
