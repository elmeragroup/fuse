import { expect } from "vitest";

// Row C's standalone path shoots each side under its own renderer's sheet, so a class both sides
// carry renders alike only when the two sheets give it the same rules in the same cascade order.
// These helpers read a sheet through the browser's CSSOM and compare the two sheets' rules for the
// classes both sides carry, as one sequence in sheet order, and the precedence of the cascade layers
// that hold those rules.

/** A sheet's style rules in sheet order, each with the classes it selects, and its cascade layers. */
export type SheetRules = {
  readonly rules: ReadonlyArray<{
    readonly text: string;
    readonly classes: ReadonlySet<string>;
    /** The full name of the layer that holds the rule, such as `fuse.base`, or `""` outside every layer. */
    readonly layer: string;
  }>;
  /** Every layer's full name, lowest precedence first, ending with `""` for the rules outside every layer. */
  readonly layers: ReadonlyArray<string>;
};

/** The layers declared inside one layer, or inside the sheet, in the order they were first declared. */
type LayerTree = Map<string, LayerTree>;

/**
 * Adds a layer and the layers around it to `tree`, where a name declared again keeps its first place.
 *
 * @param tree - The sheet's layers.
 * @param path - The layer's name in each layer around it, outermost first.
 */
function declareLayer(tree: LayerTree, path: ReadonlyArray<string>): void {
  let level = tree;
  for (const name of path) {
    const next = level.get(name) ?? new Map();
    level.set(name, next);
    level = next;
  }
}

/**
 * The layers of `tree` from lowest precedence to highest: within a layer, the layers declared in it
 * come first in their order, and its own rules after them.
 *
 * @param tree - The layers inside one layer, or inside the sheet.
 * @param outer - The full name of the layer around them, empty at the sheet.
 * @returns The full names.
 */
function precedence(tree: LayerTree, outer: ReadonlyArray<string>): ReadonlyArray<string> {
  return [...tree].flatMap(([name, inner]) => [
    ...precedence(inner, [...outer, name]),
    [...outer, name].join("."),
  ]);
}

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
 * context, selector and declarations, with the classes it selects and the layer that holds it, and
 * the sheet's layers in precedence order, including those only a `@layer a, b;` statement declares.
 *
 * @param css - A whole sheet, its imports already inlined.
 * @returns The rules and the layers.
 */
export function sheetRules(css: string): SheetRules {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  const rules: Array<SheetRules["rules"][number]> = [];
  const tree: LayerTree = new Map();
  let unnamed = 0;
  const visit = (list: CSSRuleList, context: string, layer: ReadonlyArray<string>): void => {
    for (const rule of list) {
      if (rule instanceof CSSStyleRule) {
        for (const selector of complexSelectors(rule.selectorText)) {
          rules.push({
            text: `${context}${selector} { ${rule.style.cssText} }`,
            classes: new Set(classNames(selector)),
            layer: layer.join("."),
          });
        }
      } else if (rule instanceof CSSLayerStatementRule) {
        for (const name of rule.nameList) declareLayer(tree, [...layer, ...name.split(".")]);
      } else if (rule instanceof CSSGroupingRule) {
        const within = `${context}${rule.cssText.slice(0, rule.cssText.indexOf("{")).trim()} > `;
        if (rule instanceof CSSLayerBlockRule) {
          // Each unnamed layer is a layer of its own.
          const name = rule.name === "" ? [`(unnamed ${String(++unnamed)})`] : rule.name.split(".");
          declareLayer(tree, [...layer, ...name]);
          visit(rule.cssRules, within, [...layer, ...name]);
        } else visit(rule.cssRules, within, layer);
      }
    }
  };
  visit(sheet.cssRules, "", []);
  return { rules, layers: [...precedence(tree, []), ""] };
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
 * @returns The rules.
 */
function rulesFor(sheet: SheetRules, classes: ReadonlySet<string>): SheetRules["rules"] {
  return sheet.rules.filter(({ classes: selected }) => [...selected].some((name) => classes.has(name)));
}

/**
 * Fails unless the two sheets give the classes both sides carry the same rules in the same order,
 * held in layers of the same precedence. One sequence covers them all, since two equally specific
 * rules for two classes on one element apply in sheet order within a layer, and in layer order
 * across layers.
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
  const react = rulesFor(sheets.react, shared);
  const effect = rulesFor(sheets.effect, shared);
  expect(
    effect.map(({ text }) => text),
    `${name}: Effect UI's sheet against React Fuse's for the classes both carry`
  ).toEqual(react.map(({ text }) => text));
  // Only the layers that hold those rules count, so a layer neither side styles them in may sit anywhere.
  const held = new Set([...react, ...effect].map(({ layer }) => layer));
  expect(
    sheets.effect.layers.filter((layer) => held.has(layer)),
    `${name}: the precedence of the layers that hold the rules for the classes both carry`
  ).toEqual(sheets.react.layers.filter((layer) => held.has(layer)));
}
