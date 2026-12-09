/**
 * What an MDX file under `apps/docs/src` may hold, stated as an allowlist.
 *
 * oxlint reads no MDX, and MDX allows any JavaScript, so a check that looked for the forms lint would
 * reject would have to rewrite lint by hand. This module turns it around: a page is prose, headings,
 * fences and a few elements, so it names each node, statement, element and attribute form a page may
 * write and fails on everything else, a node type the parser adds later included. The code the lint
 * rules guard against then cannot be written in a page at all.
 *
 * It parses each file with the grammar the site compiles it with, so an import or an element shown in
 * a code fence is part of the fence, not of the page.
 */

import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import type { Nodes, Root } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import path from "node:path";
import { parseSync } from "oxc-parser";

import { DEMOS_FOLDER } from "../../src/lib/demo-source.ts";
import { DO_AND_DONT_ELEMENT } from "../../src/lib/do-and-dont.ts";
import { guidanceAt, routeFile } from "../../src/lib/page-routes.ts";
import type { RouteFile } from "../../src/lib/page-routes.ts";
import { COMPONENTS_PREFIX } from "../../src/lib/pages.ts";
import { pairContents } from "./do-and-dont-pairs.ts";
import { listFolder, readText } from "./file-reads.ts";
import { MDX_GRAMMAR } from "./markdown-grammar.ts";
import { normalizedPageText, splitFrontmatter } from "./page-frontmatter.ts";

/** How a diagnostic names a file: its path from the repo root. */
const DOCS_SRC = "apps/docs/src";

/** The subtree whose files may import the library Sidebar, relative to `apps/docs/src`. */
const SIDEBAR_SUBTREE = "app/(docs)/components/sidebar/";

/** The docs app's components, which a page may import from, relative to `apps/docs/src`. */
const DOCS_COMPONENTS = "components/";

/** The one docs module outside `components/` a page imports, for its `componentMetadata` call. */
const COMPONENT_PAGE_MODULE = "lib/component-page";

/** The module of `pageMetadata`, relative to `apps/docs/src`. */
const DOCS_PAGE_MODULE = "components/docs-page";

/** The functions a metadata export may call, by exported name, with the module each lives in. */
const METADATA_FUNCTIONS: ReadonlyMap<string, string> = new Map([
  ["pageMetadata", DOCS_PAGE_MODULE],
  ["guidelineMetadata", DOCS_PAGE_MODULE],
  ["patternMetadata", DOCS_PAGE_MODULE],
  ["componentMetadata", COMPONENT_PAGE_MODULE],
]);

/** A resolved specifier that reaches the library's source, as `APP_DEEP_IMPORT` matches it. */
const FUSE_SOURCE = /(?:^|\/)packages\/fuse\/src(?:\/|$)/u;

/**
 * The extensions an extensionless relative import resolves to, in the order TypeScript's bundler
 * resolution tries them.
 */
const RESOLVED_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx"];

/**
 * The TypeScript sources a JavaScript extension written on an import also names, as TypeScript
 * resolves `./demo.js` to `demo.ts` or `demo.tsx` when no `demo.js` exists.
 */
const TYPESCRIPT_SOURCES: ReadonlyMap<string, readonly string[]> = new Map([
  [".js", [".ts", ".tsx"]],
  [".jsx", [".tsx"]],
  [".mjs", [".mts"]],
  [".cjs", [".cts"]],
]);

/** The script extension an author may write on a relative import. */
const SCRIPT_EXTENSION = /\.[cm]?[jt]sx?$/u;

/**
 * Where a page's data elements and any other styled or computed content live, as the diagnostics
 * name it: `page-data.tsx` for a server element, and a module of its own for one that is a client
 * component or renders one, so a page loads only the client code it renders.
 */
const DATA_ELEMENT_HOME =
  "src/components/page-data.tsx, or a module of its own in src/components for one that is a client component or renders one";

/** The host elements a page may write: the anchored headings, which carry nothing but an `id`. */
const HOST_ELEMENTS: ReadonlySet<string> = new Set(["h2", "h3"]);

/** The attributes that style an element, lowercased, since an HTML attribute name ignores case. */
const STYLE_ATTRIBUTES: ReadonlySet<string> = new Set(["class", "classname", "style"]);

/**
 * The markdown nodes a page may hold besides the MDX ones, which the walk reads itself. They are
 * what pages write, plus the plain prose forms an author reaches for: emphasis, strikethrough,
 * images, quotes, rules and line breaks. A GitHub table holds authored prose, which the twin prints
 * as written; library data still prints through a data element. Reference links, link definitions
 * and footnotes are left out, because a page writes every link inline.
 */
