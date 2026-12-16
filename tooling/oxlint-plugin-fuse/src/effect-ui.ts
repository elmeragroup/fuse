import type { Context, ESTree, Variable } from "@oxlint/plugins";

import { memberProperty, nameChain, propertyKeyName } from "./ast-names.ts";
import { isFunction, unwrap } from "./ast-walk.ts";
import { entryFor, evaluate, variableOf } from "./resolve.ts";
import type { Alt } from "./resolve.ts";

/*
 * What the Effect UI rules read off a file: the import an expression or a type resolves to, and
 * where a builder comes from. Every judgment follows a binding to its import or its declaration
 * through `resolve.ts`, so an alias or a renamed import counts and a local value of the same name
 * does not.
 */

/** Effect UI's View module. */
export const VIEW_MODULE = "effect/ui/View";

/** Effect UI's Html module. */
export const HTML_MODULE = "effect/ui/html/Html";

/** Effect UI's kit, whose element types, such as `InputElement`, are Html's builders. */
const KIT_MODULE = "effect/ui/kit";

/** The modules whose functions return builders, elements or nodes, or take the view helper. */
const EFFECT_UI_MODULES: ReadonlySet<string> = new Set([VIEW_MODULE, HTML_MODULE, KIT_MODULE]);

/**
 * The types of View and Html that hold a builder, an element, a node or the view helper. Their
 * other types, such as `PointerPayload` or `Attributes`, hold none.
 */
const VIEW_TYPES: ReadonlySet<string> = new Set([
  "Child",
  "Children",
  "ContainerBuilder",
  "Content",
  "CustomElement",
  "CustomElementBuilder",
  "Element",
  "ElementBuilder",
  "Forward",
  "H",
  "Helper",
  "HelperBase",
  "Input",
  "Node",
  "Outlet",
  "PartTarget",
  "Shorthand",
  "SvgElement",
  "Tags",
  "Text",
  "VoidElement",
  "WithRequirements",
  "WithTags",
]);

/**
 * The kit's builder types: one per element a kit view function takes, such as `ButtonElement`,
 * and the avatar's `AvatarImg` and `AvatarSpan`. Its other types, such as `ButtonProps`, hold none.
 */
const KIT_BUILDER_TYPE = /(?:Element|^AvatarImg|^AvatarSpan)$/u;

/** The builder types of Fuse's builder bridge. */
const STYLED_TYPES: ReadonlySet<string> = new Set(["Keyed", "TagBuilder", "VoidTagBuilder"]);

/** The barrels that re-export a module as a namespace, such as `View` from `effect/ui`, by barrel. */
const BARRELS: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map([
  ["effect/ui", new Map([["View", VIEW_MODULE]])],
  ["effect/ui/html", new Map([["Html", HTML_MODULE]])],
]);

/**
 * The import a name takes, with a barrel's namespace read as its module's: `View` from `effect/ui`
 * is `effect/ui/View`'s namespace.
 */
const throughBarrel = (ref: ImportRef): ImportRef => {
  const module = BARRELS.get(ref.source)?.get(ref.imported);
  return module === undefined ? ref : { source: module, imported: "*" };
};

/**
 * The import an alternative is: an import, or a member read off a module's namespace, such as
 * `UI.View.build` after `import * as UI from "effect/ui"`.
 *
 * @param alternative - Any alternative.
 * @returns The import, or `undefined` for any other value.
 */
function importOf(alternative: Alt): ImportRef | undefined {
  if (alternative.kind === "import")
    return throughBarrel({ source: alternative.source, imported: alternative.imported });
  if (alternative.kind !== "member") return undefined;
  const namespace = importOf(alternative.object);
  return namespace?.imported === "*"
    ? throughBarrel({ source: namespace.source, imported: alternative.key })
    : undefined;
}

/** The builder bridge's functions that make a fresh builder from a tag name rather than decorate one. */
const FRESH_BRIDGE_BUILDERS: ReadonlySet<string> = new Set(["decorativeElement", "decorativeVoidElement"]);

