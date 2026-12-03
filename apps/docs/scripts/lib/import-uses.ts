/**
 * Where a module uses its imported bindings: each reference to an import, the member it reads when
 * the import is a namespace, and how it uses the binding. Evaluating a module reads the exports that
 * are a string or a `tv()` recipe, so it sees what a call paints when one of those exports holds the
 * call's result. Any other use, such as a call in a function body, a call whose result only a
 * private binding holds, an alias or a value passed on, can paint classes evaluation never sees, so
 * the token extraction reads the binding's module instead.
 *
 * A name a function, block or catch clause declares hides an import of the same name inside it. A
 * `var` counts as declared in its own block, not its whole function, so a call outside that block
 * still counts as a call to the import. That can only add a module the extraction reads.
 */

import { Visitor } from "oxc-parser";
import type {
  ArrowFunctionExpression,
  BindingPattern,
  Class,
  Expression,
  Function,
  IdentifierReference,
  MemberExpression,
  ParamPattern,
  Program,
  PropertyKey,
  Statement,
} from "oxc-parser";

/** One use of an imported binding. */
export type ImportUse = {
  /** The importer's local name for the binding. */
  readonly local: string;
  /** The property the use reads off the binding, such as `x` in `ns.x`, or null for a bare use. */
  readonly member: string | null;
  /**
   * How the use reaches the binding: `call` calls it, or the member it reads, directly, where an
   * export evaluation reads holds the result; `extend` passes it as the `extend` option of a `tv()`
   * recipe this module exports; `reference` is any other use.
   */
  readonly kind: "call" | "extend" | "reference";
};

/**
 * The style helpers that only join the classes their caller passes, so the classes of a call in
 * their arguments reach their result.
 */
export const CLASS_JOINERS: ReadonlySet<string> = new Set(["cn", "mergeClassName", "tv"]);

/** Node types whose subtree is a type, which binds nothing at runtime. */
const TYPE_NODES = [
  "TSTypeAnnotation",
  "TSTypeAliasDeclaration",
  "TSInterfaceDeclaration",
  "TSTypeParameterDeclaration",
  "TSTypeParameterInstantiation",
  "ImportDeclaration",
] as const;

function patternNames(pattern: BindingPattern | ParamPattern): readonly string[] {
  switch (pattern.type) {
    case "Identifier":
      return [pattern.name];
    case "AssignmentPattern":
      return patternNames(pattern.left);
    case "RestElement":
      return patternNames(pattern.argument);
    case "TSParameterProperty":
      return patternNames(pattern.parameter);
    case "ArrayPattern":
      return pattern.elements.flatMap((element) => (element === null ? [] : patternNames(element)));
    case "ObjectPattern":
      return pattern.properties.flatMap((property) =>
        patternNames(property.type === "RestElement" ? property.argument : property.value)
      );
  }
}

/** The names a list of statements declares in the block that holds them. */
function declaredNames(statements: readonly Statement[]): readonly string[] {
  return statements.flatMap((statement) => {
    const declaration =
      statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration"
        ? statement.declaration
        : statement;
    switch (declaration?.type) {
      case "VariableDeclaration":
        return declaration.declarations.flatMap((declarator) => patternNames(declarator.id));
      case "FunctionDeclaration":
      case "ClassDeclaration":
        return declaration.id === null ? [] : [declaration.id.name];
      default:
        return [];
    }
  });
}

/**
 * The identifier a call calls directly: the callee itself, or the object of a callee that reads one
 * static member, such as `ns` in `ns.metricHeight()`. A longer chain, or a computed member, calls
 * something the identifier only leads to.
 */
function directCallee(callee: Expression): IdentifierReference | null {
  const node = unwrap(callee);
  if (node.type === "Identifier") {
    return node;
  }
  if (node.type === "MemberExpression" && !node.computed) {
    const object = unwrap(node.object);
    return object.type === "Identifier" ? object : null;
  }
  return null;
}

