import type { ESTree, Rule } from "@oxlint/plugins";

import { descendants } from "../ast-walk.ts";
import { classesOf, parseClass } from "../class-token.ts";
import type { ClassToken } from "../class-token.ts";
import { isTestFile } from "../source-file.ts";
import { staticText } from "../static-text.ts";

/**
 * A translate or scale utility that sets one axis variable, such as `-translate-y-1.5` or
 * `!scale-x-95`: its property, then its axis.
 */
const ONE_AXIS = /^!?-?(translate|scale)-([xyz])-/u;

/**
 * A translate or scale utility that sets both axis variables, such as `translate-0`,
 * `-translate-full`, `translate-[3px]` or `scale-95`. `-none` and `-3d` set no variable.
 */
const BOTH_AXES = /^!?-?(translate|scale)-(?![xyz]-|none!?$|3d!?$)/u;

/** The axes `translate` and `scale` always read, whichever axis a utility sets. */
const READ_AXES = ["x", "y"] as const;

/** The both-axes class a report suggests for each property: the value at rest. */
const EXAMPLE = { translate: "starting:translate-0", scale: "starting:scale-100" } as const;

type AxisProperty = keyof typeof EXAMPLE;

/** Whether a utility's property is one the rule reads. */
function isAxisProperty(name: string | undefined): name is AxisProperty {
  return name === "translate" || name === "scale";
}

/** A `starting:` class that sets axis variables of `translate` or `scale`. */
type AxisClass = {
  readonly token: string;
  readonly parsed: ClassToken;
  readonly property: AxisProperty;
  /** The axes it sets: one, or `x` and `y` for a both-axes class. */
  readonly axes: ReadonlyArray<string>;
};

/** The class as an axis class, or `undefined` for a class outside `@starting-style` or any other utility. */
function axisClass(token: string): AxisClass | undefined {
  const parsed = parseClass(token);
  if (!parsed.variants.includes("starting")) return undefined;
  const [, oneProperty, axis] = ONE_AXIS.exec(parsed.utility) ?? [];
  if (isAxisProperty(oneProperty) && axis !== undefined) {
    return { token, parsed, property: oneProperty, axes: [axis] };
  }
  const bothProperty = BOTH_AXES.exec(parsed.utility)?.[1];
  return isAxisProperty(bothProperty)
    ? { token, parsed, property: bothProperty, axes: READ_AXES }
    : undefined;
}

/** The class-merge functions whose arguments are one class list. */
const MERGE_FUNCTIONS = new Set(["cn", "clsx", "cx", "twMerge"]);

/** The expressions that render every class inside them: an array, a template, a concatenation or a wrapper. */
const JOINING_PARENTS = new Set([
  "ArrayExpression",
  "BinaryExpression",
  "ParenthesizedExpression",
  "SpreadElement",
  "TemplateLiteral",
  "TSAsExpression",
  "TSSatisfiesExpression",
]);

/** The expressions whose operands render one at a time, or not at all. */
const BRANCHING_PARENTS = new Set(["ConditionalExpression", "LogicalExpression"]);

/** Whether a node is a class-merge function's call, whose arguments are one class list. */
function isMergeCall(node: ESTree.Node): boolean {
  return (
    node.type === "CallExpression" &&
    node.callee.type === "Identifier" &&
    MERGE_FUNCTIONS.has(node.callee.name)
  );
}

/** Whether a node is an Effect UI builder's `.class(...)` call, which takes one element's class list. */
function isClassCall(node: ESTree.Node): boolean {
  if (node.type !== "CallExpression") return false;
  const { callee } = node;
  return (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier" &&
    callee.property.name === "class"
  );
}

/**
 * The expression that holds a class string's whole class list: the outermost merge call, array,
 * template or branch around it, up to an Effect UI builder's `.class(...)` call. A view's other
 * calls, such as `.children(...)`, hold several elements, so the climb stops there.
 */
function classListOf(node: ESTree.Node): ESTree.Node {
  let list = node;
  for (let { parent } = node; parent !== null; parent = parent.parent) {
    if (parent.type === "CallExpression") {
      if (isMergeCall(parent)) {
        list = parent;
        continue;
      }
      return isClassCall(parent) ? parent : list;
    }
    if (!JOINING_PARENTS.has(parent.type) && !BRANCHING_PARENTS.has(parent.type)) break;
    list = parent;
  }
  return list;
}

/** A node and its ancestors up to the class list that holds it. */
function pathTo(node: ESTree.Node, list: ESTree.Node): ReadonlySet<ESTree.Node> {
  const path = new Set<ESTree.Node>();
  for (let at: ESTree.Node | null = node; at !== null; at = at.parent) {
    path.add(at);
    if (at === list) break;
  }
  return path;
}

/**
 * Whether `cover` renders whenever the class string on `owner`'s path does: every expression between
 * `cover` and the list renders all it holds, or is a branch whose operand on the way also holds the
 * owner. A branch's other arm, an operand of `&&` or `||` the owner sits outside, an object key and an
 * argument of a call other than a merge function may each be left out, so they cover nothing outside.
 */