/** Fuse's builder bridge, `internal/styled.ts`, as a relative import names it. */
const STYLED_MODULE = /^\.{1,2}\/(?:.*\/)?styled(?:\.ts)?$/u;

/** One import a value resolves to: its module and the name it takes, `*` for a namespace. */
type ImportRef = { readonly source: string; readonly imported: string };

/** Any identifier node. */
type Identifier = Extract<ESTree.Node, { readonly type: "Identifier" }>;

/**
 * Every import an expression may hold, by `resolve.ts`'s evaluation: `V.build` after
 * `import * as V from "effect/ui/View"`, `build` after `import { build as b }`, and `View.build`
 * after `import { View } from "effect/ui"` are all `effect/ui/View`'s `build`.
 *
 * @param context - The rule context.
 * @param node - Any expression.
 * @returns The imports among its alternatives.
 */
function importsOf(context: Context, node: ESTree.Node): ReadonlyArray<ImportRef> {
  return evaluate(context, node).flatMap((alternative) => {
    const ref = importOf(alternative);
    return ref === undefined ? [] : [ref];
  });
}

/**
 * The name an expression takes from `source` when one of its alternatives is an import of one of
 * `names` from it.
 *
 * @param context - The rule context.
 * @param node - Any expression.
 * @param source - The module.
 * @param names - The exports.
 * @returns The export's name, or `undefined`.
 */
export function importedFrom(
  context: Context,
  node: ESTree.Node,
  source: string,
  names: ReadonlySet<string>
): string | undefined {
  return importsOf(context, node).find((ref) => ref.source === source && names.has(ref.imported))?.imported;
}

/**
 * Whether a module is Fuse's builder bridge, `internal/styled.ts`, by its relative specifier.
 *
 * @param source - An import's module specifier.
 * @returns `true` for the bridge.
 */
const isStyledModule = (source: string): boolean => STYLED_MODULE.test(source);

/**
 * The single definition of the binding an identifier reads, or `undefined` for a global or a
 * binding defined more than once.
 */
const definitionOf = (context: Context, identifier: Identifier): Variable["defs"][number] | undefined => {
  const defs = variableOf(context, identifier)?.defs ?? [];
  return defs.length === 1 ? defs[0] : undefined;
};

/** The import a type-space identifier is bound by, or `undefined` for any other binding. */
const typeImportOf = (context: Context, identifier: Identifier): ImportRef | undefined => {
  const definition = definitionOf(context, identifier);
  const declaration = definition?.parent;
  if (definition?.type !== "ImportBinding" || declaration?.type !== "ImportDeclaration") return undefined;
  const specifier = definition.node;
  const source = declaration.source.value;
  if (specifier.type === "ImportNamespaceSpecifier") return { source, imported: "*" };
  if (specifier.type === "ImportDefaultSpecifier") return { source, imported: "default" };
  return specifier.type === "ImportSpecifier"
    ? { source, imported: nameChain(specifier.imported)?.[0] ?? "" }
    : undefined;
};

/**
 * Whether a type reference's head import, with the segments after it, names a builder, node or
 * view helper type of Effect UI's View, Html or kit module, or of Fuse's builder bridge. A
 * namespace is followed segment by segment, and a barrel's namespace is read as its module's, so
 * `UI.View.Element` after `import type * as UI from "effect/ui"` counts.
 */
const isViewTypeImport = (head: ImportRef, rest: ReadonlyArray<string>): boolean => {
  let ref = throughBarrel(head);
  for (const segment of rest) {
    if (ref.imported !== "*") break;
    ref = throughBarrel({ source: ref.source, imported: segment });
  }
  if (ref.source === VIEW_MODULE || ref.source === HTML_MODULE) return VIEW_TYPES.has(ref.imported);
  if (ref.source === KIT_MODULE) return KIT_BUILDER_TYPE.test(ref.imported);
  return isStyledModule(ref.source) && STYLED_TYPES.has(ref.imported);
};

/** The global types that take any object as a key, a builder or a node included. */
const ANY_OBJECT: ReadonlySet<string> = new Set(["Object", "WeakKey"]);

