import type { Context, ESTree, Rule } from "@oxlint/plugins";

import { propertyKeyName } from "../ast-names.ts";
import { descendants, isFunction, unwrap } from "../ast-walk.ts";
import { callsKitComponent } from "../effect-ui.ts";
import { evaluate, isMutated, variableOf } from "../resolve.ts";

/*
 * The rule guards against a forgotten forward, not a hidden one, so it reads a bounded class of
 * code and follows nothing further. It reads inline object literals, inline functions, and an
 * identifier bound once, by a parameter or by a direct `const`, including a key or the rest
 * element of an object pattern that a parameter or a `const` declares. A name no scope declares,
 * as in the tests, reads as bound once.
 *
 * Where it must read and cannot, it reports `unreadable`: the kit call's options, its `view`, and
 * the binding the options spread, which no code writes and whose rest pattern names neither key.
 * A call in the view whose options are an inline literal that names `view` is a layer. A call whose
 * options are a `const` bound to such a literal, or a literal that names `view` only through a
 * literal it spreads, is reported `inline`. A `view` that is an inline function, or a `const`
 * bound to one, is opened.
 *
 * Limits, which the rule does not report:
 * - Layer options or a layer's `view` reached any other way: a member read such as
 *   `Positioner(h, variants[mode])` or `view: variants.view`, a key or rest element destructured
 *   from a value, a conditional, a second binding, a call's result, a parameter, a `function`
 *   declaration, or a binding written later, such as `let { positioner } = config;
 *   positioner ??= {…}`.
 * - A write through a call, such as `Object.assign(kit, { onFailure: undefined })`.
 * - A `view` that the spread binding holds through a rest pattern of a literal, such as
 *   `const { props, ...kit } = { ...options, view }`.
 * - A kit `view` that is a parameter or a destructured key reads as the consumer's view passed
 *   through, so a layer that a local helper's caller passes in is not opened.
 */

/** Fuse's owner of the forward, `internal/failure-boundary.ts`, as a relative import names it. */
const FAILURE_BOUNDARY_MODULE = /^\.{1,2}\/(?:.*\/)?failure-boundary(?:\.ts)?$/u;

/** The keys a component call's options name its failure boundary by. */
const BOUNDARY_KEYS: ReadonlySet<string> = new Set(["fallback", "onFailure"]);

type ObjectExpression = Extract<ESTree.Node, { readonly type: "ObjectExpression" }>;
type ObjectPattern = Extract<ESTree.Node, { readonly type: "ObjectPattern" }>;
type Member = ObjectExpression["properties"][number] | ObjectPattern["properties"][number];
type Identifier = Extract<ESTree.Node, { readonly type: "Identifier" }>;

/**
 * How the file binds an identifier it binds once: as a `parameter`, one with a `default`, a `const`
 * with its initializer, a `key` or the `rest` element of an object pattern a parameter or a `const`
 * declares, or as a `global` no scope declares. Any other binding, such as a `let`, a key with a
 * default or a nested pattern, is `undefined`.
 */
type Declaration =
  | { readonly kind: "parameter" | "default" | "global" }
  | { readonly kind: "const"; readonly init: ESTree.Node }
  | { readonly kind: "key" | "rest"; readonly pattern: ObjectPattern };

const declarationOf = (context: Context, identifier: Identifier): Declaration | undefined => {
  const variable = variableOf(context, identifier);
  if (variable === undefined) return { kind: "global" };
  const [definition, ...more] = variable.defs;
  if (definition === undefined || more.length > 0) return undefined;
  const isConst =
    definition.type === "Variable" &&
    definition.parent?.type === "VariableDeclaration" &&
    definition.parent.kind === "const";
  if (definition.type !== "Parameter" && !isConst) return undefined;
  const { parent } = definition.name;
  if (parent.type === "VariableDeclarator")
    return parent.init === null ? undefined : { kind: "const", init: parent.init };
  if (isFunction(parent)) return { kind: "parameter" };
  if (parent.type === "AssignmentPattern" && isFunction(parent.parent)) return { kind: "default" };
  const member =
    parent.type === "RestElement" || (parent.type === "Property" && parent.value === definition.name)
      ? parent
      : undefined;
  const pattern = member?.parent;
  if (member === undefined || pattern?.type !== "ObjectPattern") return undefined;
  const holder = pattern.parent.type === "AssignmentPattern" ? pattern.parent.parent : pattern.parent;
  if (holder.type !== "VariableDeclarator" && !isFunction(holder)) return undefined;
  return { kind: member.type === "RestElement" ? "rest" : "key", pattern };
};

