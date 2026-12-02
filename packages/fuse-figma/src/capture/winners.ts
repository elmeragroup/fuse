/**
 * Resolve an element's cascade from the rules Chromium matched on it: which authored declaration
 * wins each longhand, by origin, layer, importance, specificity and order (CSS Cascade 5 §6), and
 * which class each winning rule selects through. Chromium decides which rules match, so nothing here
 * matches a selector. It reads a selector only for the class names it names and the sibling
 * combinators `+` and `~`.
 */

import type { CapturedDeclaration, DeclarationSource } from "./capture-format.ts";

/** One declaration as a matched rule writes it. */
export type RawProperty = {
  readonly name: string;
  /** The value as written, without `!important`. */
  readonly value: string;
  readonly important: boolean;
  /** The longhands the property sets, its own name for a longhand. */
  readonly longhands: readonly string[];
};

/**
 * Where a matched rule comes from: a source the capture records, a theme layer, which sets the synced
 * variables, or `harness`, a rule the compare page adds to place, hide and steady its cells, as `*`'s
 * `animation: none`, which no consumer page sets.
 */
export type RuleSource = DeclarationSource | "theme" | "harness";

/** A rule Chromium matched on an element, in the order it listed them, or the `style` attribute. */
export type RawRule = {
  readonly source: RuleSource;
  /**
   * The rule's cascade layer, empty for an unlayered rule. The page declares the layers in
   * {@link LAYER_ORDER}'s order.
   */
  readonly layer: string;
  /** The selectors of the rule that matched the element, joined with a comma. */
  readonly selector: string;
  /** The highest specificity among the selectors that matched, as `[a, b, c]`. */
  readonly specificity: readonly [number, number, number];
  readonly properties: readonly RawProperty[];
};

/** A rule from a source the capture records. */
export type RecordedRule = RawRule & { readonly source: DeclarationSource };

/**
 * Whether the capture records a rule's declarations: every rule but a theme layer's and the
 * harness's.
 *
 * @param rule - The rule.
 * @returns Whether its source is one the capture records.
 */
export function isRecorded(rule: RawRule): rule is RecordedRule {
  return rule.source !== "theme" && rule.source !== "harness";
}

/** The layers the page declares, in its `@layer` statement's order. */
export const LAYER_ORDER: readonly string[] = ["properties", "theme", "base", "components", "utilities"];

/** A rule names a layer the page does not declare, so its rank is unknown. */
export class UnknownLayer extends Error {
  readonly _tag = "UnknownLayer" as const;
}

/**
 * The rank of a declaration's origin and importance (CSS Cascade 5 §6.2): the browser's normal ones,
 * then the author's in layer order with unlayered last, then the `style` attribute's, then the
 * author's important ones in reverse layer order, the `style` attribute's important ones, and the
 * browser's important ones last.
 */
function originRank(rule: RawRule, important: boolean): readonly number[] | UnknownLayer {
  if (rule.source === "user-agent") {
    return important ? [7] : [0];
  }
  if (rule.source === "inline") {
    return important ? [6] : [4];
  }
  const index = rule.layer === "" ? LAYER_ORDER.length : LAYER_ORDER.indexOf(rule.layer.split(".")[0] ?? "");
  if (index < 0) {
    return new UnknownLayer(`a rule sits in the layer ${rule.layer}, which the page does not declare`);
  }
  return important ? [5, LAYER_ORDER.length - index] : [2, index];
}

/** The physical side of each logical side on a horizontal, left-to-right page. */
const PHYSICAL_SIDES: readonly (readonly [RegExp, string])[] = [
  [/inline-start/, "left"],
  [/inline-end/, "right"],
  [/block-start/, "top"],
  [/block-end/, "bottom"],
];

/** The physical corner of each logical corner on a horizontal, left-to-right page. */
const PHYSICAL_CORNERS: ReadonlyMap<string, string> = new Map([
  ["start-start", "top-left"],
  ["start-end", "top-right"],
  ["end-start", "bottom-left"],
  ["end-end", "bottom-right"],
]);