/**
 * Whether a binding is a global: unbound, or declared by the config's `env` with no definition in
 * the file, as `env: { builtin: true }` declares `Object`.
 */
const isGlobal = (variable: Variable | undefined): boolean =>
  variable === undefined || variable.defs.length === 0;

/**
 * The walker behind `namesViewType` and `holdsViewValue`. With `includeAnyObject`, a type that
 * takes any object, `object` or the global `Object` or `WeakKey`, also matches.
 *
 * @param context - The rule context.
 * @param type - Any type node.
 * @param includeAnyObject - Whether a type that takes any object matches.
 * @param seen - The aliases and type parameters on the walk, so a cycle ends.
 */
const matchesViewType = (
  context: Context,
  type: ESTree.TSType,
  includeAnyObject: boolean,
  seen: ReadonlySet<ESTree.Node>
): boolean => {
  if (type.type === "TSObjectKeyword") return includeAnyObject;
  if (type.type === "TSUnionType" || type.type === "TSIntersectionType")
    return type.types.some((member) => matchesViewType(context, member, includeAnyObject, seen));
  if (type.type === "TSIndexedAccessType") return matchesViewType(context, type.objectType, false, seen);
  if (type.type !== "TSTypeReference") return false;
  let head: ESTree.Node = type.typeName;
  while (head.type === "TSQualifiedName") head = head.left;
  if (head.type !== "Identifier") return false;
  const ref = typeImportOf(context, head);
  if (ref !== undefined) return isViewTypeImport(ref, (nameChain(type.typeName) ?? []).slice(1));
  if (head !== type.typeName) return false;
  if (includeAnyObject && ANY_OBJECT.has(head.name) && isGlobal(variableOf(context, head))) return true;
  const declaration = definitionOf(context, head)?.node;
  if (declaration === undefined || seen.has(declaration)) return false;
  const next = new Set(seen).add(declaration);
  if (declaration.type === "TSTypeAliasDeclaration")
    return matchesViewType(context, declaration.typeAnnotation, includeAnyObject, next);
  if (declaration.type === "TSTypeParameter" && declaration.constraint !== null)
    return matchesViewType(context, declaration.constraint, includeAnyObject, next);
  return false;
};

/** Whether a module is the kit: its barrel, or one of its modules such as `effect/ui/kit/Field`. */
const isKitModule = (source: string): boolean => source === KIT_MODULE || source.startsWith(`${KIT_MODULE}/`);

/**
 * The kit's naming, which tells a component from the rest, as its barrel's module comment states:
 * a component is exported by its own name, which starts upper case, such as `Field`, and a module
 * that is not a component is exported as a namespace, such as `ListNavigation`, whose members are
 * utilities named lower case, such as `arrowKeys`. A Schema factory that makes a component is
 * `make` and the component's name, such as `makeSelect`. A few upper-case exports are not
 * components and still match, such as the mount factory `TrackDismissal` and the schema
 * `FieldProps`. Neither takes a `view`, so neither rule finds anything to check in a call of one.
 */
const KIT_COMPONENT_NAME = /^[A-Z]/u;
const KIT_FACTORY_NAME = /^make[A-Z]/u;

/**
 * The name of the kit export an alternative reads, the last segment of its path: `Field` for `Field`
 * from the barrel or from `effect/ui/kit/Field`, or for `Kit.Field`, and `arrowKeys` for
 * `ListNavigation.arrowKeys`. `undefined` for a namespace itself and any other value.
 */
const kitExportOf = (value: Alt): string | undefined => {
  if (value.kind === "import")
    return isKitModule(value.source) && value.imported !== "*" ? value.imported : undefined;
  return value.kind === "member" && kitExportOf(value.object) !== undefined ? value.key : undefined;
};

/** Whether an alternative is a kit Schema factory, such as `makeSelect`. */
const isKitFactory = (value: Alt): boolean => KIT_FACTORY_NAME.test(kitExportOf(value) ?? "");

