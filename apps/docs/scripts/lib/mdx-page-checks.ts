/**
 * The lint rules that a `page.mdx` would break if it were a `page.tsx`.
 *
 * oxlint reads no MDX, so a docs page written as `page.mdx` misses every rule that
 * `oxlint.config.ts` sets for `apps/docs/src`. This module checks the rules that can fire on what an
 * MDX page holds, which is its imports and the elements it renders. It parses the page with the
 * grammar the site compiles it with, so an import or an element shown in a code fence is code, not
 * part of the page.
 *
 * - An import binding the page never uses fails, as `no-unused-vars` fails it.
 * - An import of `packages/fuse/src` fails, as `APP_DEEP_IMPORT` in `oxlint.config.ts` fails it.
 *   A relative specifier is resolved from the page's own folder first, as `fuse/restricted-imports`
 *   resolves it.
 * - An import of the library Sidebar fails outside the Sidebar page, as `DOCS_CHROME_SIDEBAR`
 *   fails it.
 * - A `className` or `style` on any element fails. This rule is stricter than lint, whose class rules
 *   (`elmera/no-primitive-colors`, `shadcn/no-restyle`, `shadcn/no-unknown-classes`,
 *   `fuse/surface-muted-foreground`) allow a role-token class. A page has no use for one: it leaves
 *   styling to the TSX components it renders, where those rules apply, and no page styles an element.
 *
 * The routes axe sweep covers the accessibility rules, and the catalog check covers links.
 */

