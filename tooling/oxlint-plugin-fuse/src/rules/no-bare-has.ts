import type { ESTree, Rule } from "@oxlint/plugins";
import { parse } from "css-tree";
import type { CssNode } from "css-tree";

import { classesOf, parseClass } from "../class-token.ts";
import { isTestFile } from "../source-file.ts";
import { staticText } from "../static-text.ts";

const LEGACY_PSEUDO_ELEMENTS = new Set(["after", "before", "first-letter", "first-line"]);

/**
 * Only the last compound selects the element the rule styles. A class, attribute or type
 * limits the subject. A nesting selector does too, except when `&` stands for any child or
 * descendant after `*` or `**`. A pseudo-element or universal selector leaves it unrestricted.
 * A lone :where() or :is() passes the choice of subject to each of its branches.
 */
function bareSubject(node: CssNode, onWildcard: boolean): boolean {
  const bareBranch = (branch: CssNode) => bareSubject(branch, onWildcard);
  if (node.type === "SelectorList") return node.children.some(bareBranch);
  if (node.type !== "Selector") return false;

  const parts = node.children.toArray();
  const start = parts.findLastIndex((part) => part.type === "Combinator") + 1;
  const subject = parts
    .slice(start)
    .filter(
      (part) =>
        part.type !== "PseudoElementSelector" &&
        !(part.type === "PseudoClassSelector" && LEGACY_PSEUDO_ELEMENTS.has(part.name.toLowerCase())) &&
        !(part.type === "TypeSelector" && part.name === "*") &&
        !(onWildcard && part.type === "NestingSelector")
    );
  const [only] = subject;
  if (subject.length !== 1 || only?.type !== "PseudoClassSelector") return false;

  const name = only.name.toLowerCase();
  return name === "has" || ((name === "is" || name === "where") && only.children?.some(bareBranch) === true);
}

/**
 * Tailwind anchors an arbitrary variant without `&` to the utility with `&:is(...)`.
 * After `*` or `**` that anchor selects any child or descendant. Only a single remaining
 * variant can put a lone `:has()` on it.
 */
function selectsByHas(variant: string, index: number, variants: readonly string[]): boolean {
  const previous = variants[index - 1];
  const onWildcard = index === variants.length - 1 && (previous === "*" || previous === "**");
  if (variant.startsWith("has-")) return onWildcard;
  if (!variant.startsWith("[") || !variant.endsWith("]") || !/:has\(/iu.test(variant)) return false;
  if (!onWildcard && !variant.includes("&")) return false;
  const selector = variant.slice(1, -1).replaceAll(/(?<!\\)_/gu, " ");
  try {
    return bareSubject(parse(selector, { context: "selectorList" }), onWildcard);
  } catch (error) {
    // A template chunk or a non-selector variant can hold only part of a selector.
    if (error instanceof SyntaxError) return false;
    throw error;
  }
}

/**
 * A bare :has() can make Chromium reconsider every ancestor of an unrelated change, such as
 * a chart tick mounting. Check arbitrary variants in recipe strings even when the browser
 * performance test never mounts a descendant that matches the selector.
 */
export const noBareHas: Rule = {
  meta: {
    type: "problem",
    docs: { description: "Require an explicit subject for :has() in Tailwind selectors." },
    messages: {
      bare: "The subject of `{{token}}` is a bare :has(). Put :has() on the owning part, such as &:has(...).",
    },
    schema: [],
  },
  create(context) {
    if (isTestFile(context.filename)) return {};
    const check = (node: ESTree.Node): void => {
      const text = staticText(node);
      if (text === undefined || !/:has\(|\*:has-/iu.test(text)) return;
      for (const token of classesOf(text)) {
        if (parseClass(token).variants.some(selectsByHas)) {
          context.report({ node, messageId: "bare", data: { token } });
        }
      }
    };
    return { Literal: check, TemplateElement: check };
  },
};
