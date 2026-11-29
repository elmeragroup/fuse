import * as Result from "effect/Result";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseSync, Visitor } from "oxc-parser";
import type { Expression, ObjectExpression, Program } from "oxc-parser";

import type { BlockRoute } from "../../src/app/(docs)/blocks/app-shell/block-files.ts";
import { APP_SHELL_BLOCK } from "../../src/app/(docs)/blocks/app-shell/block-files.ts";
import type { DocsRouteFile } from "../../src/lib/docs-route-files.ts";

/** The block's configuration, whose page list names each route below the mount point. */
const APP_CONFIG_FILE = "app-config.ts";

/** The constant in `app-config.ts` that lists the pages, in sidebar order. */
const PAGE_LIST = "PAGE_DEFINITIONS";

/** A block's configuration and the docs site's own route files for its pages. */
export type BlockRouteSources = {
  /** The block's `demos/` directory, which holds `app-config.ts` and the page components. */
  readonly demos: DocsRouteFile;
  /** The folder the docs site mounts the block at, with one `page.tsx` per route. */
  readonly preview: DocsRouteFile;
};

/** Where the app shell block's configuration and the docs site's preview routes live. */
export const APP_SHELL_ROUTE_SOURCES: BlockRouteSources = {
  demos: APP_SHELL_BLOCK.demos,
  preview: {
    absolute: path.join(process.cwd(), "src/app/(blocks)/blocks/app-shell/preview"),
    repoPath: "apps/docs/src/app/(blocks)/blocks/app-shell/preview",
  },
};

/** A block file the route reader cannot read a route from, with where and why. */
export class BlockRouteProblem extends Error {
  /** The tag of this failure. */
  readonly _tag = "BlockRouteProblem" as const;

  /** The file, from the repo's root, with the line when one is known. */
  readonly location: string;

  /** What the reader found there. */
  readonly reason: string;

  /**
   * @param location - The file, from the repo's root, with the line when one is known.
   * @param reason - What the reader found there.
   */
  constructor(location: string, reason: string) {
    super(`${location}: ${reason}`);
    this.name = "BlockRouteProblem";
    this.location = location;
    this.reason = reason;
  }
}

/** One parsed source file: its text and syntax tree, and how to name a place in it. */
type ParsedFile = {
  readonly program: Program;
  /** The file and the line of an offset into its text, as a failure names them. */
  readonly at: (offset: number) => string;
};

/** Parses a file, failing on a syntax error rather than reading a partial tree. */
function parseFile(absolute: string, repoPath: string): ParsedFile {
  const source = readFileSync(absolute, "utf8");
  const parsed = parseSync(absolute, source);
  const at = (offset: number): string => `${repoPath}:${String(source.slice(0, offset).split("\n").length)}`;
  const [error] = parsed.errors;
  if (error !== undefined) {
    throw new BlockRouteProblem(at(error.labels[0]?.start ?? 0), `does not parse: ${error.message}`);
  }
  return { program: parsed.program, at };
}

/** An expression with its `as const`, `satisfies` and parentheses taken off. */
function unwrap(expression: Expression): Expression {
  switch (expression.type) {
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "ParenthesizedExpression":
      return unwrap(expression.expression);
    default:
      return expression;
  }
}

/** The page list's array, from the one top-level declaration of {@link PAGE_LIST}. */
function pageListOf(config: ParsedFile, configPath: string): readonly ObjectExpression[] {
  const declarators = config.program.body.flatMap((statement) => {
    const declaration = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (declaration?.type !== "VariableDeclaration") return [];
    return declaration.declarations.filter(
      (declarator) => declarator.id.type === "Identifier" && declarator.id.name === PAGE_LIST
    );
  });
  const [declarator] = declarators;
  if (declarator === undefined || declarators.length !== 1) {
    throw new BlockRouteProblem(
      configPath,
      `declares ${PAGE_LIST} ${String(declarators.length)} times at the top level, where once is expected`
    );
  }
  const list = declarator.init === null ? null : unwrap(declarator.init);
  if (list?.type !== "ArrayExpression") {
    throw new BlockRouteProblem(
      config.at(declarator.start),
      `${PAGE_LIST} is ${list?.type ?? "uninitialised"}, where an array literal of pages is expected`
    );
  }
  return list.elements.map((element) => {
    const page = element === null || element.type === "SpreadElement" ? element : unwrap(element);
    if (page?.type !== "ObjectExpression") {
      throw new BlockRouteProblem(
        config.at(element?.start ?? list.start),
        `a page in ${PAGE_LIST} is ${page?.type ?? "a hole"}, where an object literal is expected`
      );
    }
    return page;
  });
}