import type { Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import path from "node:path";

import { MDX_GRAMMAR } from "./prose-page.ts";

/** A page that may import the library Sidebar, by the folder its `page.mdx` sits in. */
const SIDEBAR_PAGE_DIR = "apps/docs/src/app/(docs)/components/sidebar";

/** A resolved specifier that reaches the library's source, as `APP_DEEP_IMPORT` matches it. */
const FUSE_SOURCE = /(?:^|\/)packages\/fuse\/src(?:\/|$)/u;

/** A name an expression or statement may use. Strings and comments count too, so a check never fails a page that uses the name. */
const IDENTIFIER = /[A-Za-z_$][\w$]*/gu;

/** The attributes that style an element. */
const STYLE_ATTRIBUTES: ReadonlySet<string> = new Set(["className", "style"]);

/** One binding an import declares. */
type ImportBinding = {
  /** The name the page uses for it. */
  readonly local: string;
  /** The export it names, or `null` for a default or namespace import. */
  readonly imported: string | null;
};

/** One import declaration of the page. */
type PageImport = {
  /** The line the declaration starts on. */
  readonly line: number;
  /** The specifier as written. */
  readonly specifier: string;
  readonly bindings: readonly ImportBinding[];
};

/** What a walk over the page collects. */
type PageFacts = {
  readonly imports: PageImport[];
  /** Every name the page may use outside its import declarations. */
  readonly used: Set<string>;
  /** The problems found while walking, each with the line it is on. */
  readonly problems: Problem[];
};

/** One problem and the line it is on, which orders the problems of a page. */
type Problem = { readonly line: number; readonly text: string };

/**
 * The problems of one `page.mdx`, each naming the file, the line and the rule it breaks.
 *
 * @param source - The text of the page.
 * @param file - The page's repo-relative path, such as `apps/docs/src/app/(docs)/quick-start/page.mdx`.
 * @returns The problems in page order, or none when the page passes.
 */
export function mdxPageProblems(source: string, file: string): readonly string[] {
  let root;
  try {
    root = fromMarkdown(blankFrontmatter(source), MDX_GRAMMAR);
  } catch (error) {
    return [`${file}: it is not valid MDX: ${error instanceof Error ? error.message : String(error)}`];
  }
  const facts: PageFacts = { imports: [], used: new Set(), problems: [] };
  walk(root, file, facts);
  for (const declaration of facts.imports) {
    facts.problems.push(...importProblems(declaration, file, facts.used));
  }
  return facts.problems.toSorted((left, right) => left.line - right.line).map((problem) => problem.text);
}

/**
 * The page with its YAML frontmatter, if it opens with one, blanked to spaces. `remark-frontmatter`
 * claims the block when the site compiles the page. The checks read no frontmatter, and blanking it
 * keeps every line number.
 */
function blankFrontmatter(source: string): string {
  return source.replace(/^---\n[\s\S]*?\n---(?=\n|$)/u, (block) => block.replace(/[^\n]/gu, " "));
}

function walk(node: Nodes, file: string, facts: PageFacts): void {
  switch (node.type) {
    case "mdxjsEsm":
      readEsm(node.value, node.data?.estree?.body ?? [], node.position?.start.offset ?? 0, facts);
      break;
    case "mdxFlowExpression":
    case "mdxTextExpression":
      addNames(facts.used, node.value);
      break;
    case "mdxJsxFlowElement":
    case "mdxJsxTextElement": {
      const name = node.name ?? "";
      facts.used.add(name.split(".")[0] ?? name);
      for (const attribute of node.attributes) {
        if (attribute.type === "mdxJsxExpressionAttribute") {
          addNames(facts.used, attribute.value);
          continue;
        }
        if (STYLE_ATTRIBUTES.has(attribute.name)) {
          const line = node.position?.start.line ?? 0;
          facts.problems.push({
            line,
            text: `${file}: line ${String(line)} gives <${name}> a ${attribute.name}; a page.mdx writes no styling, so style the TSX component it renders`,
          });
        }
        const { value } = attribute;
        if (value === null || value === undefined) continue;
        // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an MDX attribute's value is a string or an expression node
        addNames(facts.used, typeof value === "string" ? "" : value.value);
      }
      break;
    }
    default:
      break;
  }
  if ("children" in node) for (const child of node.children) walk(child, file, facts);
}

/** The statements of an ESM block, as the MDX grammar's `estree` gives them. */
type EsmStatements = NonNullable<NonNullable<Extract<Nodes, { type: "mdxjsEsm" }>["data"]>["estree"]>["body"];

/**
 * Records an ESM block's imports, and the names its other statements use. Offsets in the
 * statements count from the start of the page, and `blockStart` is where the block starts.
 */
function readEsm(text: string, statements: EsmStatements, blockStart: number, facts: PageFacts): void {
  for (const statement of statements) {
    const [start, end] = statement.range ?? [blockStart, blockStart + text.length];
    if (statement.type !== "ImportDeclaration") {
      addNames(facts.used, text.slice(start - blockStart, end - blockStart));
      continue;
    }
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an import's source literal holds a string
    const specifier = typeof statement.source.value === "string" ? statement.source.value : "";
    facts.imports.push({
      line: statement.loc?.start.line ?? 0,
      specifier,
      bindings: statement.specifiers.map((binding) => ({
        local: binding.local.name,
        imported:
          binding.type !== "ImportSpecifier"
            ? null
            : binding.imported.type === "Identifier"
              ? binding.imported.name
              : String(binding.imported.value),
      })),
    });
  }
}

function addNames(used: Set<string>, text: string): void {
  for (const [name] of text.matchAll(IDENTIFIER)) used.add(name);
}

/** The problems of one import declaration: a binding the page never uses, or a module it may not import. */
function importProblems(
  declaration: PageImport,
  file: string,
  used: ReadonlySet<string>
): readonly Problem[] {
  const { line } = declaration;
  const at = `${file}: line ${String(line)}`;
  const problems: Problem[] = [];
  for (const binding of declaration.bindings) {
    if (!used.has(binding.local)) {
      problems.push({ line, text: `${at} imports ${binding.local}, which the page never uses` });
    }
  }
  const resolved = declaration.specifier.startsWith(".")
    ? path.posix.join(path.posix.dirname(file), declaration.specifier)
    : declaration.specifier;
  if (FUSE_SOURCE.test(resolved)) {
    problems.push({
      line,
      text: `${at} imports ${declaration.specifier}; a docs page consumes @elmeragroup/fuse through its package exports, never packages/fuse/src`,
    });
  }
  const sidebar =
    declaration.specifier === "@elmeragroup/fuse/sidebar" ||
    (declaration.specifier === "@elmeragroup/fuse" &&
      declaration.bindings.some((binding) => binding.imported === "Sidebar"));
  if (sidebar && path.posix.dirname(file) !== SIDEBAR_PAGE_DIR) {
    problems.push({
      line,
      text: `${at} imports the library Sidebar, which only the Sidebar page demonstrates`,
    });
  }
  return problems;
}