/** An expression without the parentheses, optional chain and type assertions around it. */
function unwrap(expression: Expression): Expression {
  let node: Expression = expression;
  for (;;) {
    switch (node.type) {
      case "ChainExpression":
      case "ParenthesizedExpression":
      case "TSNonNullExpression":
      case "TSAsExpression":
      case "TSSatisfiesExpression":
      case "TSTypeAssertion":
        node = node.expression;
        break;
      default:
        return node;
    }
  }
}

function staticMemberName(computed: boolean, property: MemberExpression["property"]): string | null {
  if (!computed && property.type === "Identifier") {
    return property.name;
  }
  return null;
}

/** The identifier a `tv()` call passes as the `extend` option of its options object, if any. */
function tvExtend(expression: Expression): IdentifierReference | null {
  const call = unwrap(expression);
  if (call.type !== "CallExpression") {
    return null;
  }
  const callee = unwrap(call.callee);
  const options = call.arguments[0];
  if (
    callee.type !== "Identifier" ||
    callee.name !== "tv" ||
    options === undefined ||
    options.type === "SpreadElement"
  ) {
    return null;
  }
  const object = unwrap(options);
  if (object.type !== "ObjectExpression") {
    return null;
  }
  for (const property of object.properties) {
    if (
      property.type === "Property" &&
      !property.computed &&
      property.key.type === "Identifier" &&
      property.key.name === "extend" &&
      property.value.type === "Identifier"
    ) {
      return property.value;
    }
  }
  return null;
}

/** A module's module-scope values. */
type ModuleScopeValues = {
  /** The initializers of its exported bindings, and its default export's value. */
  readonly exported: readonly Expression[];
  /** The initializer of each binding it declares, exported or not, by name. */
  readonly bindings: ReadonlyMap<string, Expression>;
};

function moduleScopeValues(program: Program): ModuleScopeValues {
  const exported = new Set<string>();
  const bindings = new Map<string, Expression>();
  const values: Expression[] = [];
  const bind = (declaration: Statement, exportedHere: boolean): void => {
    if (declaration.type !== "VariableDeclaration") {
      return;
    }
    for (const declarator of declaration.declarations) {
      if (declarator.id.type !== "Identifier" || declarator.init === null) {
        continue;
      }
      bindings.set(declarator.id.name, declarator.init);
      if (exportedHere) {
        values.push(declarator.init);
      }
    }
  };
  for (const statement of program.body) {
    switch (statement.type) {
      case "VariableDeclaration":
        bind(statement, false);
        break;
      case "ExportNamedDeclaration":
        if (statement.declaration !== null) {
          bind(statement.declaration, true);
        }
        if (statement.source === null) {
          for (const specifier of statement.specifiers) {
            if (specifier.local.type === "Identifier") {
              exported.add(specifier.local.name);
            }
          }
        }
        break;
      case "ExportDefaultDeclaration": {
        const { declaration } = statement;
        if (declaration.type === "Identifier") {
          exported.add(declaration.name);
        } else if (
          declaration.type !== "FunctionDeclaration" &&
          declaration.type !== "ClassDeclaration" &&
          declaration.type !== "TSInterfaceDeclaration" &&
          declaration.type !== "TSDeclareFunction"
        ) {
          values.push(declaration);
        }
        break;
      }
      default:
        break;
    }
  }
  for (const name of exported) {
    const value = bindings.get(name);
    if (value !== undefined) {
      values.push(value);
    }
  }
  return { exported: values, bindings };
}

/**
 * The recipes passed as `extend` to the `tv()` calls whose results the module exports. Evaluating
 * the module enumerates those recipes, and with them the rows they extend. A `tv()` recipe the
 * module keeps private, or builds in a function body, paints only the rows its callers pick, which
 * evaluation never sees.
 */
function exportedRecipeExtends(exported: readonly Expression[]): readonly IdentifierReference[] {
  return exported.flatMap((value) => tvExtend(value) ?? []);
}

/** A call whose result evaluation reads, unless something else also reads a binding it passes through. */
type EvaluatedCall = {
  /** The identifier the call calls directly. */
  readonly callee: IdentifierReference;
  /** The module-scope bindings the walk followed from an export to reach the call. */
  readonly via: readonly string[];
};