/**
 * Whether an alternative is a component whose view gets render-scoped parts: a kit component, the
 * direct result of a kit Schema factory such as `makeSelect`, or one of the three Fuse components
 * that hand on the kit's parts or stand in for a missing kit module through their own views,
 * `FieldFrame`, `datePickerCore` and `InlineNavigation`. A kit export counts by the kit's naming in
 * `KIT_COMPONENT_NAME`, so a utility such as `ListNavigation.arrowKeys` does not.
 *
 * @param value - An alternative of a callee.
 * @returns `true` for such a component.
 */
export function isKitComponent(value: Alt): boolean {
  const kitExport = kitExportOf(value);
  if (kitExport !== undefined) return KIT_COMPONENT_NAME.test(kitExport);
  switch (value.kind) {
    case "import":
      return (
        (value.imported === "FieldFrame" && /\/field-frame(?:\.ts)?$/u.test(value.source)) ||
        (value.imported === "datePickerCore" && /\/date-picker-core(?:\.ts)?$/u.test(value.source)) ||
        (value.imported === "InlineNavigation" && /\/inline-navigation(?:\.ts)?$/u.test(value.source))
      );
    case "call":
      return isKitFactory(value.callee);
    default:
      return false;
  }
}

/**
 * The values a type query names: `typeof Field` by the evaluator, and `typeof Kit.Field` through the
 * import its head names, read segment by segment as `resolve.ts` reads a namespace's members.
 */
const queriedValues = (context: Context, query: Extract<ESTree.TSType, { type: "TSTypeQuery" }>): Alt[] => {
  const name = query.exprName;
  if (name.type === "Identifier") return evaluate(context, name);
  if (name.type !== "TSQualifiedName") return [];
  let head: ESTree.Node = name;
  while (head.type === "TSQualifiedName") head = head.left;
  const ref = head.type === "Identifier" ? typeImportOf(context, head) : undefined;
  if (ref === undefined) return [];
  let value: Alt = { kind: "import", ...ref };
  for (const key of (nameChain(name) ?? []).slice(1))
    value =
      value.kind === "import" && value.imported === "*"
        ? { kind: "import", source: value.source, imported: key }
        : { kind: "member", object: value, key };
  return [value];
};

/**
 * Whether a parameter's type names a kit component: `typeof X` of a component, or
 * `ReturnType<typeof X>` of a kit factory, by a name or a namespace's member such as `Kit.Field`,
 * directly or through local type aliases. `framedGroup` in `radio-group.ts` takes the group a
 * `makeRadioGroup` call created this way, as `KitRadioGroupOf<V>`.
 */
const namesKitType = (context: Context, type: ESTree.TSType, seen: ReadonlySet<ESTree.Node>): boolean => {
  if (type.type === "TSTypeQuery") return queriedValues(context, type).some(isKitComponent);
  if (type.type !== "TSTypeReference" || type.typeName.type !== "Identifier") return false;
  const name = type.typeName;
  if (name.name === "ReturnType" && isGlobal(variableOf(context, name))) {
    const argument = type.typeArguments?.params[0];
    return argument?.type === "TSTypeQuery" && queriedValues(context, argument).some(isKitFactory);
  }
  const declaration = definitionOf(context, name)?.node;
  if (declaration?.type !== "TSTypeAliasDeclaration" || seen.has(declaration)) return false;
  return namesKitType(context, declaration.typeAnnotation, new Set(seen).add(declaration));
};

/**
 * Whether a call's callee is a component `isKitComponent` places: by its value, or as a parameter
 * whose type names one.
 *
 * @param context - The rule context.
 * @param call - Any call.
 * @returns `true` for a call of such a component.
 */
export function callsKitComponent(context: Context, call: ESTree.CallExpression): boolean {
  if (evaluate(context, call.callee).some(isKitComponent)) return true;
  if (call.callee.type !== "Identifier") return false;
  const definition = definitionOf(context, call.callee);
  if (definition?.type !== "Parameter") return false;
  const annotation = definition.name.typeAnnotation?.typeAnnotation;
  return annotation !== undefined && namesKitType(context, annotation, new Set());
}

