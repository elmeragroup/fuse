import type { Context, ESTree } from "@oxlint/plugins";

import type { Alt } from "./resolve.ts";
import { entryFor, evaluate } from "./resolve.ts";

/** The names `vitest` exports its `vi` object under. */
const VI_EXPORTS: ReadonlySet<string> = new Set(["vi", "vitest"]);

/**
 * Whether a value is Vitest's `vi` object, imported from `vitest` as `vi` or `vitest`.
 *
 * @param value - One alternative of an evaluated expression.
 * @returns Whether it is Vitest's `vi`.
 */
export function isVitestVi(value: Alt): boolean {
  return value.kind === "import" && value.source === "vitest" && VI_EXPORTS.has(value.imported);
}

/**
 * Whether a value is `vi.useFakeTimers` from `vitest`.
 *
 * @param value - One alternative of an evaluated callee.
 * @returns Whether it is Vitest's `vi.useFakeTimers`.
 */
export function isUseFakeTimers(value: Alt): boolean {
  return value.kind === "member" && value.key === "useFakeTimers" && isVitestVi(value.object);
}

/**
 * Whether `vi.useFakeTimers(options)` surely fakes `Date` alone, in every options alternative: its
 * `toFake` is a non-empty list of `"Date"` and nothing after it may replace that list.
 *
 * @param context - The rule context the options are evaluated in.
 * @param call - The `vi.useFakeTimers` call.
 * @returns Whether every alternative of the call's options fakes `Date` and nothing else.
 */
export function fakesDateOnly(context: Context, call: ESTree.CallExpression): boolean {
  const [options] = call.arguments;
  if (options === undefined) return false;
  return evaluate(context, options).every((alternative) => {
    const entry = entryFor(alternative, "toFake");
    if (entry === undefined || entry === "unknown") return false;
    return evaluate(context, entry.value).every(
      (list) =>
        list.kind === "array" &&
        list.elements.length > 0 &&
        list.elements.every(
          (element) =>
            element._tag === "element" &&
            element.node !== null &&
            evaluate(context, element.node).every((name) => name.kind === "string" && name.value === "Date")
        )
    );
  });
}