const MARKDOWN_NODES: ReadonlySet<string> = new Set([
  "root",
  "paragraph",
  "text",
  "emphasis",
  "strong",
  "delete",
  "inlineCode",
  "code",
  "list",
  "listItem",
  "link",
  "image",
  "blockquote",
  "thematicBreak",
  "break",
  "heading",
  "table",
  "tableRow",
  "tableCell",
]);

/** A name the MDX compiler reads as a JavaScript identifier. */
const IDENTIFIER = /^[$_\p{ID_Start}][$‌‍\p{ID_Continue}]*$/u;

/**
 * The US form of each UK spelling page prose may not use, by the whole word in lowercase. A word
 * missing from the list passes, so "Greyhound", "discoloured" and the US "cancellation" are left
 * alone.
 */
const US_SPELLINGS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    colour: "color",
    colours: "colors",
    coloured: "colored",
    colouring: "coloring",
    colourful: "colorful",
    colourless: "colorless",
    colourable: "colorable",
    behaviour: "behavior",
    behaviours: "behaviors",
    behavioural: "behavioral",
    neighbour: "neighbor",
    neighbours: "neighbors",
    neighbouring: "neighboring",
    neighbourhood: "neighborhood",
    favour: "favor",
    favours: "favors",
    favoured: "favored",
    favouring: "favoring",
    favourite: "favorite",
    favourites: "favorites",
    favourable: "favorable",
    grey: "gray",
    greys: "grays",
    greyed: "grayed",
    greyer: "grayer",
    greyest: "grayest",
    greying: "graying",
    greyish: "grayish",
    greyscale: "grayscale",
    licence: "license",
    licences: "licenses",
    centre: "center",
    centres: "centers",
    centred: "centered",
    centring: "centering",
    cancelled: "canceled",
    cancelling: "canceling",
    labelled: "labeled",
    labelling: "labeling",
  })
);

/**
 * A word as the spelling check reads it. Digits and underscores belong to the word, so an
 * identifier such as `grey_600` is one word that is not on the list. A hyphen ends a word, so the
 * "centre" of "off-centre" is checked.
 */
const WORD = /[\p{L}\p{N}_]+/gu;

/** The US form written in the case of the UK word: all capitals, a capital first letter, or lowercase. */
function inCaseOf(written: string, us: string): string {
  if (written === written.toUpperCase()) return us.toUpperCase();
  return /^\p{Lu}/u.test(written) ? `${us.charAt(0).toUpperCase()}${us.slice(1)}` : us;
}

/** Each UK spelling in a prose text node, at the line it sits on, with its US form. */
function ukSpellings(
  value: string,
  firstLine: number
): ReadonlyArray<{ readonly line: number; readonly written: string; readonly us: string }> {
  return Array.from(value.matchAll(WORD)).flatMap((match) => {
    const [written] = match;
    const us = US_SPELLINGS.get(written.toLowerCase());
    if (us === undefined) return [];
    const line = firstLine + (value.slice(0, match.index).match(/\n/gu)?.length ?? 0);
    return [{ line, written, us: inCaseOf(written, us) }];
  });
}

/**
 * Whether a link is a bare URL that GFM turned into a link, such as `https://example.com/colour`.
 * Its text is its destination, which the spelling check must leave alone. A written label, as in
 * `[Grey](/grey)`, starts one character after its link, past the `[`. GFM gives a bare URL's text
 * the link's own start, or no position at all.
 */
function isBareUrl(node: Extract<Nodes, { type: "link" }>): boolean {
  const [only, ...rest] = node.children;
  if (only?.type !== "text" || rest.length > 0) return false;
  const label = only.position?.start.offset;
  return label === undefined || label === node.position?.start.offset;
}

/** The one export a page writes. */
const METADATA_EXPORT = "metadata";

/** An ESM block or an expression as the MDX grammar parses it, an `estree` program. */
type Program = NonNullable<NonNullable<Extract<Nodes, { type: "mdxjsEsm" }>["data"]>["estree"]>;

/** What a file may import and render without an import. */
export type MdxContext = {
  /** The specifiers of the library's package entries, such as `@elmeragroup/fuse/button`. */
  readonly fuseEntries: ReadonlySet<string>;
  /** The component names `apps/docs/mdx-components.tsx` registers, such as `Demo`. */
  readonly registered: ReadonlySet<string>;
};

/** One binding an import declares. */
type ImportedBinding = {
  readonly line: number;
  /** The name the module exports it under, or `default`. */
  readonly imported: string;
  /**
   * The module: a bare specifier as written, a relative import of the page's `demos/` folder as the
   * file it resolves to there, extension included, and any other relative import relative to
   * `apps/docs/src` without its script extension.
   */
  readonly module: string;
};