/**
 * The functions a kit call passes as its `view`, as far as the file shows them.
 *
 * @param context - The rule context.
 * @param call - Any call.
 * @returns The view functions, none for a call that `callsKitComponent` does not place.
 */
export function kitViews(context: Context, call: ESTree.CallExpression): ESTree.Node[] {
  const options = call.arguments[1];
  if (options === undefined || !callsKitComponent(context, call)) return [];
  return evaluate(context, options).flatMap((object) => {
    const view = entryFor(object, "view");
    if (view === undefined || view === "unknown") return [];
    return evaluate(context, view.value).flatMap((fn) => (fn.kind === "function" ? [fn.fn] : []));
  });
}

/**
 * Whether a type names an Effect UI view value: a builder, element, node or view helper type of
 * `effect/ui/View`, `effect/ui/html/Html` or `effect/ui/kit`, through a namespace, a barrel's
 * namespace or a named import under any local name, or a builder type of `internal/styled.ts` such
 * as `TagBuilder`. A local type alias and a type parameter's constraint are followed, an indexed
 * access such as `Html.H<Msg>["button"]` names one when its object does, and a union or an
 * intersection names one when any member does.
 *
 * @param context - The rule context.
 * @param type - Any type node.
 * @returns `true` for a type that holds a builder, an element, a node or the view helper.
 */
export function namesViewType(context: Context, type: ESTree.TSType): boolean {
  return matchesViewType(context, type, false, new Set());
}

/**
 * Whether a type can hold a view value: a type `namesViewType` places, or one that takes any
 * object, `object` or the global `Object` or `WeakKey`, directly, through a local alias or a type
 * parameter's constraint, or as a member of a union or an intersection.
 *
 * @param context - The rule context.
 * @param type - Any type node.
 * @returns `true` for a type whose values may be a builder, an element, a node or the view helper.
 */
export function holdsViewValue(context: Context, type: ESTree.TSType): boolean {
  return matchesViewType(context, type, true, new Set());
}

/**
 * Where a value comes from, as far as the file alone tells:
 *
 * - `fresh`: a builder Fuse made: from the view helper, such as `h.div`, with an Effect UI
 *   constructor, such as `new View.ElementBuilder("div")`, from a tag name through the bridge's
 *   `decorativeElement`, or held in a `const` typed as one.
 * - `part`: the builder a `p.part` layer of an `Html.component` decorates.
 * - `consumer`: the consumer's builder, by evidence: an `element` option, a parameter typed as a
 *   view value, a `forward` hook's node, or a parameter a builder method or a bridge helper drew.
 * - `parameter`: a parameter with no such evidence, which may be a builder or anything else.
 * - `node`: a node `View.build`, `View.toNode` or `View.children` built.
 * - `unknown`: anything else.
 */
export type Origin = "fresh" | "part" | "consumer" | "parameter" | "node" | "unknown";

/** The origin of several branches, most telling first: the consumer's, then a parameter's, then a node's. */
const either = (origins: ReadonlyArray<Origin>): Origin => {
  for (const origin of ["consumer", "parameter", "node", "unknown", "part"] as const)
    if (origins.includes(origin)) return origin;
  return "fresh";
};

/** The builder methods that return a copy of the same builder. */
const FLUENT: ReadonlySet<string> = new Set([
  "attr",
  "attrs",
  "checked",
  "children",
  "class",
  "disabled",
  "draggable",
  "dropTarget",
  "forward",
  "id",
  "key",
  "modal",
  "on",
  "onMount",
  "open",
  "popover",
  "prop",
  "props",
  "ref",
  "selected",
  "style",
  "value",
]);

/**
 * The fluent methods only a builder has among common values, so a parameter that calls one is a
 * builder. `on`, `open`, `value`, `id` and the like are common on other values.
 */
const BUILDER_ONLY: ReadonlySet<string> = new Set([
  "attr",
  "attrs",
  "children",
  "class",
  "dropTarget",
  "forward",
  "popover",
  "prop",
  "props",
]);