/** Whether a pattern destructures a function's parameter that has no default. */
const isParameterPattern = (pattern: ObjectPattern): boolean => isFunction(pattern.parent);

/**
 * Whether code writes a binding after its declaration: assigns it again, or changes its value in
 * place, such as `a.onFailure = undefined` or `delete a.view`.
 */
const isWritten = (context: Context, identifier: Identifier): boolean => {
  const variable = variableOf(context, identifier);
  return (
    variable !== undefined &&
    (isMutated(variable) || variable.references.some((reference) => reference.isWrite() && !reference.init))
  );
};

/** What a value holds: itself, or the initializer of a `const` that binds it directly. */
const heldBy = (context: Context, node: ESTree.Node): ESTree.Node => {
  const value = unwrap(node);
  const declaration = value.type === "Identifier" ? declarationOf(context, value) : undefined;
  return declaration?.kind === "const" ? unwrap(declaration.init) : value;
};

/** The function a value is, written inline or bound directly by a `const`. */
const functionOf = (context: Context, node: ESTree.Node): ESTree.Node | undefined => {
  const value = heldBy(context, node);
  return isFunction(value) ? value : undefined;
};

/** The object literal a value is, written inline or bound directly by a `const`. */
const literalOf = (context: Context, node: ESTree.Node): ObjectExpression | undefined => {
  const value = heldBy(context, node);
  return value.type === "ObjectExpression" ? value : undefined;
};

/** Whether a member names `view`. */
const isView = (member: Member): boolean => member.type === "Property" && propertyKeyName(member) === "view";

/** Whether a member may set `fallback` or `onFailure`: by either name, or by a computed key. */
const namesBoundary = (member: Member): boolean => {
  if (member.type !== "Property") return false;
  const key = propertyKeyName(member);
  return key === undefined || BOUNDARY_KEYS.has(key);
};

/** Whether a literal names `view`, as its own property or through a literal it spreads. */
const namesView = (context: Context, literal: ObjectExpression): boolean =>
  literal.properties.some(
    (member) =>
      isView(member) ||
      (member.type === "SpreadElement" &&
        (literalOf(context, member.argument)?.properties.some(isView) ?? false))
  );

/** The `view` values a literal names as its own properties. */
const viewsOf = (literal: ObjectExpression): ESTree.Node[] =>
  literal.properties.flatMap((member) =>
    member.type === "Property" && isView(member) ? [member.value] : []
  );

/**
 * The functions a kit call's `view` opens, or `unreadable`. A function opens. The consumer's view
 * passed through, a parameter or a key of a pattern with no default that no code writes, opens
 * none.
 */
const kitViewFunctions = (context: Context, node: ESTree.Node): ESTree.Node[] | "unreadable" => {
  const fn = functionOf(context, node);
  if (fn !== undefined) return [fn];
  const value = unwrap(node);
  if (value.type !== "Identifier" || isWritten(context, value)) return "unreadable";
  const kind = declarationOf(context, value)?.kind;
  return kind === "parameter" || kind === "global" || kind === "key" ? [] : "unreadable";
};

/**
 * Every node a kit call's view functions reach, into the functions they hold, and into each
 * function the `view` of a literal among them names.
 */
const viewNodes = (context: Context, roots: ReadonlyArray<ESTree.Node>): ESTree.Node[] => {
  const reached = new Set<ESTree.Node>();
  const queue = [...roots];
  for (let root = queue.pop(); root !== undefined; root = queue.pop())
    for (const node of descendants(context, root, "into-functions")) {
      if (reached.has(node)) continue;
      reached.add(node);
      if (node.type !== "Property" || node.parent.type !== "ObjectExpression" || !isView(node)) continue;
      const fn = functionOf(context, node.value);
      if (fn !== undefined && !reached.has(fn)) queue.push(fn);
    }
  return [...reached];
};