/** The physical dimension of each logical one. */
const PHYSICAL_SIZES: ReadonlyMap<string, string> = new Map([
  ["inline-size", "width"],
  ["block-size", "height"],
  ["min-inline-size", "min-width"],
  ["min-block-size", "min-height"],
  ["max-inline-size", "max-width"],
  ["max-block-size", "max-height"],
]);

/**
 * The physical longhand a logical one sets on the page the capture renders, horizontal and left to
 * right, which the cascade resolves together with it (CSS Logical Properties 1 §4): `padding-inline-
 * start` is `padding-left`, and `inset-inline-end` is `right`. Any other longhand is itself.
 *
 * @param longhand - A longhand.
 * @returns Its physical longhand.
 */
export function physicalLonghand(longhand: string): string {
  const size = PHYSICAL_SIZES.get(longhand);
  if (size !== undefined) {
    return size;
  }
  const corner = /^border-(start|end)-(start|end)-radius$/.exec(longhand);
  if (corner !== null) {
    return `border-${PHYSICAL_CORNERS.get(`${corner[1] ?? ""}-${corner[2] ?? ""}`) ?? ""}-radius`;
  }
  for (const [logical, physical] of PHYSICAL_SIDES) {
    if (logical.test(longhand)) {
      return longhand.replace(/^inset-/, "").replace(logical, physical);
    }
  }
  return longhand;
}

/**
 * The edges of a box a flow-relative property sets: its corners, its border sides, the widths of
 * those sides, which a width or a border shorthand sets, or their styles. A style moves a width only
 * where the side's width is not 0, as `none` computes one to 0 (CSS Backgrounds 3 §4.3), so the build
 * reads `styles` beside the box's widths. A side's color sets the sides alone.
 */
export type FlowRelativeEdges = "corners" | "sides" | "widths" | "styles";

/**
 * The properties that set each edge by its flow-relative names: `border-start-end-radius` a corner,
 * `border-inline-start-width` or `border-block` a side and its width, `border-inline-style` a side
 * and its style, and `border-inline-color` a side alone. The capture's page reads its sheets with these patterns
 * (`flow-facts.ts`), and the build its declarations, through {@link flowRelativeEdges}.
 */
export const FLOW_RELATIVE_NAMES = {
  corners: /^border-(?:start|end)-(?:start|end)-radius$/,
  sides: /^border-(?:block|inline)(?:-start|-end)?(?:-(?:width|style|color))?$/,
  widths: /^border-(?:block|inline)(?:-start|-end)?(?:-width)?$/,
  styles: /^border-(?:block|inline)(?:-start|-end)?-style$/,
} as const satisfies Record<FlowRelativeEdges, RegExp>;

/** Every edge {@link FLOW_RELATIVE_NAMES} names. */
export const FLOW_EDGES = [
  "corners",
  "sides",
  "widths",
  "styles",
] as const satisfies readonly FlowRelativeEdges[];

/**
 * The edges a property sets by their flow-relative names, which land on other physical sides or
 * corners where the box lays out right to left or in vertical lines (CSS Logical Properties 1 §4,
 * §6.2). {@link physicalLonghand} reads each as on a horizontal, left-to-right page, so the capture
 * measures whether a box that sets one lays out otherwise (`otherFlow`), and the build maps those
 * edges only where it does not.
 *
 * @param property - A property, a longhand or a shorthand.
 * @returns The edges it sets, none for a property of no flow-relative edge.
 */
export function flowRelativeEdges(property: string): readonly FlowRelativeEdges[] {
  return FLOW_EDGES.filter((edges) => FLOW_RELATIVE_NAMES[edges].test(property));
}