/** Effect UI's functions that turn a builder or view input into nodes before the runtime does. */
export const NODE_BUILDERS: ReadonlySet<string> = new Set(["build", "children", "toNode"]);

/** The option a Fuse part or a kit part takes the consumer's builder in. */
const ELEMENT = "element";

/** The view helper's name, as a parameter and as a member such as `ctx.h`. */
const HELPER = "h";

/** Whether a node names the view helper: `h`, or a member `h` such as `ctx.h`. */
const isHelper = (node: ESTree.Node): boolean => {
  const chain = nameChain(unwrap(node));
  return chain?.at(-1) === HELPER || chain?.[0] === "Html";
};

/**
 * The call that takes `fn` as an argument and calls the named method, such as `.forward(fn)`.
 *
 * @param fn - A function node.
 * @param method - The method's name.
 * @returns The call, or `undefined`.
 */
const callbackOf = (fn: ESTree.Node, method: string): ESTree.CallExpression | undefined => {
  const call = fn.parent;
  if (call?.type !== "CallExpression" || !call.arguments.some((argument) => argument === fn))
    return undefined;
  return memberProperty(call.callee) === method ? call : undefined;
};

/** The key a destructuring pattern binds an identifier under, such as `element` in `{ element: control }`. */
const destructuredKey = (identifier: Identifier): string | undefined => {
  const parent = identifier.parent;
  const property = parent.type === "AssignmentPattern" ? parent.parent : parent;
  return property.type === "Property" && property.parent.type === "ObjectPattern"
    ? propertyKeyName(property)
    : undefined;
};

/**
 * Whether a call is `p.part(…)` on the first parameter of the `parts` function an `Html.component`'s
 * `make` takes, so the layer it adds is the component's own.
 *
 * @param context - The rule context.
 * @param call - Any call.
 * @returns `true` for a part of an `Html.component`.
 */
function isComponentPartCall(context: Context, call: ESTree.CallExpression): boolean {
  const callee = unwrap(call.callee);
  if (callee.type !== "MemberExpression" || memberProperty(callee) !== "part") return false;
  const receiver = unwrap(callee.object);
  if (receiver.type !== "Identifier") return false;
  const definition = definitionOf(context, receiver);
  const parts = definition?.node;
  if (definition?.type !== "Parameter" || parts === undefined || !isFunction(parts)) return false;
  const [first] = parts.params;
  if (first?.type !== "Identifier" || first.name !== receiver.name) return false;
  return placesOf(context, parts).some((place) => isComponentParts(context, place));
}

/**
 * Where a function's value goes: the function itself, and each reference to the `const` or the
 * declaration that names it.
 */
const placesOf = (context: Context, fn: ESTree.Node): ReadonlyArray<ESTree.Node> => {
  const parent = fn.parent;
  const name =
    fn.type === "FunctionDeclaration"
      ? fn.id
      : parent?.type === "VariableDeclarator" && parent.id.type === "Identifier"
        ? parent.id
        : null;
  if (name === null) return [fn];
  const references = variableOf(context, name)?.references ?? [];
  return [fn, ...references.map((reference) => reference.identifier)];
};

/** Whether a value is the `parts` option of an `Html.component`'s `make`. */
const isComponentParts = (context: Context, value: ESTree.Node): boolean => {
  const property = value.parent;
  if (property?.type !== "Property" || property.value !== value || propertyKeyName(property) !== "parts")
    return false;
  const make = property.parent.parent;
  if (make?.type !== "CallExpression" || memberProperty(make.callee) !== "make") return false;
  const owner = make.callee.type === "MemberExpression" ? make.callee.object : undefined;
  return (
    owner !== undefined &&
    evaluate(context, owner).some((alternative: Alt) => {
      if (alternative.kind !== "call") return false;
      const callee = importOf(alternative.callee);
      return callee?.source === HTML_MODULE && callee.imported === "component";
    })
  );
};

/**
 * Whether a function is the decoration of a component's part: passed to `p.part`, inline or
 * through a `const` or a declaration's name.
 */