/** The string a page object gives a key, failing on any other shape. */
function stringField(config: ParsedFile, page: ObjectExpression, key: "route" | "label"): string {
  // A spread anywhere can set the key, and a later one overrides an earlier literal, so any spread fails.
  const spread = page.properties.find((property) => property.type === "SpreadElement");
  if (spread !== undefined) {
    throw new BlockRouteProblem(
      config.at(spread.start),
      "a page spreads another object, so its route and label cannot be read"
    );
  }
  // A computed key can name `route` or `label` too, and a later one overrides an earlier literal.
  const computed = page.properties.find((property) => property.type === "Property" && property.computed);
  if (computed !== undefined) {
    throw new BlockRouteProblem(
      config.at(computed.start),
      "a page has a computed key, so its route and label cannot be read"
    );
  }
  const named = page.properties.filter(
    (property) =>
      property.type === "Property" &&
      !property.computed &&
      ((property.key.type === "Identifier" && property.key.name === key) ||
        (property.key.type === "Literal" && property.key.value === key))
  );
  const [property] = named;
  if (property?.type !== "Property" || named.length !== 1) {
    throw new BlockRouteProblem(
      config.at(page.start),
      `a page gives ${key} ${String(named.length)} times, where once is expected`
    );
  }
  const value = property.value;
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- parsed-source I/O: an ESTree Literal's value kind is known only at runtime
  if (value.type === "Literal" && typeof value.value === "string") return value.value;
  throw new BlockRouteProblem(
    config.at(value.start),
    `the page's ${key} is ${value.type}, where a string literal is expected`
  );
}

/** The block component a preview route's default export renders, and the block file that exports it. */
function renderedComponent(
  sources: BlockRouteSources,
  routeFile: ParsedFile,
  absolute: string,
  repoPath: string
): Pick<BlockRoute, "component" | "file"> {
  // Each local name the file imports from the block's folder, with the name the block exports it by.
  const blockImports = new Map<string, { readonly component: string; readonly module: string }>();
  for (const statement of routeFile.program.body) {
    if (statement.type !== "ImportDeclaration" || statement.importKind === "type") continue;
    const resolved = path.resolve(path.dirname(absolute), statement.source.value);
    if (path.dirname(resolved) !== sources.demos.absolute) continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type !== "ImportSpecifier" || specifier.importKind === "type") {
        throw new BlockRouteProblem(
          routeFile.at(specifier.start),
          `imports the block's ${path.basename(resolved)} as ${specifier.type}, where a named import is expected`
        );
      }
      const imported =
        specifier.imported.type === "Identifier" ? specifier.imported.name : specifier.imported.value;
      blockImports.set(specifier.local.name, { component: imported, module: path.basename(resolved) });
    }
  }
  const reexported = routeFile.program.body.find(
    (statement) =>
      statement.type === "ExportNamedDeclaration" &&
      statement.specifiers.some(
        (specifier) =>
          (specifier.exported.type === "Identifier" ? specifier.exported.name : specifier.exported.value) ===
          "default"
      )
  );
  if (reexported !== undefined) {
    throw new BlockRouteProblem(
      routeFile.at(reexported.start),
      "exports another binding as its default, where a function that renders the page is expected"
    );
  }
  const exported = routeFile.program.body.find((statement) => statement.type === "ExportDefaultDeclaration");
  if (exported === undefined) {
    throw new BlockRouteProblem(repoPath, "has no default export, so it renders no page");
  }
  // Every name the file imports. A component the default export renders under a local name, such
  // as an alias declared inside it, could be a second block page the reader would not see.
  const imported = new Set(
    routeFile.program.body.flatMap((statement) =>
      statement.type === "ImportDeclaration"
        ? statement.specifiers.map((specifier) => specifier.local.name)
        : []
    )
  );
  const rendered = new Set<string>();
  const local: Array<{ readonly name: string; readonly start: number }> = [];
  new Visitor({
    JSXOpeningElement(element) {
      if (element.start < exported.start || element.end > exported.end) return;
      if (element.name.type !== "JSXIdentifier") return;
      const { name } = element.name;
      if (blockImports.has(name)) rendered.add(name);
      else if (/^[A-Z]/u.test(name) && !imported.has(name)) local.push({ name, start: element.start });
    },
  }).visit(routeFile.program);
  const [unread] = local;
  if (unread !== undefined) {
    throw new BlockRouteProblem(
      routeFile.at(unread.start),
      `the default export renders <${unread.name}>, which the file does not import, so the page it stands for cannot be read`
    );
  }
  const [only] = rendered;
  const binding = only === undefined ? undefined : blockImports.get(only);
  if (binding === undefined || rendered.size !== 1) {
    throw new BlockRouteProblem(
      routeFile.at(exported.start),
      `the default export renders ${String(rendered.size)} components imported from ${sources.demos.repoPath}, where one is expected`
    );
  }
  const file = `${binding.module}.tsx`;
  if (!existsSync(path.join(sources.demos.absolute, file))) {
    throw new BlockRouteProblem(
      repoPath,
      `imports ${binding.component} from ${file}, which the block does not have`
    );
  }
  return { component: binding.component, file };
}