/** What a walk over one file collects. */
type FileFacts = {
  /** The bindings the file's imports declare, by local name. */
  readonly imports: Map<string, ImportedBinding>;
  /** The names the file uses as a JSX tag or as its metadata call. */
  readonly used: Set<string>;
  /** The root name of each component tag, with its line, to look up once every import is read. */
  readonly tags: Array<{ readonly root: string; readonly name: string; readonly line: number }>;
  readonly problems: Problem[];
  /** The function each metadata export calls, with its string argument when it passes one, and the line of its export. */
  readonly metadataCalls: Array<{
    readonly callee: string;
    readonly argument: string | null;
    readonly line: number;
  }>;
  /** Each `<Demo>` or `<DefaultDemo>`: the file it names and the root of each component it renders. */
  readonly demos: Array<{
    readonly file: string;
    readonly renders: readonly string[];
    readonly line: number;
  }>;
};

/** One problem: where it is, which rule it breaks, what is wrong and what to do instead. */
type Problem = { readonly line: number; readonly rule: string; readonly text: string };

/** One MDX file to check. */
export type MdxFile = {
  /** The file's text. */
  readonly source: string;
  /** The file's path relative to `apps/docs/src`, with `/` separators, such as `app/(docs)/quick-start/page.mdx`. */
  readonly file: string;
  /** The names of the files in the `demos/` folder beside it, such as `widget-sizes.tsx`. */
  readonly demoFiles: ReadonlySet<string>;
};

/** The spreads the provider's object may hold: each adds only host element overrides, such as `h2`. */
const HOST_ELEMENT_SPREADS: ReadonlySet<string> = new Set(["MDX_HEADINGS"]);

/**
 * The names `useMDXComponents` registers, read from the object literal it returns: each key written
 * as a name or as a string, such as `Demo`, `"Demo"` or `["Demo"]`. It throws on a member it cannot
 * read, because a component it missed would be reported as unregistered on every page that renders it.
 *
 * @param source - The text of `apps/docs/mdx-components.tsx`.
 * @param label - That file's repository path, which names it in an error and tells the parser its syntax.
 * @returns The registered names, host element overrides such as `a` among them.
 * @throws When no `useMDXComponents` returns an object literal, a key is computed from anything but
 *   a string, or a spread is not one of the host element overrides.
 */
export function mdxProviderComponents(source: string, label: string): ReadonlySet<string> {
  const { program } = parseSync(label, source);
  for (const statement of program.body) {
    const declaration = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (declaration?.type !== "FunctionDeclaration" || declaration.id?.name !== "useMDXComponents") continue;
    for (const inner of declaration.body?.body ?? []) {
      if (inner.type !== "ReturnStatement" || inner.argument?.type !== "ObjectExpression") continue;
      return new Set(
        inner.argument.properties.flatMap((property) => {
          if (property.type === "SpreadElement") {
            const { argument } = property;
            if (argument.type === "Identifier" && HOST_ELEMENT_SPREADS.has(argument.name)) return [];
            throw new Error(
              `${label} spreads ${source.slice(argument.start, argument.end)} into the object useMDXComponents returns; write each component as its own property, so the MDX check can read its name`
            );
          }
          const { key } = property;
          if (key.type === "Identifier" && !property.computed) return [key.name];
          // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: a key literal holds a string, a number or a bigint
          if (key.type === "Literal" && typeof key.value === "string") return [key.value];
          throw new Error(
            `${label} computes the key ${source.slice(key.start, key.end)} in the object useMDXComponents returns; write the key as a name or a string, so the MDX check can read it`
          );
        })
      );
    }
  }
  throw new Error(`${label} has no useMDXComponents that returns an object literal`);
}

/**
 * Every MDX file under a docs source tree, skipping the generated tree, with its text. A file
 * another reader already read, such as a guidance page, keeps the text that reader holds, so each
 * file is read once.
 *
 * @param srcDir - The docs app's `src` folder.
 * @param read - The text of each file already read, by absolute path.
 * @returns The files in path order, or the first folder or file that could not be read.
 */
export const readMdxFiles = Effect.fnUntraced(function* (srcDir: string, read: ReadonlyMap<string, string>) {
  const entries = (yield* listFolder(srcDir, "recursive")).filter((entry) => entry.isFile());
  const demos = new Map<string, Set<string>>();
  for (const entry of entries) {
    if (path.basename(entry.parentPath) !== DEMOS_FOLDER) continue;
    const names = demos.get(entry.parentPath) ?? new Set();
    demos.set(entry.parentPath, names.add(entry.name));
  }
  const files = entries
    .filter((entry) => entry.name.endsWith(".mdx"))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .map((absolute) => ({ absolute, file: path.relative(srcDir, absolute).split(path.sep).join("/") }))
    .filter(({ file }) => !file.split("/").includes("generated"))
    .toSorted((left, right) => (left.file < right.file ? -1 : Number(left.file > right.file)));
  const sources: MdxFile[] = [];
  for (const { absolute, file } of files) {
    sources.push({
      source: read.get(absolute) ?? (yield* readText(absolute)),
      file,
      demoFiles: demos.get(path.join(path.dirname(absolute), DEMOS_FOLDER)) ?? new Set(),
    });
  }
  return sources;
});