const decoratesPart = (context: Context, fn: ESTree.Node): boolean =>
  placesOf(context, fn).some((place) => {
    const call = place.parent;
    return (
      call?.type === "CallExpression" &&
      call.arguments.some((argument) => argument === place) &&
      isComponentPartCall(context, call)
    );
  });

/**
 * Makes the resolver of where a value comes from, by these steps:
 *
 * 1. A fluent builder call, such as `.attr` or `.children`, follows its builder. One only a builder
 *    has, such as `.attrs` or `.forward`, makes a parameter the consumer's builder.
 * 2. A call that returns the builder it takes follows that builder: its options object's
 *    `element`, else its first argument besides the view helper. Such a call is a function of
 *    Effect UI, a decorating helper of Fuse's builder bridge, such as `styled`, `Item.Media`, a
 *    part `p.part` made, or a part of a parts record a function takes, such as `menu.item(…)` or a
 *    destructured `trigger(…)`. The first two make a parameter the consumer's builder. Any other
 *    call, such as a local `rowOf(element)`, returns a value the file does not place.
 * 3. A nullish, logical or conditional expression takes its most telling branch.
 * 4. A `const` follows its initializer, or is fresh when typed as a view value and its initializer
 *    tells nothing, and a key destructured from one is the consumer's builder when the key is
 *    `element`, whatever the local name.
 * 5. A parameter is a part's builder in the decoration `p.part` takes, a `forward` hook's node
 *    takes the hook's builder unless Fuse made it, a parameter typed as a view value or
 *    destructured from `element` is the consumer's, and any other is a `parameter`.
 * 6. A member read off the view helper, an Effect UI constructor's `new` and a builder the bridge
 *    makes from a tag name, such as `decorativeElement("span")`, are fresh, a read of `element` is
 *    the consumer's, and a call to a View function that builds nodes is a `node`.
 *
 * @param context - The rule context.
 * @returns The resolver.
 */
