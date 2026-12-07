import type { Rule } from "@oxlint/plugins";

import { memberProperty, moduleExportName, nameChain } from "../ast-names.ts";
import { unwrap } from "../ast-walk.ts";

/**
 * The Playwright methods that return a page, a frame, a browser context or a browser, from which a
 * check could search every family again.
 */
const PAGE_ESCAPES = new Set([
  "browser",
  "context",
  "contentFrame",
  "frame",
  "frames",
  "mainFrame",
  "ownerFrame",
  "page",
  "pages",
]);

/** The Playwright exports a check may import: element types it reads, never the page or a browser. */
const ALLOWED_PLAYWRIGHT_IMPORTS = new Set(["ElementHandle", "FileChooser", "JSHandle", "Locator"]);

/** The DOM methods that search a subtree by selector, tag, class, name or XPath. */
const DOM_QUERIES = new Set([
  "evaluate",
  "getElementsByClassName",
  "getElementsByName",
  "getElementsByTagName",
  "getElementsByTagNameNS",
  "querySelector",
  "querySelectorAll",
]);

/** The names a member read reaches the whole document through: `document` and `ownerDocument`. */
const DOCUMENT_READS: ReadonlySet<string> = new Set(["document", "ownerDocument"]);

/**
 * Keeps a packed check inside its own family. Every family shares one consumer page, so a
 * page-wide locator in `packages/fuse-effect/scripts/packed-checks/` can match another family's
 * listbox or button.
 *
 * `CheckContext` gives a check no Playwright page: its own family element as `root`, a `page` that
 * only types the keyboard, moves the pointer and runs scripts, and `containing`, which filters a
 * locator by an element inside it. The types keep every page-wide locator out, and this rule closes
 * the ways back to a page that a type cannot:
 * - a call to `page()`, `context()`, `mainFrame()` or another method that returns a page, frame,
 *   browser context or browser, which a `Locator` or an element handle reaches;
 * - an import from `playwright` other than the element types, so no helper can take a `Page`;
 * - `document.querySelector`, `document.evaluate` and the other subtree searches that reach the
 *   document, from `document` or an element's `ownerDocument`, inside a script the page runs.
 *
 * Scripts keep the page-wide reads a family cannot answer: focus through `document.activeElement`,
 * an id reference through `getElementById` on `document` or an `ownerDocument`, the dialog hit test through
 * `document.elementFromPoint`, and `document.getAnimations()`. The context covers the rest:
 * `openFileChooser` for the file-chooser event and `engine` for the browser.
 */
export const packedCheckRoot: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep fuse-effect's packed checks inside `CheckContext.root`, with no way back to the page.",
    },
    messages: {
      pageEscape:
        "`{{ method }}()` reaches the page that every family shares. Use the check's `root`, and the context's `page`, `containing`, `engine` and `openFileChooser`.",
      pageType:
        "A packed check imports `{{ name }}` from playwright. It gets no page or browser; import only the element types.",
      documentQuery:
        "`{{ chain }}` searches every family on the shared page. Query the check's `root` element instead; `document` serves only focus, id references, the hit test and animations.",
    },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "playwright") return;
        for (const specifier of node.specifiers) {
          const imported =
            specifier.type === "ImportSpecifier"
              ? moduleExportName(specifier.imported)
              : specifier.local.name;
          if (specifier.type !== "ImportSpecifier" || !ALLOWED_PLAYWRIGHT_IMPORTS.has(imported)) {
            context.report({ node: specifier, messageId: "pageType", data: { name: imported } });
          }
        }
      },
      CallExpression(node) {
        const callee = unwrap(node.callee);
        const method = memberProperty(callee);
        if (method === undefined) return;
        if (PAGE_ESCAPES.has(method)) {
          context.report({ node, messageId: "pageEscape", data: { method } });
          return;
        }
        if (!DOM_QUERIES.has(method)) return;
        const chain = nameChain(callee);
        if (chain?.slice(0, -1).some((name) => DOCUMENT_READS.has(name)) === true) {
          context.report({ node, messageId: "documentQuery", data: { chain: chain.join(".") } });
        }
      },
    };
  },
};