/**
 * Checks MDX files.
 *
 * @param files - The files to check, from {@link readMdxFiles}.
 * @param context - The library's entries and the components the MDX provider registers.
 * @returns Every problem of every file, in file order, or none when all pass.
 */
export function mdxSourceProblems(files: readonly MdxFile[], context: MdxContext): readonly string[] {
  return files.flatMap((file) => mdxFileProblems(file, context));
}

/**
 * The problems of one MDX file, each naming the file, the line, the rule and what to do instead.
 *
 * @param page - The file's text and its path relative to `apps/docs/src`.
 * @param context - The library's entries and the components the MDX provider registers.
 * @returns The problems in line order, or none when the file passes.
 */
export function mdxFileProblems(page: MdxFile, context: MdxContext): readonly string[] {
  const label = `${DOCS_SRC}/${page.file}`;
  const parsed = parseFile(page.source);
  if (parsed._tag === "Unparsable") return [`${label}:${String(parsed.line)} [mdx] ${parsed.reason}`];
  const facts: FileFacts = {
    imports: new Map(),
    used: new Set(),
    tags: [],
    problems: [],
    metadataCalls: [],
    demos: [],
  };
  walk(parsed.root, page, context, facts);
  for (const { root, name, line } of facts.tags) {
    if (!facts.imports.has(root) && !context.registered.has(root)) {
      facts.problems.push({
        line,
        rule: "element",
        text: `writes <${name}>, but the file does not import ${root} and apps/docs/mdx-components.tsx does not register it; import it`,
      });
    }
  }
  for (const [binding, { line }] of facts.imports) {
    if (!facts.used.has(binding)) {
      facts.problems.push({
        line,
        rule: "unused-import",
        text: `imports ${binding} and never uses it as an element or its metadata call; delete the import`,
      });
    }
  }
  for (const demo of facts.demos) {
    const problem = demoSourceProblem(demo, page.file, facts.imports);
    if (problem !== null) facts.problems.push({ line: demo.line, rule: "demo-file", text: problem });
  }
  const route = appRoute(page.file);
  facts.problems.push(...pairingProblems(parsed.root, (route?.guidance ?? null) !== null));
  for (const { callee, argument, line } of facts.metadataCalls) {
    const binding = facts.imports.get(callee);
    if (binding === undefined || METADATA_FUNCTIONS.get(binding.imported) !== binding.module) {
      facts.problems.push({
        line,
        rule: "metadata",
        text: `calls ${callee}; the metadata export calls pageMetadata, guidelineMetadata or patternMetadata from src/components/docs-page, or componentMetadata from src/lib/component-page`,
      });
      continue;
    }
    if (argument === null || route === null) continue;
    const mismatch = metadataRouteMismatch({ callee, fn: binding.imported, argument }, route);
    if (mismatch !== null) facts.problems.push({ line, rule: "metadata-href", text: mismatch });
  }
  const guidance = route?.guidance ? expectedMetadata(route.href) : null;
  if (guidance !== null && facts.metadataCalls.length === 0) {
    facts.problems.push({
      line: 1,
      rule: "metadata",
      text: `exports no metadata; a guidance page writes export const metadata = ${guidance.fn}("${guidance.argument}"), imported from src/${guidance.module}, which gives it its title, card and markdown alternate`,
    });
  }
  return facts.problems
    .toSorted((left, right) => left.line - right.line)
    .map((problem) => `${label}:${String(problem.line)} [${problem.rule}] ${problem.text}`);
}

/**
 * The problems of each `<DoAndDont>` in a file. It pairs a comparison demo with its list, so it stands
 * on a guidance page only, and holds what `pairContents` reads.
 */
function pairingProblems(root: Root, guidance: boolean): readonly Problem[] {
  const problems: Problem[] = [];
  const visit = (node: Nodes): void => {
    if (node.type === "mdxJsxFlowElement" && node.name === DO_AND_DONT_ELEMENT) {
      const line = node.position?.start.line ?? 0;
      if (!guidance) {
        problems.push({
          line,
          rule: "do-and-dont",
          text: `writes <${DO_AND_DONT_ELEMENT}> on a page that is no guidance page; only a Guidelines or pattern page pairs a comparison demo with its list`,
        });
      }
      const contents = pairContents(node);
      if (Result.isFailure(contents)) problems.push({ line, rule: "do-and-dont", text: contents.failure });
    }
    if ("children" in node) for (const child of node.children) visit(child);
  };
  visit(root);
  return problems;
}