/** The functions a nested kit call's inline `view` opens, which its own check judges. */
const nestedViews = (context: Context, call: ESTree.CallExpression): ESTree.Node[] => {
  const options = call.arguments[1];
  const literal = options === undefined ? undefined : literalOf(context, options);
  return (literal === undefined ? [] : viewsOf(literal)).flatMap((value) => functionOf(context, value) ?? []);
};

/**
 * Every call a kit call's views reach, except what the views of the kit calls nested in them
 * reach, which their own check judges.
 */
const ownedCalls = (
  context: Context,
  call: ESTree.CallExpression,
  roots: ESTree.Node[]
): ESTree.CallExpression[] => {
  const reached = viewNodes(context, roots);
  const nested = new Set(
    reached.flatMap((node) =>
      node.type === "CallExpression" && node !== call && callsKitComponent(context, node)
        ? viewNodes(context, nestedViews(context, node))
        : []
    )
  );
  return reached.filter(
    (node): node is ESTree.CallExpression =>
      node.type === "CallExpression" && node !== call && !nested.has(node)
  );
};

/** The identifier `failureBoundary(<identifier>)` forwards, with `failureBoundary` from its owner. */
const forwarded = (context: Context, node: ESTree.Node): Identifier | undefined => {
  const call = unwrap(node);
  if (call.type !== "CallExpression" || call.callee.type !== "Identifier" || call.arguments.length !== 1)
    return undefined;
  const callees = evaluate(context, call.callee);
  const imported =
    callees.length > 0 &&
    callees.every(
      (value) =>
        value.kind === "import" &&
        value.imported === "failureBoundary" &&
        FAILURE_BOUNDARY_MODULE.test(value.source)
    );
  const [argument] = call.arguments;
  const target = argument === undefined ? undefined : unwrap(argument);
  return imported && target?.type === "Identifier" ? target : undefined;
};

/**
 * The identifier a kit call's options spread, with the functions its `view` opens: `none` when the
 * options carry no pair or are a parameter, or a key or rest element of a parameter's pattern with
 * no default, that no code writes and whose rest names neither key, or `unreadable` for any other shape
 * than an inline literal with one spread, of an identifier or of `failureBoundary` of one, before
 * every `view`, no `fallback` or `onFailure` by name, and a `view` `kitViewFunctions` reads. No
 * code writes the identifier, a rest pattern it comes from names neither key, and a `const` that
 * binds it to a literal names no `view` there, nor in a literal that literal spreads.
 */
const sourceOf = (
  context: Context,
  call: ESTree.CallExpression
): { readonly source: Identifier; readonly roots: ESTree.Node[] } | "none" | "unreadable" => {
  const options = call.arguments[1];
  if (options === undefined) return "none";
  const literal = unwrap(options);
  if (literal.type === "Identifier" && !isWritten(context, literal)) {
    const declaration = declarationOf(context, literal);
    if (
      declaration?.kind === "parameter" ||
      declaration?.kind === "default" ||
      (declaration?.kind === "key" && isParameterPattern(declaration.pattern)) ||
      (declaration?.kind === "rest" &&
        isParameterPattern(declaration.pattern) &&
        !declaration.pattern.properties.some(namesBoundary))
    )
      return "none";
  }
  if (literal.type !== "ObjectExpression") return "unreadable";
  const { properties } = literal;
  const spreads = properties.filter((member) => member.type === "SpreadElement");
  if (spreads.length === 0 && !properties.some(namesBoundary)) return "none";
  const [spread] = spreads;
  if (spreads.length !== 1 || spread === undefined || properties.some(namesBoundary)) return "unreadable";
  const argument = unwrap(spread.argument);
  const source = argument.type === "Identifier" ? argument : forwarded(context, argument);
  const first = properties.findIndex(isView);
  if (
    source === undefined ||
    isWritten(context, source) ||
    (first !== -1 && first < properties.indexOf(spread))
  )
    return "unreadable";
  const declaration = declarationOf(context, source);
  const held = declaration?.kind === "const" ? literalOf(context, declaration.init) : undefined;
  if (
    declaration === undefined ||
    (declaration.kind === "rest" && declaration.pattern.properties.some(namesBoundary)) ||
    (held !== undefined && namesView(context, held))
  )
    return "unreadable";
  const views = viewsOf(literal).map((value) => kitViewFunctions(context, value));
  if (views.includes("unreadable")) return "unreadable";
  return { source, roots: views.flatMap((fns) => (fns === "unreadable" ? [] : fns)) };
};

