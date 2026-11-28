/**
 * The three first-paint rules the #1181 audit scored by hand, as checks over the app's source and
 * its built `index.html`: one module holds the theme, `documentAttributes` writes the `<html>`
 * attributes at build time, and the color scheme bootstrap runs before the module entry. They read
 * text only, so they run without a browser.
 */

import * as Predicate from "effect/Predicate";
import { Visitor } from "oxc-parser";
import type { CallExpression, JSXOpeningElement, TemplateLiteral } from "oxc-parser";

import {
  checkDocument,
  filesReachedFrom,
  fuseBindings,
  HTML_COMMENT,
  isScript,
  parseScript,
} from "./checks.ts";
import type { CheckResult, SourceFile } from "./checks.ts";
import type { ExpectedDocument } from "./task.ts";

const HTML_START_TAG = /<html\b(?<attributes>[^>]*)>/iu;
const DOCUMENT_ATTRIBUTE = /\bdata-(?:theme-(?:identity|brand|segment)|density)\b/iu;
/** The Vite config files a build reads, in the order Vite looks for them. */
const BUILD_CONFIGS = ["vite.config.ts", "vite.config.mts", "vite.config.js", "vite.config.mjs"];

/** What one script holds that the first-paint rules read. */
type ScriptFacts = {
  readonly path: string;
  /** Every string a literal or a template without expressions spells, comments excluded. */
  readonly strings: ReadonlySet<string>;
  /** Whether it calls Fuse's `documentAttributes`. */
  readonly callsDocumentAttributes: boolean;
  /** Whether it renders a Fuse `ThemeProvider` element. */
  readonly rendersThemeProvider: boolean;
};

function scriptFacts(file: SourceFile): ScriptFacts {
  const parsed = parseScript(file);
  const bindings = fuseBindings(parsed);
  const named = (local: string, exported: string) => bindings.get(local) === exported;
  const namespaces = new Set([...bindings].flatMap(([local, bound]) => (bound === "*" ? [local] : [])));
  const strings = new Set<string>();
  const facts = { callsDocumentAttributes: false, rendersThemeProvider: false };
  new Visitor({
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
      if (callee.type === "Identifier" && named(callee.name, "documentAttributes"))
        facts.callsDocumentAttributes = true;
      if (
        callee.type === "MemberExpression" &&
        callee.object.type === "Identifier" &&
        namespaces.has(callee.object.name) &&
        callee.property.type === "Identifier" &&
        callee.property.name === "documentAttributes"
      ) {
        facts.callsDocumentAttributes = true;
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
  return { path: file.path, strings, ...facts };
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
    "calls documentAttributes",
    facts.filter((script) => script.callsDocumentAttributes)
  );
  readers(
    "renders ThemeProvider",
    facts.filter((script) => script.rendersThemeProvider)
  );
  return problems.length === 0
    ? { name, passed: true, detail: `${holder ?? ""} holds it` }
    : { name, passed: false, detail: problems.join("; ") };
}

/**
 * Whether `documentAttributes` writes the `<html>` attributes at build time: the source
 * `index.html` types none, the Vite config or a module it imports calls `documentAttributes`, and the
 * built `<html>` start tag carries the expected theme and density.
 *
 * @param sources - The app's files outside `node_modules` and `dist`.
 * @param builtHtml - The built `index.html`, or `undefined` when the build wrote none.
 * @param expected - The theme and density the task asks for.
 * @returns The check's result.
 */
export function checkDocumentAttributesAtBuild(
  sources: readonly SourceFile[],
  builtHtml: string | undefined,
  expected: ExpectedDocument
): CheckResult {
  const name = "`documentAttributes` writes the `<html>` attributes at build time";
  const problems: string[] = [];
  const typed = handTypedAttributes(sources);
  if (typed.length > 0) problems.push(`the source index.html types ${typed.join(", ")} by hand`);
  const config = BUILD_CONFIGS.find((path) => sources.some((file) => file.path === path));
  if (config === undefined) problems.push("the app has no Vite config");
  else {
    const reached = filesReachedFrom(sources, [config]);
    const callers = scripts(sources.filter((file) => reached.has(file.path))).filter(
      (script) => script.callsDocumentAttributes
    );
    if (callers.length === 0)
      problems.push(`neither ${config} nor a module it imports calls documentAttributes`);
  }
  const built = checkDocument(builtHtml, expected);
  if (!built.passed) problems.push(`the built <html>: ${built.detail}`);
  return problems.length === 0
    ? { name, passed: true, detail: `${config ?? ""} stamps ${built.detail}` }
    : { name, passed: false, detail: problems.join("; ") };
}

const SCRIPT_ELEMENT = /<script\b(?<attributes>[^>]*)>(?<body>[\s\S]*?)<\/script\s*>/giu;
const MODULE_TYPE = /\btype\s*=\s*["']?module\b/iu;
const SOURCE_ATTRIBUTE = /\bsrc\s*=/iu;
const TYPE_ATTRIBUTE = /\btype\s*=\s*["']?(?<type>[^"'\s>]*)/iu;
const CLASSIC_TYPES = new Set(["", "text/javascript", "application/javascript"]);

/**
 * Whether the color scheme bootstrap runs before the module entry: the built `index.html` holds, before
 * its first module script, an inline classic script whose text contains the installed package's
 * bootstrap function.
 *
 * @param builtHtml - The built `index.html`, or `undefined` when the build wrote none.
 * @param bootstrapFunction - The function `colorSchemeScriptSource` of the installed package wraps,
 *   as its source text, or `undefined` when the package is not installed.
 * @returns The check's result.
 */
export function checkBootstrapBeforeEntry(
  builtHtml: string | undefined,
  bootstrapFunction: string | undefined
): CheckResult {
  const name = "The color scheme bootstrap runs before the module entry";
  if (builtHtml === undefined) return { name, passed: false, detail: "no built index.html" };
  if (bootstrapFunction === undefined)
    return { name, passed: false, detail: "Fuse is not installed, so there is no bootstrap to look for" };
  const elements = [...builtHtml.replace(HTML_COMMENT, " ").matchAll(SCRIPT_ELEMENT)].map((match) => ({
    attributes: match.groups?.attributes ?? "",
    body: match.groups?.body ?? "",
  }));
  const entry = elements.findIndex((element) => MODULE_TYPE.test(element.attributes));
  if (entry === -1) return { name, passed: false, detail: "the built page has no module script" };
  const isBootstrap = (element: { readonly attributes: string; readonly body: string }) =>
    !SOURCE_ATTRIBUTE.test(element.attributes) &&
    CLASSIC_TYPES.has((TYPE_ATTRIBUTE.exec(element.attributes)?.groups?.type ?? "").toLowerCase()) &&
    element.body.includes(bootstrapFunction);
  if (elements.slice(0, entry).some(isBootstrap))
    return { name, passed: true, detail: "inline, before the entry" };
  return {
    name,
    passed: false,
    detail: elements.slice(entry).some(isBootstrap)
      ? "the bootstrap comes after the module entry"
      : "the built page has no inline bootstrap",
  };
}

/**
 * The function inside the text `colorSchemeScriptSource` returns, which calls it with the options:
 * `(<function>)(<arguments>)`. It is the same whatever the options, so it identifies the bootstrap.
 *
 * @param source - What `colorSchemeScriptSource()` returned.
 * @returns The function's source text, or `undefined` when the text has another shape.
 */
export function bootstrapFunctionOf(source: string): string | undefined {
  const end = source.lastIndexOf(")(");
  return source.startsWith("(") && end > 1 ? source.slice(1, end) : undefined;
}