/** Compare two rank tuples, shorter ones padded with zeros. */
function compareRanks(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

/** A declaration the element carries, with the class that owns it, and what ranks it in the cascade. */
type Ranked = {
  readonly rule: RawRule;
  readonly property: RawProperty;
  readonly rank: readonly number[];
};

/**
 * The class names a selector names, unescaped, outside its attribute selectors and strings. `.a\:b`
 * names `a:b`, and `.\31 0` names `10` (CSS Syntax 3 §4.3.7).
 *
 * @param selector - A selector list.
 * @returns The class names, in the selector's order.
 */
export function classNamesIn(selector: string): readonly string[] {
  const names: string[] = [];
  let bracket = 0;
  let quote: string | undefined;
  for (let index = 0; index < selector.length; index += 1) {
    const character = selector[index] ?? "";
    if (quote !== undefined) {
      if (character === "\\") {
        index += 1;
      } else if (character === quote) {
        quote = undefined;
      }
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === "[") {
      bracket += 1;
    } else if (character === "]") {
      bracket -= 1;
    } else if (character === "\\") {
      index += 1;
    } else if (character === "." && bracket === 0) {
      const [name, end] = readIdentifier(selector, index + 1);
      if (name !== "") {
        names.push(name);
      }
      index = end - 1;
    }
  }
  return names;
}

/** Read an identifier with its escapes from `start`, returning it unescaped and the index after it. */
function readIdentifier(text: string, start: number): readonly [string, number] {
  let name = "";
  let index = start;
  while (index < text.length) {
    const character = text[index] ?? "";
    if (character === "\\") {
      const hex = /^[0-9a-fA-F]{1,6}/.exec(text.slice(index + 1))?.[0];
      if (hex === undefined) {
        name += text[index + 1] ?? "";
        index += 2;
      } else {
        name += String.fromCodePoint(Number.parseInt(hex, 16));
        index += 1 + hex.length;
        if (/\s/.test(text[index] ?? "")) {
          index += 1;
        }
      }
    } else if (/[\w-]/.test(character) || character.charCodeAt(0) > 0x7f) {
      name += character;
      index += 1;
    } else {
      break;
    }
  }
  return [name, index];
}

/** What names a rule that selects through no class, by where it comes from. */
const UNCLASSED = {
  fuse: "fuse.css base layer",
  preflight: "tailwind preflight",
  "user-agent": "user agent",
  page: "host page",
  inline: "inline style",
} as const satisfies Record<DeclarationSource, string>;

/**
 * The complex selectors of a selector list, split at its top-level commas, outside brackets,
 * parentheses and strings.
 *
 * @param list - The selector list, such as `.a:hover, .b > *`.
 * @returns Each selector, trimmed, such as `.a:hover` and `.b > *`.
 */
export function selectorsIn(list: string): readonly string[] {
  const selectors: string[] = [];
  let start = 0;
  for (const index of indicesOutside(list, "nest")) {
    if (list[index] === ",") {
      selectors.push(list.slice(start, index).trim());
      start = index + 1;
    }
  }
  selectors.push(list.slice(start).trim());
  return selectors.filter((selector) => selector !== "");
}

/**
 * The indices of a selector's characters outside attribute brackets, strings and escapes, and
 * outside parentheses too where `parentheses` nest.
 */
function indicesOutside(text: string, parentheses: "nest" | "flat"): readonly number[] {
  const indices: number[] = [];
  let depth = 0;
  let quote: string | undefined;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index] ?? "";
    if (quote !== undefined) {
      if (character === "\\") {
        index += 1;
      } else if (character === quote) {
        quote = undefined;
      }
    } else if (character === "\\") {
      index += 1;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === "[" || (character === "(" && parentheses === "nest")) {
      depth += 1;
    } else if (character === "]" || (character === ")" && parentheses === "nest")) {
      depth -= 1;
    } else if (depth === 0) {
      indices.push(index);
    }
  }
  return indices;
}

/**
 * Whether a complex selector joins compounds with `+` or `~`, which name a sibling, not an ancestor,
 * at any depth: a group variant stacked on `[&+.child]:` puts the `+` inside an `:is()`. A `+` in
 * `:nth-child(2n+1)` reads as one too, which only keeps the rule on the element's own classes.
 */
