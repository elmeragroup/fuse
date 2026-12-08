import type { ESTree, Rule } from "@oxlint/plugins";

import { moduleExportName } from "../ast-names.ts";
import { VIEW_MODULE, importedFrom } from "../effect-ui.ts";
import { requiredOptions } from "../rule-options.ts";

/** Effect UI's functions that turn a builder or view input into nodes before the runtime does. */
const BUILDERS: ReadonlySet<string> = new Set(["build", "children", "toNode"]);

/** Fuse's own walk over built nodes, in `internal/view-tree.ts`. */
const VIEW_TREE = /(?:^|\/)view-tree(?:\.ts)?$/u;

/** The modules that may build nodes, each a path relative to the repo root. */
type NoEffectVnodeBuildOptions = { readonly allow: ReadonlyArray<string> };

/**
 * A Fuse part decorates the builder it takes and returns it, so the consumer and the kit can still
 * chain onto it. A module that builds the node itself, through `View.build`, `View.children` or
 * `View.toNode`, or walks built nodes through `internal/view-tree.ts`, reads markup before the
 * runtime draws it: it rewrites or drops what the consumer passed, or builds a kit part to read it
 * and throws the result away. The config lists the internal modules that may, each a helper whose
 * job is to draw a node Fuse made itself, such as an icon, or a tracked debt.
 *
 * Scope: a call whose callee resolves to `effect/ui/View`'s `build`, `children` or `toNode`, through
 * a namespace import under any name, a computed key such as `View["build"]`, or a renamed import;
 * a call argument that resolves to one, such as `nodes.map(View.toNode)`; a named import of one;
 * and an import of `view-tree`; in any file the `allow` option does not list. A local value named
 * `View` is not Effect UI's.
 */
export const noEffectVnodeBuild: Rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Forbid building Effect UI nodes by hand outside the internal modules the config lists.",
    },
    messages: {
      build:
        "Return the decorated builder instead of building it with `{{name}}`. Wrap the consumer's element through `forward` or append decorative children; to read the element, use `withForward` in `internal/styled.ts`.",
      tree: "Leave walking built nodes to the internal modules the config lists. Compose the consumer's parts instead of reading them back.",
    },
    schema: [
      {
        type: "object",
        properties: { allow: { type: "array", items: { type: "string" } } },
        required: ["allow"],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const { allow } = requiredOptions<NoEffectVnodeBuildOptions>(context);
    const filename = context.filename.replaceAll("\\", "/");
    if (allow.some((path) => filename === path || filename.endsWith(`/${path}`))) return {};
    return {
      CallExpression(node) {
        const name = importedFrom(context, node.callee, VIEW_MODULE, BUILDERS);
        if (name !== undefined) context.report({ node, messageId: "build", data: { name: `View.${name}` } });
        // One passed as a callback, such as `nodes.map(View.toNode)`, builds each node it is given.
        for (const argument of node.arguments) {
          const passed = importedFrom(context, argument, VIEW_MODULE, BUILDERS);
          if (passed !== undefined)
            context.report({ node: argument, messageId: "build", data: { name: `View.${passed}` } });
        }
      },
      ImportDeclaration(node: ESTree.ImportDeclaration) {
        if (VIEW_TREE.test(node.source.value)) {
          context.report({ node, messageId: "tree" });
          return;
        }
        if (node.source.value !== VIEW_MODULE) return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") continue;
          const name = moduleExportName(specifier.imported);
          if (BUILDERS.has(name)) context.report({ node: specifier, messageId: "build", data: { name } });
        }
      },
    };
  },
};
