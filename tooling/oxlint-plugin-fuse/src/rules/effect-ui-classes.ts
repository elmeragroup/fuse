import type { ESTree, Rule } from "@oxlint/plugins";
import { plugin as shadcn } from "@shadcn/lint";

/** shadcn's unknown-class rule, which reads JSX class attributes and calls to a merge function. */
const unknownClasses = shadcn.rules["no-unknown-classes"];

/**
 * shadcn's raw-color rule, which owns a color utility the project's theme does not declare, such as
 * `fill-secondry-soft`: the unknown-class rule leaves a color typo whose nearest class is a color to
 * it.
 */
const rawColors = shadcn.rules["no-raw-colors"];

/** The merge function shadcn's rule reads by default, under which a `.class(...)` call is checked. */
const MERGE_FUNCTION = "cn";

/** Whether `node` calls a builder's `class` method, as Effect UI's `h.div.class("w-full")` does. */
function isClassCall(node: ESTree.CallExpression): boolean {
  const { callee } = node;
  return (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier" &&
    callee.property.name === "class"
  );
}

/**
 * Effect UI writes classes through builder member calls, such as `h.div.class("w-full")`, which
 * `shadcn/no-unknown-classes` does not read: it checks JSX and calls to a plain function name.
 * This rule runs shadcn's own check on each `.class(...)` call, handed to it as a call to `cn` with
 * the same arguments, so a class Tailwind does not know is reported at its string, with shadcn's
 * message and suggestion, against the same project and settings (#1374). Where the config also
 * runs it on core's SVG trees, a `class` entry of an attribute object, such as
 * `{ class: "fill-secondary-soft" }`, is checked the same way. Each class string also goes through
 * `shadcn/no-raw-colors`, which checks a color utility against the colors the project's theme
 * declares, so a misspelled theme color is reported too.
 */
export const effectUiClasses: Rule = {
  meta: {
    type: "problem",
    hasSuggestions: true,
    docs: {
      description:
        "Disallow classes Tailwind does not know in Effect UI's `.class(...)` calls and in SVG tree data.",
    },
    messages: { ...unknownClasses.meta.messages, ...rawColors.meta.messages },
    schema: [],
  },
  create(context) {
    const checks = [unknownClasses.create(context), rawColors.create(context)].flatMap((visitors) =>
      "CallExpression" in visitors ? [visitors.CallExpression] : []
    );
    // Typed as shadcn's visitor, which takes the node as data.
    const check: (typeof checks)[number] = (call) => {
      for (const visit of checks) visit(call);
    };
    return {
      CallExpression(node) {
        if (!isClassCall(node)) return;
        check({ ...node, callee: { ...node.callee, type: "Identifier", name: MERGE_FUNCTION } });
      },
      Property(node) {
        // A `class` entry of an object literal, as core's SVG trees write an element's classes.
        const { key } = node;
        const named =
          (key.type === "Identifier" && key.name === "class") ||
          (key.type === "Literal" && key.value === "class");
        if (node.computed || !named || node.parent.type !== "ObjectExpression") return;
        check({
          type: "CallExpression",
          callee: {
            type: "Identifier",
            name: MERGE_FUNCTION,
            range: node.range,
            start: node.start,
            end: node.end,
          },
          arguments: [node.value],
          optional: false,
          range: node.range,
          start: node.start,
          end: node.end,
          parent: node.parent,
        });
      },
    };
  },
};