function joinsSiblings(selector: string): boolean {
  return indicesOutside(selector, "flat").some((index) => selector[index] === "+" || selector[index] === "~");
}

/**
 * The class a complex selector is written for: the first class whose name holds Tailwind's variant
 * separator `:`, or the first class where no name holds one. A variant utility's own class always
 * holds a `:`, and the context classes its variant adds never do, as `group`, `peer/menu` and
 * `selected` show. From Tailwind 4.3.4 a group or peer variant names its context before the
 * utility, as in `:is(:where(.group)[data-empty] .group-data-empty\:invisible)`. A utility with no
 * variant adds no context classes, so its own class comes first. An arbitrary group or peer
 * condition that names a class holding a `:`, as `group-[.hover\:block]:underline` does, is a
 * known limit, since the condition's class comes first and wins. Fuse's own group and peer
 * variants test attributes and pseudo-classes, never such a class.
 *
 * @param selector - One complex selector, such as `.a:hover` or `.b > *`, not a list.
 * @returns The class, unescaped, or undefined for a selector that names none.
 */
export function classWrittenFor(selector: string): string | undefined {
  return writtenForAmong(classNamesIn(selector));
}

/** The class {@link classWrittenFor} names, among a selector's decoded class names in order. */
function writtenForAmong(names: readonly string[]): string | undefined {
  return names.find((name) => name.includes(":")) ?? names[0];
}

/** The class a rule selects through, and how many elements up the element that carries it sits. */
export type OwningClass = { readonly className: string; readonly owner: number };

/**
 * The class a rule selects through and the element that carries it. Each selector of the rule's
 * list offers the class it is written for ({@link classWrittenFor}). That class counts when the
 * element carries it. It also counts on the nearest ancestor that carries it when it is the
 * selector's only class holding `:` and no `+` or `~` joins the selector's compounds, since a
 * sibling combinator names an element beside the path. `[&>.sr-only]:w-auto` compiles to
 * `.\[\&\>\.sr-only\]\:w-auto > .sr-only`, so its rule goes to the parent that carries the utility,
 * not to the child's `sr-only`. `in-[.hover\:block]:underline` names the context `hover:block` as
 * well, so its rule never moves up to an ancestor that carries the context. The nearest counted
 * class wins, the first in list order on a tie, so the element's own `.underline` beats a child
 * variant merged into the same list. With none counted, the rule goes to the first class the
 * element carries, each selector offering its written-for class before its other classes, or else
 * the nearest ancestor's.
 *
 * @param rule - The rule.
 * @param classes - The classes of the element, then of each ancestor up to `<html>`.
 * @returns The class and how many elements up it sits, or the rule's unclassed name on the element.
 */
export function owningClass(rule: RecordedRule, classes: readonly (readonly string[])[]): OwningClass {
  const selectors = selectorsIn(rule.selector).map((selector) => {
    const names = classNamesIn(selector);
    return {
      names,
      subject: writtenForAmong(names),
      reachesUp: new Set(names.filter((name) => name.includes(":"))).size === 1 && !joinsSiblings(selector),
    };
  });
  const counted = writtenForOwner(selectors, classes);
  if (counted !== undefined) {
    return counted;
  }
  const named = selectors.flatMap(({ names, subject }) =>
    subject === undefined ? names : [subject, ...names.filter((name) => name !== subject)]
  );
  for (const [owner, carried] of classes.entries()) {
    const className = named.find((name) => carried.includes(name));
    if (className !== undefined) {
      return { className, owner };
    }
  }
  return { className: UNCLASSED[rule.source], owner: 0 };
}

/**
 * One selector of a rule's list: its class names in order, the class it is written for, and whether
 * that class also counts on an ancestor.
 */
type SelectorClasses = {
  readonly names: readonly string[];
  readonly subject: string | undefined;
  readonly reachesUp: boolean;
};