/** The route folder of every app page: `app/` at the top of `apps/docs/src`. */
const APP_DIR = "app/";

/**
 * The route a file renders at, by `routeFile` (`src/lib/page-routes.ts`), the one classifier the
 * route inventory also calls, or `null` for a file that is no route or sits in a private `_folder`.
 * A page under a parallel-route slot renders at its parent's URL and is never a guidance page.
 */
function appRoute(file: string): RouteFile | null {
  return file.startsWith(APP_DIR) ? routeFile(file.slice(APP_DIR.length)) : null;
}

/** The metadata function a page calls, its argument, and the module it imports the function from. */
type ExpectedMetadata = {
  readonly fn: string;
  readonly argument: string;
  readonly module: string;
};

/**
 * The metadata call a route's page makes: `componentMetadata` with its slug on a component page,
 * `guidelineMetadata` with its component's slug on a Guidelines page, `patternMetadata` with its
 * slug on a pattern page, since `pageMetadata` throws for a route outside the static page manifest,
 * and `pageMetadata` with its href on any other page.
 */
function expectedMetadata(route: string): ExpectedMetadata {
  const guidance = guidanceAt(route);
  if (guidance?.kind === "guidelines")
    return { fn: "guidelineMetadata", argument: guidance.component, module: DOCS_PAGE_MODULE };
  if (guidance?.kind === "pattern")
    return { fn: "patternMetadata", argument: guidance.slug, module: DOCS_PAGE_MODULE };
  const slug = route.startsWith(COMPONENTS_PREFIX) ? route.slice(COMPONENTS_PREFIX.length) : "";
  return slug === "" || slug.includes("/")
    ? { fn: "pageMetadata", argument: route, module: DOCS_PAGE_MODULE }
    : { fn: "componentMetadata", argument: slug, module: COMPONENT_PAGE_MODULE };
}

/**
 * Why a metadata call names another page than the route that renders it, or `null` when it names
 * its own. A page copied to another folder keeps the old call, and would show the old page's
 * title and card. `callee` is the call's local name and `fn` the function it imports.
 */
function metadataRouteMismatch(
  { callee, fn, argument }: { readonly callee: string; readonly fn: string; readonly argument: string },
  route: RouteFile
): string | null {
  const expected = expectedMetadata(route.href);
  if (fn === expected.fn && argument === expected.argument) return null;
  const advice =
    fn === expected.fn
      ? `call ${callee}("${expected.argument}")`
      : `call ${expected.fn}("${expected.argument}"), imported from src/${expected.module}`;
  return `calls ${callee}("${argument}") on the ${route.href} page; ${advice}`;
}

/** A file's tree, or why it has none. */
export type ParsedFile =
  | { readonly _tag: "Parsed"; readonly root: Root }
  | { readonly _tag: "Unparsable"; readonly line: number; readonly reason: string };

/**
 * Parses a file as the site compiles it. Its text is normalized as every page reader reads it
 * (`normalizedPageText`), and a file that opens with a `---` fence has its frontmatter split off by the component reader's own `splitFrontmatter`, so a block
 * that reader and `remark-frontmatter` accept is accepted here. The block is blanked to its newlines,
 * so every line number stays the file's own.
 */
