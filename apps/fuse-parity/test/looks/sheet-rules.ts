import { expect } from "vitest";

// Row C's standalone path shoots each side under its own renderer's sheet, so a class both sides
// carry renders alike only when the two sheets give it the same rules in the same cascade order.
// These helpers read a sheet through the browser's CSSOM and compare the two sheets' rules for the
// classes both sides carry, as one sequence in sheet order.

/** A sheet's style rules in sheet order, each with the classes it selects. */
export type SheetRules = ReadonlyArray<{ readonly text: string; readonly classes: ReadonlySet<string> }>;

/**
 * Splits a selector list at its top-level commas, so a rule Lightning CSS merged from two utilities
 * counts once for each.
 *
 * @param list - A style rule's `selectorText`.
 * @returns Its complex selectors.
 */
function complexSelectors(list: string): ReadonlyArray<string> {
  const selectors: Array<string> = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < list.length; index++) {
    const char = list[index];
    if (char === "\\") index++;
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    else if (char === "," && depth === 0) {
      selectors.push(list.slice(start, index).trim());
      start = index + 1;
    }
  }
  selectors.push(list.slice(start).trim());
  return selectors;
}

/**
 * A group or peer marker, such as `group/field-group`. It has no rules of its own: each rule that
 * names it styles an element that carries a `group-*` or `peer-*` utility, and the rule counts
 * under that utility.
 */
const MARKER = /^(?:group|peer)(?:\/|$)/u;

/**
 * The class names a selector selects, with CSS escapes removed, leaving out group and peer markers.
 *
 * @param selector - A complex selector.
 * @returns The names, such as `w-48` for `.w-48`.
 */
function classNames(selector: string): ReadonlyArray<string> {
  return [...selector.matchAll(/\.((?:\\.|[\w-])+)/gu)]
    .map(([, name = ""]) => name.replaceAll(/\\(.)/gu, "$1"))
    .filter((name) => !MARKER.test(name));
}

/**
 * Lists the style rules of `css` in sheet order, one entry per complex selector, as its at-rule
 * context, selector and declarations, with the classes it selects.
 *
 * @param css - A whole sheet, its imports already inlined.
 * @returns The rules.
 */
export function sheetRules(css: string): SheetRules {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  const rules: Array<SheetRules[number]> = [];
  const visit = (list: CSSRuleList, context: string): void => {
    for (const rule of list) {
      if (rule instanceof CSSStyleRule) {
        for (const selector of complexSelectors(rule.selectorText)) {
          rules.push({
            text: `${context}${selector} { ${rule.style.cssText} }`,
            classes: new Set(classNames(selector)),
          });
        }
      } else if (rule instanceof CSSGroupingRule) {
        visit(rule.cssRules, `${context}${rule.cssText.slice(0, rule.cssText.indexOf("{")).trim()} > `);
      }
    }
  };
  visit(sheet.cssRules, "");
  return rules;
}

/**
 * The class names on `root` and every element inside it.
 *
 * @param root - The subtree.
 * @returns The names.
 */
export function classesIn(root: Element): ReadonlySet<string> {
  return new Set([root, ...root.querySelectorAll("*")].flatMap((element) => [...element.classList]));
}

/**
 * The rules of `sheet` that select any of `classes`, in sheet order.
 *
 * @param sheet - A sheet's rules.
 * @param classes - The classes.
 * @returns Each rule's text.
 */
function rulesFor(sheet: SheetRules, classes: ReadonlySet<string>): ReadonlyArray<string> {
  return sheet.flatMap(({ text, classes: selected }) =>
    [...selected].some((name) => classes.has(name)) ? [text] : []
  );
}

/**
 * Fails unless the two sheets give the classes both sides carry the same rules in the same order.
 * One sequence covers them all, since two equally specific rules for two classes on one element
 * apply in sheet order.
 *
 * @param name - The case, for the failure message.
 * @param sheets - Each side's sheet.
 * @param classes - The classes each side carries.
 */
export function expectSameRules(
  name: string,
  sheets: { readonly react: SheetRules; readonly effect: SheetRules },
  classes: { readonly react: ReadonlySet<string>; readonly effect: ReadonlySet<string> }
): void {
  const shared = new Set([...classes.react].filter((className) => classes.effect.has(className)));
  expect(
    rulesFor(sheets.effect, shared),
    `${name}: Effect UI's sheet against React Fuse's for the classes both carry`
  ).toEqual(rulesFor(sheets.react, shared));
}
