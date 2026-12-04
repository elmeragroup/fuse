import type { ESTree, Rule } from "@oxlint/plugins";

import { attrCallSlot, jsxAttributeSlot, propertySlot } from "../data-slot.ts";
import { declaredParts } from "../part-table.ts";
import { requiredOptions } from "../rule-options.ts";
import { isTestFile } from "../source-file.ts";

/** The roles module, relative to the linter's working directory or absolute. */
type DeclaredDensityRoleOptions = { readonly roles: string };

/**
 * Every `data-slot` a library module writes, as a `data-slot` or `dataSlot` JSX attribute, a
 * `data-slot`, `dataSlot` or `slot` object key (props objects, `useRender` state and Effect UI's
 * `.attrs({...})`), or an Effect UI `.attr("data-slot", ...)` call, has a density role in
 * `PART_DENSITY`, so both renderers write their slot names from one table. The table drives the docs' parts-by-role tables and the theme studio, so
 * a part missing from it is a part no density decision covers.
 */
export const declaredDensityRole: Rule = {
  meta: {
    type: "problem",
    docs: { description: "Require a PART_DENSITY role for every data-slot a module writes." },
    messages: {
      undeclared:
        "Declare a density role for `{{slot}}` in its component's packages/fuse-core/src/theme/tokens/density-roles/<component>.ts, then run `pnpm --filter @elmeragroup/fuse-core generate:density-roles`, which writes PART_DENSITY.",
      table: "The density role table cannot be read: {{reason}}",
    },
    schema: [
      {
        type: "object",
        properties: { roles: { type: "string" } },
        required: ["roles"],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    if (isTestFile(context.filename)) return {};
    const { roles } = requiredOptions<DeclaredDensityRoleOptions>(context);
    const check = (node: ESTree.Node, slot: string | undefined): void => {
      if (slot === undefined) return;
      const declared = declaredParts(context.cwd, roles, "PART_DENSITY");
      if (declared instanceof Error) {
        context.report({ node, messageId: "table", data: { reason: declared.message } });
      } else if (!declared.has(slot)) {
        context.report({ node, messageId: "undeclared", data: { slot } });
      }
    };
    return {
      JSXAttribute(attribute) {
        check(attribute, jsxAttributeSlot(attribute));
      },
      Property(property) {
        check(property, propertySlot(property));
      },
      CallExpression(call) {
        check(call, attrCallSlot(call));
      },
    };
  },
};