export function parseFile(text: string): ParsedFile {
  const source = normalizedPageText(text);
  let body = source;
  if (source.startsWith("---\n")) {
    try {
      const rest = splitFrontmatter(source, "").body;
      body = source.slice(0, source.length - rest.length).replace(/[^\n]/gu, " ") + rest;
    } catch {
      return {
        _tag: "Unparsable",
        line: 1,
        reason: "opens a frontmatter block it never closes; close it with a --- line",
      };
    }
  }
  try {
    return { _tag: "Parsed", root: fromMarkdown(body, MDX_GRAMMAR) };
  } catch (error) {
    // The parser throws a `VFileMessage`, which keeps its position in `line` apart from its message.
    const line = error instanceof Error && "line" in error ? error.line : undefined;
    return {
      _tag: "Unparsable",
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- third-party I/O: a parser error's line is a number, or absent on an error with no position
      line: typeof line === "number" ? line : 1,
      reason: `is not valid MDX: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/** The text a node shows: its own value, or its children's text joined. */
function textOf(node: Nodes): string {
  if ("value" in node && (node.type === "text" || node.type === "inlineCode")) return node.value;
  return "children" in node ? node.children.map((child) => textOf(child)).join("") : "";
}

function walk(node: Nodes, page: MdxFile, context: MdxContext, facts: FileFacts, parentLine = 0): void {
  // GFM gives the text it splits around a bare URL no position, so that text reports its parent's line.
  const line = node.position?.start.line ?? parentLine;
  const fail = (rule: string, text: string): void => {
    facts.problems.push({ line, rule, text });
  };
  switch (node.type) {
    case "mdxjsEsm":
      readEsm(node.data?.estree, page, context, facts);
      break;
    case "mdxFlowExpression":
    case "mdxTextExpression":
      if ((node.data?.estree?.body.length ?? 1) !== 0) {
        fail(
          "body-expression",
          `writes the expression {${node.value.trim()}}; a page's braces hold only a comment, so compute the content in a component in ${DATA_ELEMENT_HOME}`
        );
      }
      break;
    case "mdxJsxFlowElement":
    case "mdxJsxTextElement":
      readElement(node, fail, facts);
      readDemoElement(node, facts);
      break;
    case "heading":
      if (textOf(node).trim() === "")
        fail("heading-text", "writes a heading with no text; give it text or delete it");
      break;
    case "link":
      if (node.url === "#") fail("link-href", "links to # alone; link to the heading's id, such as #install");
      // A bare URL's text is its destination, not prose.
      if (isBareUrl(node)) return;
      break;
    case "text":
      for (const { line: at, written, us } of ukSpellings(node.value, line)) {
        facts.problems.push({
          line: at,
          rule: "us-spelling",
          text: `writes "${written}", a UK spelling; use the US spelling "${us}"`,
        });
      }
      break;
    default:
      if (!MARKDOWN_NODES.has(node.type)) {
        fail(
          "markdown",
          `holds a markdown ${node.type}, which a page may not hold; write prose, lists, fences and inline links`
        );
      }
      break;
  }
  if ("children" in node) for (const child of node.children) walk(child, page, context, facts, line);
}

/** The elements that frame a demo and name its source file in their `file` attribute. */
const DEMO_ELEMENTS: ReadonlySet<string> = new Set(["Demo", "DefaultDemo"]);

/**
 * Records a `<Demo>` or `<DefaultDemo>` that names its file as a string: the file, and the root
 * binding of each component element inside it.
 */