/**
 * Reads every route of a block, in sidebar order, with the page file that serves it in an app whose
 * `APP_BASE` is `""` and the layout sits at `app/(app)/layout.tsx`. Each route and label is read
 * from the syntax tree of `app-config.ts`'s page list, since the generator runs in Node and cannot
 * load the icons the file imports. The component a route renders is the one block import the
 * default export of the docs site's own route file for it renders. Comments are not syntax, so
 * they add no route and name no component, and any shape the reader does not know fails the read.
 *
 * @param sources - The block's configuration and the docs site's route files for its pages.
 * @returns Each route with its page file and the component it renders, or the first place the
 *   reader cannot read.
 */
export function readBlockRoutes(
  sources: BlockRouteSources
): Result.Result<readonly BlockRoute[], BlockRouteProblem> {
  try {
    const configPath = `${sources.demos.repoPath}/${APP_CONFIG_FILE}`;
    const config = parseFile(path.join(sources.demos.absolute, APP_CONFIG_FILE), configPath);
    const pages = pageListOf(config, configPath);
    if (pages.length === 0) {
      throw new BlockRouteProblem(configPath, `${PAGE_LIST} lists no pages`);
    }
    const seen = new Set<string>();
    return Result.succeed(
      pages.map((page) => {
        const route = stringField(config, page, "route");
        const label = stringField(config, page, "label");
        // The page file's path is built from the route, so a route is the home page's empty
        // string or a path that starts with a slash and has no empty segment, and no two pages share one.
        if (route !== "" && !/^(?:\/[^/\s]+)+$/u.test(route)) {
          throw new BlockRouteProblem(
            config.at(page.start),
            `names the route "${route}", where "" for the home page or a path such as "/settings" is expected`
          );
        }
        if (seen.has(route)) {
          throw new BlockRouteProblem(config.at(page.start), `names the route "${route}" a second time`);
        }
        seen.add(route);
        const absolute = path.join(sources.preview.absolute, route, "page.tsx");
        const repoPath = `${sources.preview.repoPath}${route}/page.tsx`;
        if (!existsSync(absolute)) {
          throw new BlockRouteProblem(
            config.at(page.start),
            `names the route "${route}", but ${repoPath} does not exist`
          );
        }
        const { component, file } = renderedComponent(
          sources,
          parseFile(absolute, repoPath),
          absolute,
          repoPath
        );
        return {
          route: route === "" ? "/" : route,
          label,
          pageFile: `app/(app)${route}/page.tsx`,
          component,
          file,
        };
      })
    );
  } catch (error) {
    if (error instanceof BlockRouteProblem) return Result.fail(error);
    throw error;
  }
}