/** The calls an export's evaluation reads, and the binding references the walk passed through. */
type EvaluatedCalls = {
  readonly calls: readonly EvaluatedCall[];
  readonly references: ReadonlySet<object>;
};

/**
 * The calls whose results evaluation reads: a call an exported value is, or one nested in a
 * template literal or in the arguments of a class joiner such as `tv()`, through the objects and
 * arrays of those arguments. The walk follows a module-scope binding it meets to its initializer,
 * and a method call, such as a slot's `recipe().box()`, to its receiver. A plain object or array an
 * export holds loads as neither a string nor a recipe, so evaluation reads none of its calls. Nor
 * does it see a call in a function, in a branch only one arm of which runs, or in the arguments of
 * any other call.
 */
function evaluatedCalls({ exported, bindings }: ModuleScopeValues): EvaluatedCalls {
  const calls: EvaluatedCall[] = [];
  const references = new Set<object>();
  const followed = new Set<string>();
  const visit = (expression: Expression, inJoiner: boolean, via: readonly string[]): void => {
    const node = unwrap(expression);
    switch (node.type) {
      case "Identifier": {
        const value = bindings.get(node.name);
        if (value === undefined) {
          return;
        }
        references.add(node);
        if (!followed.has(node.name)) {
          followed.add(node.name);
          visit(value, inJoiner, [...via, node.name]);
        }
        return;
      }
      case "TemplateLiteral":
        for (const part of node.expressions) visit(part, true, via);
        return;
      case "ObjectExpression":
        if (inJoiner) {
          for (const property of node.properties) {
            visit(property.type === "Property" ? property.value : property.argument, true, via);
          }
        }
        return;
      case "ArrayExpression":
        if (inJoiner) {
          for (const element of node.elements) {
            if (element !== null)
              visit(element.type === "SpreadElement" ? element.argument : element, true, via);
          }
        }
        return;
      case "CallExpression": {
        const callee = unwrap(node.callee);
        if (callee.type === "Identifier" && CLASS_JOINERS.has(callee.name)) {
          for (const argument of node.arguments) {
            visit(argument.type === "SpreadElement" ? argument.argument : argument, true, via);
          }
          return;
        }
        const called = directCallee(node.callee);
        if (called !== null) calls.push({ callee: called, via });
        if (callee.type === "MemberExpression" && !callee.computed) {
          visit(callee.object, inJoiner, via);
        }
        return;
      }
      default:
        return;
    }
  };
  for (const value of exported) visit(value, false, []);
  return { calls, references };
}

/**
 * Lists the uses of the given imported bindings in a module.
 *
 * @param program - The module's parsed program.
 * @param imports - The local names of the module's imported runtime bindings.
 * @returns Each use of one of them that no inner declaration hides.
 */
