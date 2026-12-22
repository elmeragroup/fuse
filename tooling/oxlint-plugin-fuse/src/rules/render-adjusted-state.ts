import type { Context, ESTree, Rule, Variable } from "@oxlint/plugins";

import { enclosingFunction, functionNameOf, unwrap } from "../ast-walk.ts";
import { calleeName, evaluate, variableOf } from "../resolve.ts";

/** When a call runs: while its component or hook renders, or later, as in an event or an effect. */
type Phase = "render" | "outside";

/**
 * A `useState` cell whose setter runs both during render and outside it takes
 * `useRenderAdjustedState` from `packages/fuse/src/hooks/use-render-adjusted-state.ts`. React keeps
 * the last state it rendered on a queue the committed render shares with one it later discards, and
 * a `useState` setter called outside render may compute its result from it. The hook's module
 * explains the failure.
 *
 * The rule reads each use of the setter that `const [state, setState] = useState(...)` binds. A call
 * runs during render when it sits in the function that calls `useState`, in a function that is
 * called where it is written, or in a named function of the file, `useCallback` included, that is
 * itself called during render. Any other call runs outside, and so may a setter or named function
 * passed as a value, such as to a `ref`, an event prop or a hook's return. A dependency list only
 * names a function, so it does not count. A cell set only during render keeps `useState`.
 *
 * The rule reads one file. It misses a hook that returns a function which sets the state, when a
 * component in another file calls that function during render, as Chart's surface calls `revise`
 * from `useOptionHandoff`. The hook's file does not show when its caller runs the function, and the
 * caller's file does not show which hook keeps the state. Such a hook takes `useRenderAdjustedState`
 * by review. The rule also counts a call in a callback passed to another function, such as
 * `forEach` or `useMemo`, as outside render.
 */
export const renderAdjustedState: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `useRenderAdjustedState` for state whose setter runs both during render and outside it.",
    },
    messages: {
      mixed:
        "`{{setter}}` runs both during render and outside it. When React discards a render, a `useState` setter can read the state that render set, so a later event or effect drops or misapplies its update. Use `useRenderAdjustedState` from `packages/fuse/src/hooks/use-render-adjusted-state.ts`.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!callsHook(context, node, "useState")) return;
        const setter = boundSetter(node);
        const home = enclosingFunction(node);
        const variable = setter === undefined ? undefined : variableOf(context, setter);
        if (variable === undefined || home === null) return;
        const phases = phasesOf(context, variable, home, new Set());
        if (phases.has("render") && phases.has("outside")) {
          context.report({ node: node.callee, messageId: "mixed", data: { setter: variable.name } });
        }
      },
    };
  },
};

/** Whether a call may call the named React hook, whatever import or alias it arrives through. */
function callsHook(context: Context, call: ESTree.CallExpression, hook: string): boolean {
  return evaluate(context, call.callee).some((callee) => calleeName(callee) === hook);
}

/** The setter a `useState` call's array pattern binds. */
function boundSetter(call: ESTree.CallExpression) {
  const holder = call.parent;
  if (holder.type !== "VariableDeclarator" || holder.id.type !== "ArrayPattern") return undefined;
  const setter = holder.id.elements[1];
  return setter?.type === "Identifier" ? setter : undefined;
}

/**
 * When the function a binding holds may run, over every use of the binding.
 *
 * @param context - The rule context.
 * @param variable - The setter, or a named function that reaches it.
 * @param home - The component or hook that calls `useState`.
 * @param seen - The bindings already read, so functions that call each other end the walk.
 * @returns The phases, empty for a function nothing uses.
 */
function phasesOf(
  context: Context,
  variable: Variable,
  home: ESTree.Node,
  seen: Set<Variable>
): ReadonlySet<Phase> {
  const phases = new Set<Phase>();
  if (seen.has(variable)) return phases;
  seen.add(variable);
  for (const { identifier, init } of variable.references) {
    const parent = identifier.parent;
    if (init === true || parent.type === "TSTypeQuery") continue;
    if (inDependencyList(context, identifier)) continue;
    if (parent.type === "CallExpression" && parent.callee === identifier) {
      for (const phase of callPhases(context, parent, home, seen)) phases.add(phase);
    } else {
      phases.add("outside");
    }
  }
  return phases;
}

/** When a call runs, from the function it sits in. */
function callPhases(
  context: Context,
  call: ESTree.Node,
  home: ESTree.Node,
  seen: Set<Variable>
): ReadonlySet<Phase> {
  const fn = enclosingFunction(call);
  if (fn === null || fn === home) return new Set([fn === home ? "render" : "outside"]);
  const holder = fn.parent;
  if (holder?.type === "CallExpression" && unwrap(holder.callee) === fn) {
    return callPhases(context, holder, home, seen);
  }
  const memoized =
    holder?.type === "CallExpression" &&
    holder.arguments[0] === fn &&
    callsHook(context, holder, "useCallback");
  const name = functionNameOf(memoized ? holder : fn);
  const variable = name?.type === "Identifier" ? variableOf(context, name) : undefined;
  return variable === undefined ? new Set(["outside"]) : phasesOf(context, variable, home, seen);
}

/** Whether an identifier is an entry of a hook's dependency list, as in `useMemo(make, [set])`. */
function inDependencyList(context: Context, identifier: ESTree.Node): boolean {
  const list = identifier.parent;
  const call = list?.parent;
  return (
    list?.type === "ArrayExpression" &&
    call?.type === "CallExpression" &&
    call.arguments.length > 1 &&
    call.arguments.at(-1) === list &&
    evaluate(context, call.callee).some((callee) => /^use[A-Z]/u.test(calleeName(callee) ?? ""))
  );
}