function readDemoElement(
  node: Extract<Nodes, { type: "mdxJsxFlowElement" | "mdxJsxTextElement" }>,
  facts: FileFacts
): void {
  if (!DEMO_ELEMENTS.has(node.name ?? "")) return;
  const file = node.attributes.find(
    (attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "file"
  )?.value;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an MDX attribute's value is absent, a string or an expression node
  if (typeof file !== "string") return;
  const renders: string[] = [];
  const visit = (child: Nodes): void => {
    if ((child.type === "mdxJsxFlowElement" || child.type === "mdxJsxTextElement") && child.name !== null) {
      renders.push(child.name.split(".")[0] ?? child.name);
    }
    if ("children" in child) for (const grandchild of child.children) visit(grandchild);
  };
  for (const child of node.children) visit(child);
  facts.demos.push({ file, renders, line: node.position?.start.line ?? 0 });
}

/**
 * Why a demo's frame shows another file's source than the one its stage renders, or `null` when the
 * two agree. The frame reads `file` from the `demos/` folder beside the page, so each component
 * the demo renders must come from that file, extension included, whatever form its import takes.
 */
function demoSourceProblem(
  { file, renders }: FileFacts["demos"][number],
  page: string,
  imports: ReadonlyMap<string, ImportedBinding>
): string | null {
  const expected = path.posix.join(path.posix.dirname(page), DEMOS_FOLDER, file);
  const modules = [...new Set(renders.map((root) => imports.get(root)?.module ?? `<${root}>`))];
  if (modules.length === 1 && modules[0] === expected) return null;
  const rendered = modules.length === 0 ? "nothing" : modules.join(", ");
  return `names the demo file ${file}, but renders ${rendered}; render the component ${file} exports, or name the file it comes from`;
}

/**
 * One JSX element: its name, its attributes and, for a heading, its text. A name is read as the MDX
 * compiler reads it: a member name such as `Card.Root` is its root binding's part, an identifier
 * that does not start with a lowercase letter is a component, and any other name is an HTML element.
 */
function readElement(
  node: Extract<Nodes, { type: "mdxJsxFlowElement" | "mdxJsxTextElement" }>,
  fail: (rule: string, text: string) => void,
  facts: FileFacts
): void {
  const { name } = node;
  if (name === null) {
    fail("element", "writes a fragment <>; write its children without it");
    return;
  }
  const root = name.includes(".") ? (name.split(".")[0] ?? name) : name;
  const component = name.includes(".") || (IDENTIFIER.test(name) && !/^[a-z]/u.test(name));
  if (component) {
    facts.used.add(root);
    facts.tags.push({ root, name, line: node.position?.start.line ?? 0 });
  } else if (!HOST_ELEMENTS.has(name)) {
    fail(
      "element",
      `writes <${name}>; a page writes markdown for prose and <h2 id> or <h3 id> for headings, so move other HTML into a component in ${DATA_ELEMENT_HOME}`
    );
  } else if (textOf(node).trim() === "") {
    fail("heading-text", `writes an <${name}> with no text; give it text or delete it`);
  }
  for (const attribute of node.attributes) {
    if (attribute.type === "mdxJsxExpressionAttribute") {
      fail("jsx-attribute", `spreads {${attribute.value}} into <${name}>; write each attribute by name`);
      continue;
    }
    if (STYLE_ATTRIBUTES.has(attribute.name.toLowerCase())) {
      fail(
        "no-style",
        `gives <${name}> a ${attribute.name}; a page carries no styling, so move the styled element into a component in ${DATA_ELEMENT_HOME}`
      );
      continue;
    }
    const { value } = attribute;
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an MDX attribute's value is absent, a string or an expression node
    if (HOST_ELEMENTS.has(name) && (attribute.name !== "id" || typeof value !== "string")) {
      fail(
        "element",
        `gives <${name}> ${attribute.name}; an anchored heading carries one string id and nothing else`
      );
      continue;
    }
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an MDX attribute's value is absent, a string or an expression node
    if (value === null || value === undefined || typeof value === "string") continue;
    if (!isLiteralValue(value.data?.estree)) {
      fail(
        "jsx-attribute",
        `gives <${name}> ${attribute.name}={${value.value}}; an attribute's braces hold only a number or a boolean, such as level={3}, so compute the value in a component in ${DATA_ELEMENT_HOME}`
      );
    }
  }
}

/** Whether an attribute expression is one number or boolean literal, such as `{3}`. */
function isLiteralValue(program: Program | null | undefined): boolean {
  const [statement, ...rest] = program?.body ?? [];
  if (statement?.type !== "ExpressionStatement" || rest.length !== 0) return false;
  const { expression } = statement;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: a literal's value is a string, number, boolean, null, RegExp or bigint
  return expression.type === "Literal" && ["number", "boolean"].includes(typeof expression.value);
}

/**
 * Reads one ESM block: static imports with named or default bindings from an allowed module, and
 * the one `export const metadata = fn("literal")`. Every other statement fails.
 */
function readEsm(
  program: Program | null | undefined,
  page: MdxFile,
  context: MdxContext,
  facts: FileFacts
): void {
  for (const statement of program?.body ?? []) {
    const line = statement.loc?.start.line ?? 0;
    const fail = (rule: string, text: string): void => {
      facts.problems.push({ line, rule, text });
    };
    if (statement.type === "ImportDeclaration") {
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an import's source literal holds a string
      const specifier = typeof statement.source.value === "string" ? statement.source.value : "";
      const module = resolveImport(specifier, page);
      const problem = importSourceProblem(specifier, module, page.file, context.fuseEntries);
      if (problem !== null) fail(problem.rule, problem.text);
      if (statement.specifiers.length === 0) {
        fail(
          "import-form",
          `imports ${specifier} for its side effect; a page imports only components it renders`
        );
      }
      for (const binding of statement.specifiers) {
        if (binding.type === "ImportNamespaceSpecifier") {
          fail("import-form", `imports * as ${binding.local.name}; import each component by name`);
        }
        const imported =
          binding.type === "ImportNamespaceSpecifier"
            ? "*"
            : binding.type === "ImportDefaultSpecifier"
              ? "default"
              : binding.imported.type === "Identifier"
                ? binding.imported.name
                : String(binding.imported.value);
        // A namespace binding is still a binding, so only its own rule fails a tag or use of it.
        facts.imports.set(binding.local.name, { line, imported, module });
        const sidebar =
          specifier === "@elmeragroup/fuse/sidebar" ||
          (specifier === "@elmeragroup/fuse" && imported === "Sidebar");
        if (sidebar && !page.file.startsWith(SIDEBAR_SUBTREE)) {
          fail(
            "sidebar",
            "imports the library Sidebar, which only the Sidebar page demonstrates; draw the docs chrome with the docs app's own components"
          );
        }
      }
      continue;
    }
    const metadata = metadataExport(statement);
    if (metadata._tag === "Other") {
      fail(
        "esm-statement",
        `writes a statement a page may not hold; a page imports components and exports only its metadata, as export const metadata = pageMetadata("/href"), so move code into a component in ${DATA_ELEMENT_HOME}`
      );
      continue;
    }
    if (facts.metadataCalls.length > 0)
      fail("esm-statement", "exports metadata a second time; keep one metadata export");
    if (metadata._tag === "BadArguments") {
      fail(
        "metadata",
        `passes ${metadata.callee} something other than one string; call it with one, as pageMetadata("/href") or componentMetadata("slug")`
      );
    }
    facts.metadataCalls.push({
      callee: metadata.callee,
      argument: metadata._tag === "Metadata" ? metadata.argument : null,
      line,
    });
    facts.used.add(metadata.callee);
  }
}

/** What one ESM statement other than an import is. */
type MetadataExport =
  | { readonly _tag: "Metadata"; readonly callee: string; readonly argument: string }
  | { readonly _tag: "BadArguments"; readonly callee: string }
  | { readonly _tag: "Other" };

/** Reads `export const metadata = fn(…)`, naming the function it calls and the one string it passes, if it does. */
function metadataExport(statement: Program["body"][number]): MetadataExport {
  const other = { _tag: "Other" } as const;
  if (statement.type !== "ExportNamedDeclaration" || statement.declaration?.type !== "VariableDeclaration")
    return other;
  const { declaration } = statement;
  const [declarator, ...rest] = declaration.declarations;
  if (declaration.kind !== "const" || declarator === undefined || rest.length !== 0) return other;
  const { id, init } = declarator;
  if (id.type !== "Identifier" || id.name !== METADATA_EXPORT) return other;
  if (init?.type !== "CallExpression" || init.callee.type !== "Identifier") return other;
  const callee = init.callee.name;
  const [argument, ...others] = init.arguments;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: a literal's value is a string, number, boolean, null, RegExp or bigint
  if (argument?.type === "Literal" && typeof argument.value === "string" && others.length === 0)
    return { _tag: "Metadata", callee, argument: argument.value };
  return { _tag: "BadArguments", callee };
}

/**
 * Where an import lands: a bare specifier as written, or a relative specifier resolved against the
 * page's folder, relative to `apps/docs/src`. In the page's `demos/` folder it names the file it
 * resolves to on disk, as TypeScript resolves it: the extension written, a TypeScript source for a
 * JavaScript extension when no file has the one written, or the first extension that exists for an
 * extensionless import. An import that names no demo file stays as written. Any other relative
 * import names its module without a script extension, which the folder and metadata rules compare.
 */
function resolveImport(specifier: string, { file, demoFiles }: MdxFile): string {
  if (!specifier.startsWith(".")) return specifier;
  const written = path.posix.join(path.posix.dirname(file), specifier);
  if (path.posix.dirname(written) !== path.posix.join(path.posix.dirname(file), DEMOS_FOLDER)) {
    return written.replace(SCRIPT_EXTENSION, "");
  }
  const name = path.posix.basename(written);
  const extension = SCRIPT_EXTENSION.exec(name)?.[0];
  const stem = extension === undefined ? name : name.slice(0, -extension.length);
  const candidates =
    extension === undefined
      ? RESOLVED_EXTENSIONS.map((candidate) => `${stem}${candidate}`)
      : [name, ...(TYPESCRIPT_SOURCES.get(extension) ?? []).map((candidate) => `${stem}${candidate}`)];
  const found = candidates.find((candidate) => demoFiles.has(candidate));
  return found === undefined ? written : path.posix.join(path.posix.dirname(written), found);
}

/**
 * Why a page may not import a module, or `null` when it may. A page imports from its own folder, the
 * docs app's components, the component-page metadata module and the library's package entries.
 */
function importSourceProblem(
  specifier: string,
  module: string,
  file: string,
  fuseEntries: ReadonlySet<string>
): { readonly rule: string; readonly text: string } | null {
  if (fuseEntries.has(specifier)) return null;
  if (FUSE_SOURCE.test(module)) {
    return {
      rule: "fuse-source",
      text: `imports ${specifier}; a docs page takes @elmeragroup/fuse through its package entries, never packages/fuse/src`,
    };
  }
  if (
    specifier.startsWith(".") &&
    (isUnder(path.posix.dirname(file), module) ||
      module.startsWith(DOCS_COMPONENTS) ||
      module === COMPONENT_PAGE_MODULE)
  ) {
    return null;
  }
  return {
    rule: "import-source",
    text: `imports ${specifier}; a page imports from its own folder, src/components, src/lib/component-page or a package entry of @elmeragroup/fuse`,
  };
}

/** Whether a module sits in a folder or below it, both relative to `apps/docs/src`, where `.` is `src` itself. */
function isUnder(folder: string, module: string): boolean {
  const relative = path.posix.relative(folder, module);
  return relative !== "" && relative !== ".." && !relative.startsWith("../");
}
