import type { Context, ESTree, Rule } from "@oxlint/plugins";

import { descendants } from "../ast-walk.ts";
import { HTML_MODULE, importedFrom } from "../effect-ui.ts";
import { calleeName, entryFor, evaluate } from "../resolve.ts";
import type { Alt } from "../resolve.ts";

const COMPONENT = new Set(["component"]);

function isKitComponent(value: Alt): boolean {
  switch (value.kind) {
    case "import":
      // Both facades pass the kit's render-scoped parts through their own views.
      return (
        value.source === "effect/ui/kit" ||
        (value.imported === "FieldFrame" && /\/field-frame(?:\.ts)?$/u.test(value.source)) ||
        (value.imported === "datePickerCore" && /\/date-picker-core(?:\.ts)?$/u.test(value.source))
      );
    case "member":
      return isKitComponent(value.object);
    case "call":
      // Schema factories such as makeSelect return the kit component.
      return isKitComponent(value.callee);
    default:
      return false;
  }
}

function isReader(context: Context, value: Alt): boolean {
  // These two readers are declared in the shared overlay module, outside the file being linted.
  if (value.kind === "import" && /\/overlay-exclusion(?:\.ts)?$/u.test(value.source))
    return value.imported === "OverlayDismissal" || value.imported === "OverlayExclusion";
  if (value.kind !== "call") return false;
  const factory = calleeName(value.callee);
  if (factory === "makeOverlayExclusionReader" || factory === "makeLocaleReader") return true;
  if (value.callee.kind !== "member" || value.callee.key !== "make") return false;
  const component = value.callee.object;
  if (component.kind !== "call" || !importedFrom(context, component.node.callee, HTML_MODULE, COMPONENT))
    return false;
  const [config] = component.node.arguments;
  return (
    config !== undefined &&
    evaluate(context, config).some(
      (options) =>
        options.kind === "object" &&
        options.entries.some(
          (entry) => entry._tag === "property" && (entry.key === "reads" || entry.key === "shares")
        )
    )
  );
}

function kitViews(context: Context, call: ESTree.CallExpression): ESTree.Node[] {
  const options = call.arguments[1];
  if (options === undefined || !evaluate(context, call.callee).some(isKitComponent)) return [];
  return evaluate(context, options).flatMap((object) => {
    const view = entryFor(object, "view");
    if (view === undefined || view === "unknown") return [];
    return evaluate(context, view.value).flatMap((fn) => (fn.kind === "function" ? [fn.fn] : []));
  });
}

/** A reader can redraw independently, after the kit parts captured by its view have expired. */
export const noEffectReaderInKitView: Rule = {
  meta: {
    type: "problem",
    docs: { description: "Keep independently rendering readers outside a kit component's view." },
    messages: {
      reader: "Draw the reader around the kit call. Its view can redraw after the kit parts expire.",
    },
    schema: [],
  },
  create(context) {
    const reported = new Set<ESTree.Node>();
    return {
      CallExpression(node) {
        for (const view of kitViews(context, node)) {
          for (const child of descendants(context, view, "into-functions")) {
            if (child.type !== "CallExpression" || reported.has(child)) continue;
            if (evaluate(context, child.callee).some((value) => isReader(context, value))) {
              reported.add(child);
              context.report({ node: child.callee, messageId: "reader" });
            }
          }
        }
      },
    };
  },
};