/** The nearest written-for class that counts, as {@link owningClass} describes. */
function writtenForOwner(
  selectors: readonly SelectorClasses[],
  classes: readonly (readonly string[])[]
): OwningClass | undefined {
  let nearest: OwningClass | undefined;
  for (const { subject, reachesUp } of selectors) {
    if (subject !== undefined) {
      const reach = reachesUp ? classes : classes.slice(0, 1);
      const owner = reach.findIndex((carried) => carried.includes(subject));
      if (owner !== -1 && (nearest === undefined || owner < nearest.owner)) {
        nearest = { className: subject, owner };
      }
    }
  }
  return nearest;
}

/** A declaration that wins at least one longhand of an element, with its rule. */
export type Winner<Rule extends RawRule> = {
  readonly rule: Rule;
  readonly property: RawProperty;
  /** The longhands the declaration wins. */
  readonly longhands: readonly string[];
};

/**
 * Resolve an element's winning declarations. Each longhand goes to the declaration that ranks
 * highest by origin and importance, then specificity, then the order Chromium listed the rules in,
 * which is their order in the style sheets, and within one rule the later declaration. A declaration
 * that wins no longhand drops out.
 *
 * DevTools gives a user-agent rule no source text and lists its declarations in the order the
 * Chromium release stores them, so the winners of one user-agent rule and one importance follow
 * property name instead. When a release reorders such a rule and the same declarations still win, the
 * winners come out in the same order. Every other rule keeps its own order.
 *
 * @template Rule - The rule type, which may carry more than `RawRule` does.
 * @param rules - The rules Chromium matched, in its order, the `style` attribute's last.
 * @returns The winners in cascade order, each with the longhands it wins, or `UnknownLayer`.
 */
export function resolveWinners<Rule extends RawRule>(
  rules: readonly Rule[]
): readonly Winner<Rule>[] | UnknownLayer {
  const ranked: (Ranked & { readonly rule: Rule })[] = [];
  for (const [order, rule] of rules.entries()) {
    for (const property of rule.properties) {
      const origin = originRank(rule, property.important);
      if (origin instanceof UnknownLayer) {
        return origin;
      }
      ranked.push({ rule, property, rank: [...origin, ...rule.specificity, order] });
    }
  }
  // A stable sort keeps a rule's later declaration of a longhand after its earlier one.
  const sorted = ranked.toSorted((left, right) => compareRanks(left.rank, right.rank));
  const winner = new Map<string, Ranked>();
  for (const entry of sorted) {
    for (const longhand of entry.property.longhands) {
      winner.set(longhand, entry);
    }
  }
  // Equal ranks mean one rule and one importance, the only place the user-agent order applies.
  return sorted
    .flatMap((entry) => {
      const { rule, property, rank } = entry;
      // The entry, not its property: one property object can stand for two declarations.
      const longhands = property.longhands.filter((longhand) => winner.get(longhand) === entry);
      return longhands.length === 0 ? [] : [{ rank, won: { rule, property, longhands } }];
    })
    .toSorted(
      (left, right) =>
        compareRanks(left.rank, right.rank) ||
        (left.won.rule.source === "user-agent" ? byName(left.won.property, right.won.property) : 0)
    )
    .map(({ won }) => won);
}

/**
 * Two declarations by property name, in code point order. Two winners of one rule and importance
 * never share a name, since the later declaration of a property wins each longhand of the earlier.
 */
function byName(left: RawProperty, right: RawProperty): number {
  return left.name < right.name ? -1 : left.name > right.name ? 1 : 0;
}

/**
 * A winner as the capture records it.
 *
 * @param winner - The winner.
 * @param classes - The classes of the element, then of each ancestor, which name the rule's class.
 * @returns The declaration.
 */
export function capturedDeclaration(
  winner: Winner<RecordedRule>,
  classes: readonly (readonly string[])[]
): CapturedDeclaration {
  const { rule, property, longhands } = winner;
  return {
    property: property.name,
    value: property.value,
    important: property.important,
    longhands,
    source: rule.source,
    layer: rule.layer,
    selector: rule.selector,
    ...owningClass(rule, classes),
  };
}