export function makeOriginResolver(context: Context): (node: ESTree.Node) => Origin {
  const origin = (node: ESTree.Node, seen: ReadonlySet<ESTree.Node>): Origin => {
    const expression = unwrap(node);
    if (seen.has(expression)) return "unknown";
    const next = new Set(seen).add(expression);
    switch (expression.type) {
      case "LogicalExpression":
        return either([origin(expression.left, next), origin(expression.right, next)]);
      case "ConditionalExpression":
        return either([origin(expression.consequent, next), origin(expression.alternate, next)]);
      case "Identifier":
        return identifierOrigin(expression, next);
      case "MemberExpression":
        return memberOrigin(expression);
      case "CallExpression":
        return callOrigin(expression, next);
      case "NewExpression":
        return importsOf(context, expression.callee).some((ref) => EFFECT_UI_MODULES.has(ref.source))
          ? "fresh"
          : "unknown";
      default:
        return "unknown";
    }
  };

  const memberOrigin = (member: ESTree.MemberExpression): Origin => {
    if (isHelper(member.object)) return "fresh";
    if (propertyKeyName({ key: member.property, computed: member.computed }) === ELEMENT) return "consumer";
    return "unknown";
  };

  /** A parameter with evidence of a builder is the consumer's builder. */
  const confirmed = (found: Origin): Origin => (found === "parameter" ? "consumer" : found);

  const callOrigin = (call: ESTree.CallExpression, seen: ReadonlySet<ESTree.Node>): Origin => {
    const callee = unwrap(call.callee);
    const method = memberProperty(callee);
    if (callee.type === "MemberExpression" && method !== undefined && FLUENT.has(method)) {
      const found = origin(callee.object, seen);
      return BUILDER_ONLY.has(method) ? confirmed(found) : found;
    }
    if (callee.type === "MemberExpression" && isHelper(callee.object)) return "fresh";
    const imports = importsOf(context, callee);
    if (imports.some((ref) => ref.source === VIEW_MODULE && NODE_BUILDERS.has(ref.imported))) return "node";
    if (imports.some((ref) => isStyledModule(ref.source) && FRESH_BRIDGE_BUILDERS.has(ref.imported)))
      return "fresh";
    // Every other call into the builder bridge decorates the builder it takes or reads a value off it.
    const bridged = imports.some((ref) => EFFECT_UI_MODULES.has(ref.source) || isStyledModule(ref.source));
    if (bridged) return confirmed(decoratedOrigin(call, seen));
    return isPartCall(callee) ? decoratedOrigin(call, seen) : "unknown";
  };

  /**
   * Whether a callee is a part that returns the builder it takes: `Item.Media`, a part `p.part`
   * made and a `const` holds, or a part of a parts record a function takes, as a method of a
   * parameter or a parameter itself, such as `menu.item` or a destructured `trigger`.
   */
  const isPartCall = (callee: ESTree.Node): boolean => {
    if (nameChain(callee)?.join(".") === "Item.Media") return true;
    const holder = callee.type === "MemberExpression" ? unwrap(callee.object) : callee;
    if (holder.type !== "Identifier" || holder.name === HELPER) return false;
    const definition = definitionOf(context, holder);
    if (definition?.type === "Parameter") return true;
    const init =
      definition?.type === "Variable" && definition.node.type === "VariableDeclarator"
        ? definition.node.init
        : null;
    return callee === holder && init?.type === "CallExpression" && isComponentPartCall(context, init);
  };

  const decoratedOrigin = (call: ESTree.CallExpression, seen: ReadonlySet<ESTree.Node>): Origin => {
    for (const argument of call.arguments) {
      if (argument.type !== "ObjectExpression") continue;
      for (const property of argument.properties) {
        if (property.type === "Property" && propertyKeyName(property) === ELEMENT)
          return origin(property.value, seen);
      }
    }
    const first = call.arguments.find((argument) => argument.type !== "SpreadElement" && !isHelper(argument));
    return first === undefined || first.type === "SpreadElement" || first.type === "ObjectExpression"
      ? "unknown"
      : origin(first, seen);
  };

  const identifierOrigin = (identifier: Identifier, seen: ReadonlySet<ESTree.Node>): Origin => {
    const definition = definitionOf(context, identifier);
    if (definition === undefined) return "unknown";
    if (definition.type === "Parameter") return parameterOrigin(definition.name, definition.node, seen);
    if (definition.type !== "Variable") return "unknown";
    const declarator = definition.node;
    const declaration = definition.parent;
    if (declarator.type !== "VariableDeclarator" || declaration?.type !== "VariableDeclaration")
      return "unknown";
    if (declaration.kind !== "const" || declarator.init === null) return "unknown";
    if (declarator.id.type === "Identifier") {
      const found = origin(declarator.init, seen);
      const annotation = declarator.id.typeAnnotation?.typeAnnotation;
      const typed = annotation !== undefined && namesViewType(context, annotation);
      return typed && (found === "unknown" || found === "parameter") ? "fresh" : found;
    }
    // A key destructured from an object, as `element` in `const { element: control } = options`.
    return destructuredKey(definition.name) === ELEMENT ? "consumer" : "unknown";
  };

  const parameterOrigin = (binding: Identifier, fn: ESTree.Node, seen: ReadonlySet<ESTree.Node>): Origin => {
    if (binding.name === HELPER) return "unknown";
    const direct = isFunction(fn) && fn.params.some((param) => param === binding || param === binding.parent);
    if (direct && fn.params[0] === binding && decoratesPart(context, fn)) return "part";
    const forward = callbackOf(fn, "forward");
    if (direct && forward?.callee.type === "MemberExpression") {
      const receiver = origin(forward.callee.object, seen);
      return receiver === "fresh" || receiver === "part" ? receiver : "consumer";
    }
    if (!direct) return destructuredKey(binding) === ELEMENT ? "consumer" : "parameter";
    const annotation = binding.typeAnnotation?.typeAnnotation;
    if (annotation === undefined) return "parameter";
    return namesViewType(context, annotation) ? "consumer" : "unknown";
  };

  return (node) => origin(node, new Set());
}