function rendersWith(cover: ESTree.Node, owner: ReadonlySet<ESTree.Node>, list: ESTree.Node): boolean {
  for (let child = cover; child !== list;) {
    const { parent } = child;
    if (parent === null) return false;
    const joins =
      JOINING_PARENTS.has(parent.type) ||
      isMergeCall(parent) ||
      isClassCall(parent) ||
      (BRANCHING_PARENTS.has(parent.type) && owner.has(child));
    if (!joins) return false;
    child = parent;
  }
  return true;
}

/**
 * The variants that move a class off the element: `*` and `**` onto its children and descendants,
 * and the pseudo-elements.
 */
const RETARGETING = new Set([
  "*",
  "**",
  "before",
  "after",
  "backdrop",
  "placeholder",
  "file",
  "marker",
  "selection",
  "first-letter",
  "first-line",
  "details-content",
]);

/**
 * Whether a variant moves a class off the element: one `RETARGETING` lists, or an arbitrary variant
 * that names a descendant, a sibling or a pseudo-element, such as `[&>svg]` or `[&_p]`.
 */
function retargets(variant: string): boolean {
  return RETARGETING.has(variant) || /^\[.*(?:[_>+~]|::)/u.test(variant);
}

/** Where a class's variants move it, and the conditions that hold before and after each move. */
type Targets = {
  /** The variants that move it, in order. */
  readonly moves: string;
  /** The conditions on the element, then on the elements each move reaches. */
  readonly conditions: ReadonlyArray<ReadonlyArray<string>>;
};

/** A class's variants split at each one that moves it, such as `hover:*:data-open` as `[hover]`, `*`, `[data-open]`. */
function targetsOf(token: ClassToken): Targets {
  const moves: Array<string> = [];
  const conditions: Array<Array<string>> = [[]];
  for (const variant of token.variants) {
    if (retargets(variant)) {
      moves.push(variant);
      conditions.push([]);
    } else conditions.at(-1)?.push(variant);
  }
  return { moves: moves.join(":"), conditions };
}

/**
 * Whether `cover` is set wherever `token` is: both move to the same elements, and at each step every
 * condition of `cover` is also one of `token`'s.
 */
function appliesWherever(cover: ClassToken, token: ClassToken): boolean {
  const covering = targetsOf(cover);
  const covered = targetsOf(token);
  return (
    covering.moves === covered.moves &&
    covering.conditions.every((held, step) =>
      held.every((variant) => covered.conditions[step]?.includes(variant) === true)
    )
  );
}

/**
 * A `starting:` translate or scale that sets one axis is declared beside `starting:` classes that set
 * the other, under the same variants or fewer, such as `motion-safe:starting:translate-0` beside
 * `motion-safe:starting:-translate-y-1.5`.
 *
 * Tailwind's `translate-y-2` sets `--tw-translate-y` alone and writes
 * `translate: var(--tw-translate-x) var(--tw-translate-y)`; `scale-x-95` does the same for `scale`,
 * and a `-z-` utility reads both. The `--tw-*` axis variables are registered with an initial value,
 * but WebKit does not apply a registered initial value inside `@starting-style`. There the unset
 * axis makes the property invalid at computed-value time, so it starts at its initial `none` and
 * the enter transition does not run. A both-axes class sets each variable itself, and the one-axis
 * class then moves its own axis. The class list is the expression a class string belongs to, such
 * as all the arguments of one `cn(...)` call or one builder's `.class(...)` call. Only the classes
 * that render whenever the one-axis class does count: those outside every branch, and those in the
 * branch arms that hold it. A cover must reach the same elements, so `starting:translate-0` does not
 * cover `*:starting:translate-y-2` on the children.
 */
export const startingTransformBothAxes: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require both axes set beside a one-axis `starting:` translate or scale, which WebKit skips.",
    },
    messages: {
      oneAxis:
        "`{{token}}` sets one axis of `{{property}}` in `@starting-style`. WebKit does not apply a registered property's initial value there, so the unset axis makes `{{property}}` invalid and the enter transition does not run. Add a `starting:` class that sets both axes under the same variants or fewer, such as `{{example}}`.",
    },
    schema: [],
  },
  create(context) {
    if (isTestFile(context.filename)) return {};
    const check = (node: ESTree.Node): void => {
      const text = staticText(node);
      if (text === undefined) return;
      const oneAxis = classesOf(text)
        .map(axisClass)
        .filter((found): found is AxisClass => found?.axes.length === 1);
      if (oneAxis.length === 0) return;
      const list = classListOf(node);
      const owner = pathTo(node, list);
      const covers = descendants(context, list, "this-function")
        .filter((candidate) => rendersWith(candidate, owner, list))
        .flatMap((candidate) => classesOf(staticText(candidate) ?? ""))
        .map(axisClass)
        .filter((found) => found !== undefined);
      for (const { token, parsed, property } of oneAxis) {
        const set = covers
          .filter((cover) => cover.property === property && appliesWherever(cover.parsed, parsed))
          .flatMap((cover) => cover.axes);
        if (READ_AXES.every((axis) => set.includes(axis))) continue;
        context.report({ node, messageId: "oneAxis", data: { token, property, example: EXAMPLE[property] } });
      }
    };
    return { Literal: check, TemplateElement: check };
  },
};