/**
 * Whether a call's options literal hands its view the kit call's pair. Its last spread forwards the
 * source, or, for a nested kit call, spreads any identifier, and no property after it names either
 * key.
 */
const handsOn = (
  context: Context,
  literal: ObjectExpression,
  source: Identifier,
  nestedKit: boolean
): boolean => {
  const { properties } = literal;
  const last = properties.findLastIndex((member) => member.type === "SpreadElement");
  const spread = properties[last];
  if (spread?.type !== "SpreadElement") return false;
  const argument = unwrap(spread.argument);
  const target = forwarded(context, argument);
  const passes =
    (nestedKit && argument.type === "Identifier") ||
    (target !== undefined &&
      (variableOf(context, target) ?? target.name) === (variableOf(context, source) ?? source.name));
  return passes && !properties.slice(last + 1).some(namesBoundary);
};

/**
 * What a call in a kit view owes: `unforwarded` when an inline literal it takes names its own
 * `view` and does not hand on the pair, `inline` when a literal it takes names a `view` only
 * through a spread, or a `const` it takes is bound to a literal that names one, or nothing.
 */
const verdictOf = (
  context: Context,
  call: ESTree.CallExpression,
  source: Identifier
): "inline" | "unforwarded" | undefined => {
  const nestedKit = callsKitComponent(context, call);
  let verdict: "unforwarded" | undefined;
  for (const argument of call.arguments) {
    const value = unwrap(argument);
    const literal = literalOf(context, value);
    if (literal === undefined || !namesView(context, literal)) continue;
    if (literal !== value || !literal.properties.some(isView)) return "inline";
    if (!handsOn(context, literal, source, nestedKit)) verdict = "unforwarded";
  }
  return verdict;
};

/**
 * Effect UI makes every component call a failure boundary, and the innermost component whose view
 * throws shows its own `fallback` and sends its own `onFailure`. A Fuse layer drawn in a kit view
 * runs the consumer's view, so it spreads `failureBoundary` of the binding the kit call spreads, and
 * sets neither key after it. A nested kit call may spread its own options instead.
 */
export const noEffectUnforwardedFailure: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forward a kit call's `fallback` and `onFailure` to every layer drawn in its view, through `failureBoundary`.",
    },
    messages: {
      unforwarded:
        "Spread `failureBoundary(kit)` of the binding the kit call spreads into this call, and set no `fallback` or `onFailure` and no spread after it. Otherwise a throw in its view leaves it blank, and the consumer's `fallback` and `onFailure` never run.",
      inline:
        "Write this call's options as an object literal in the call that names its own `view`, so the rule can check that they forward the kit call's `fallback` and `onFailure`.",
      unreadable:
        "Write this kit call's options as an object literal in the call that spreads one binding, or `failureBoundary` of one, before every `view` and names no `fallback` or `onFailure`. Declare that binding once, as a parameter, a `const` or a rest element whose pattern names neither key, and never write it. Pass `view` as an inline function, a `const` bound to one, or the consumer's view passed through as a parameter or a key, with no default, so the rule can check the layers in it.",
    },
    schema: [],
  },
  create(context) {
    const reported = new Set<ESTree.Node>();
    const report = (node: ESTree.CallExpression, messageId: "unforwarded" | "inline" | "unreadable") => {
      if (reported.has(node)) return;
      reported.add(node);
      context.report({ node: node.callee, messageId });
    };
    return {
      CallExpression(node) {
        if (!callsKitComponent(context, node)) return;
        const read = sourceOf(context, node);
        if (read === "none") return;
        if (read === "unreadable") return report(node, "unreadable");
        for (const call of ownedCalls(context, node, read.roots)) {
          const verdict = verdictOf(context, call, read.source);
          if (verdict !== undefined) report(call, verdict);
        }
      },
    };
  },
};
