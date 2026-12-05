import type { ESTree, Rule } from "@oxlint/plugins";

import { nameChain, propertyKeyName } from "../ast-names.ts";
import { unwrap } from "../ast-walk.ts";

/**
 * The `page` methods that find elements by a selector or a role: the locator factories, the
 * element handles, and the actions that take a selector as their first argument.
 */
const PAGE_QUERIES = new Set([
  "$",
  "$$",
  "$eval",
  "$$eval",
  "check",
  "click",
  "dblclick",
  "dispatchEvent",
  "dragAndDrop",
  "fill",
  "focus",
  "frameLocator",
  "getAttribute",
  "getByAltText",
  "getByLabel",
  "getByPlaceholder",
  "getByRole",
  "getByTestId",
  "getByText",
  "getByTitle",
  "hover",
  "innerHTML",
  "innerText",
  "inputValue",
  "isChecked",
  "isDisabled",
  "isEditable",
  "isEnabled",
  "isHidden",
  "isVisible",
  "locator",
  "press",
  "selectOption",
  "setChecked",
  "setInputFiles",
  "tap",
  "textContent",
  "type",
  "uncheck",
  "waitForSelector",
]);

/** The DOM methods that search a subtree by selector, tag, class or name. */
const DOM_QUERIES = new Set([
  "getElementsByClassName",
  "getElementsByName",
  "getElementsByTagName",
  "getElementsByTagNameNS",
  "querySelector",
  "querySelectorAll",
]);

/** The option keys whose locator Playwright resolves inside the outer locator. */
const INNER_LOCATOR_KEYS = new Set(["has", "hasNot"]);

/**
 * Whether `call` is the value of a `has` or `hasNot` option, whose locator Playwright resolves
 * inside the element of the locator the option filters.
 *
 * @param call - A `page` query.
 * @returns Whether it is an inner locator.
 */
function isInnerLocator(call: ESTree.Node): boolean {
  let node = call;
  while (node.parent !== null && unwrap(node.parent) === node) node = node.parent;
  const parent = node.parent;
  if (parent?.type !== "Property" || parent.value !== node) return false;
  const key = propertyKeyName(parent);
  return key !== undefined && INNER_LOCATOR_KEYS.has(key);
}

/**
 * Forbids a packed check from searching the whole page. Every family shares one consumer page, so
 * a page-wide locator in `packages/fuse-effect/scripts/packed-checks/` can match another family's
 * listbox or button. A check gets its own family element as `CheckContext.root` and searches
 * inside it.
 *
 * The rule reports `page.getByRole`, `page.locator` and the other `page` methods that take a
 * selector or a role, and `document.querySelector` and the other subtree searches that start from
 * `document`. It allows the page-wide reads a family cannot answer: focus through
 * `document.activeElement`, an id reference through `document.getElementById`, the dialog hit test
 * through `document.elementFromPoint`, `document.getAnimations()`, the file-chooser event, and
 * another family's element through `familyRoot(page, …)`. It also allows a `page` locator as a
 * `has` or `hasNot` option, since Playwright resolves that one inside the outer element.
 */
export const packedCheckRoot: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid page-wide locators in fuse-effect's packed checks; search inside `CheckContext.root`.",
    },
    messages: {
      pageQuery:
        "`page.{{ method }}` searches every family on the shared page. Search inside the check's `root`, or start the inner locator of a `has` option from `page`.",
      documentQuery:
        "`{{ chain }}` searches every family on the shared page. Query the check's `root` element instead; `document` serves only focus, id references, the hit test and animations.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = unwrap(node.callee);
        if (callee.type !== "MemberExpression" || callee.computed || callee.property.type !== "Identifier")
          return;
        const method = callee.property.name;
        const object = unwrap(callee.object);
        if (object.type === "Identifier" && object.name === "page" && PAGE_QUERIES.has(method)) {
          if (!isInnerLocator(node)) context.report({ node, messageId: "pageQuery", data: { method } });
          return;
        }
        if (!DOM_QUERIES.has(method)) return;
        const chain = nameChain(callee);
        if (chain?.[0] === "document") {
          context.report({ node, messageId: "documentQuery", data: { chain: chain.join(".") } });
        }
      },
    };
  },
};