export function importUses(program: Program, imports: ReadonlySet<string>): readonly ImportUse[] {
  const uses: ImportUse[] = [];
  if (imports.size === 0) {
    return uses;
  }
  const scopes: ReadonlySet<string>[] = [];
  let typeDepth = 0;
  const skipped = new WeakSet<object>();
  const members = new WeakMap<object, string | null>();
  const values = moduleScopeValues(program);
  const evaluated = evaluatedCalls(values);
  const extended = new WeakSet<object>(exportedRecipeExtends(values.exported));
  // A module-scope binding something reads outside the walk from the exports, such as a function
  // body, hands its value to code evaluation never runs.
  const declarations = new WeakSet<object>();
  const leaked = new Set<string>();
  // Whether a call counts waits for the walk to see every reference, so uses are kept with their node.
  const found: { readonly node: object; readonly use: ImportUse }[] = [];

  const enterScope = (names: readonly string[]): void => {
    scopes.push(new Set(names));
  };
  const exitScope = (): void => {
    scopes.pop();
  };
  const enterFunction = (node: Function | ArrowFunctionExpression): void => {
    const own = node.type === "FunctionExpression" && node.id !== null ? [node.id.name] : [];
    enterScope([...own, ...node.params.flatMap(patternNames)]);
  };
  const enterClass = (node: Class): void => {
    enterScope(node.type === "ClassExpression" && node.id !== null ? [node.id.name] : []);
  };
  const skipKey = (computed: boolean, key: PropertyKey | MemberExpression["property"]): void => {
    if (!computed) {
      skipped.add(key);
    }
  };

  const typeHandlers = Object.fromEntries(
    TYPE_NODES.flatMap((type) => [
      [type, () => (typeDepth += 1)],
      [`${type}:exit`, () => (typeDepth -= 1)],
    ])
  );

  new Visitor({
    ...typeHandlers,
    FunctionDeclaration: enterFunction,
    "FunctionDeclaration:exit": exitScope,
    FunctionExpression: enterFunction,
    "FunctionExpression:exit": exitScope,
    ArrowFunctionExpression: enterFunction,
    "ArrowFunctionExpression:exit": exitScope,
    ClassDeclaration: enterClass,
    "ClassDeclaration:exit": exitScope,
    ClassExpression: enterClass,
    "ClassExpression:exit": exitScope,
    PropertyDefinition: (node) => skipKey(node.computed, node.key),
    StaticBlock: (node) => enterScope(declaredNames(node.body)),
    "StaticBlock:exit": exitScope,
    MethodDefinition: (node) => skipKey(node.computed, node.key),
    BlockStatement: (node) => enterScope(declaredNames(node.body)),
    "BlockStatement:exit": exitScope,
    SwitchStatement: (node) =>
      enterScope(declaredNames(node.cases.flatMap((switchCase) => switchCase.consequent))),
    "SwitchStatement:exit": exitScope,
    ForStatement: (node) =>
      enterScope(node.init?.type === "VariableDeclaration" ? declaredNames([node.init]) : []),
    "ForStatement:exit": exitScope,
    ForInStatement: (node) =>
      enterScope(node.left.type === "VariableDeclaration" ? declaredNames([node.left]) : []),
    "ForInStatement:exit": exitScope,
    ForOfStatement: (node) =>
      enterScope(node.left.type === "VariableDeclaration" ? declaredNames([node.left]) : []),
    "ForOfStatement:exit": exitScope,
    CatchClause: (node) => enterScope(node.param === null ? [] : patternNames(node.param)),
    "CatchClause:exit": exitScope,
    LabeledStatement: (node) => skipped.add(node.label),
    BreakStatement: (node) => {
      if (node.label !== null) skipped.add(node.label);
    },
    ContinueStatement: (node) => {
      if (node.label !== null) skipped.add(node.label);
    },
    Property: (node) => skipKey(node.computed, node.key),
    MemberExpression: (node) => {
      skipKey(node.computed, node.property);
      if (node.object.type === "Identifier") {
        members.set(node.object, staticMemberName(node.computed, node.property));
      }
    },
    VariableDeclarator: (node) => declarations.add(node.id),
    ExportSpecifier: (node) => declarations.add(node.local),
    ExportDefaultDeclaration: (node) => {
      if (node.declaration.type === "Identifier") declarations.add(node.declaration);
    },
    Identifier: (node) => {
      if (typeDepth > 0 || skipped.has(node)) {
        return;
      }
      const hidden = scopes.some((scope) => scope.has(node.name));
      if (
        !hidden &&
        values.bindings.has(node.name) &&
        !declarations.has(node) &&
        !evaluated.references.has(node)
      ) {
        leaked.add(node.name);
      }
      if (hidden || !imports.has(node.name)) {
        return;
      }
      found.push({
        node,
        use: {
          local: node.name,
          member: members.get(node) ?? null,
          kind: extended.has(node) ? "extend" : "reference",
        },
      });
    },
  }).visit(program);
  const covered = new Set<object>(
    evaluated.calls.filter(({ via }) => !via.some((name) => leaked.has(name))).map(({ callee }) => callee)
  );
  for (const { node, use } of found) {
    uses.push(covered.has(node) ? { ...use, kind: "call" } : use);
  }
  return uses;
}
