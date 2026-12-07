import type { ESTree, Rule } from "@oxlint/plugins";
import { basename } from "node:path";

import { unwrap } from "../ast-walk.ts";
import { constantString } from "../static-text.ts";

/** A reader factory's name, such as `makeLocaleReader`. */
const FACTORY = /^make\w*Reader$/u;

/**
 * What ends the family name before a part's suffix, as in `Item.Root`. A PascalCase family name
 * never holds it, so `CommandDialog` cannot pass for a `Command` part.
 */
const PART_DELIMITER = ".";

/**
 * The family name a module's readers carry: its file name in PascalCase, `Combobox` for
 * `combobox.ts` and `CommandDialog` for `command-dialog.ts`.
 *
 * @param filename - The linted file's path.
 * @returns The family name.
 */
const familyOf = (filename: string): string =>
  basename(filename)
    .replace(/\.[cm]?[jt]sx?$/u, "")
    .split("-")
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join("");

/** The callee's name for a plain call or a member call, `undefined` for anything else. */
const calleeName = (callee: ESTree.Node): string | undefined => {
  const node = unwrap(callee);
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression" && node.property.type === "Identifier") return node.property.name;
  return undefined;
};

/**
 * Whether a reader's name belongs to the family: the family name itself, or the family name, the
 * delimiter and a part's suffix.
 */
const inFamily = (name: string, family: string): boolean =>
  name === family || (name.startsWith(`${family}${PART_DELIMITER}`) && name.length > family.length + 1);

/** Whether the call is a `const` declarator's whole initializer at module scope. */
const atModuleScope = (call: ESTree.Node): boolean => {
  const declarator = call.parent;
  if (declarator?.type !== "VariableDeclarator" || declarator.init !== call) return false;
  const declaration = declarator.parent;
  if (declaration.type !== "VariableDeclaration" || declaration.kind !== "const") return false;
  const owner = declaration.parent;
  return (
    owner.type === "Program" || (owner.type === "ExportNamedDeclaration" && owner.parent.type === "Program")
  );
};

/**
 * Effect UI fails a view that draws two children at one path, and a child's path is its component's
 * name and key. A reader component shared by two Fuse families puts an unkeyed instance of each at
 * one path, so each family makes its own through a `make…Reader` factory: once, as a module-scope
 * `const`, so the component keeps its identity across renders, and named by a string literal that
 * is the module's name in PascalCase, so two modules' readers never share a name.
 *
 * Scope: a call whose callee, or member property, matches `make…Reader`, and the factory's own
 * declaration is not a call. A module that needs two readers gives each a part's suffix after the
 * module's name and a `.`, as in `Item.Root` and `Item.Separator`. A prefix alone is not enough:
 * `command-dialog.ts`'s `CommandDialog` would pass in `command.ts`.
 */
export const readerFamily: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require each `make…Reader` call to be a module-scope `const` named by a literal that is its module's name, or that name, a `.` and a part.",
    },
    messages: {
      scope:
        "Make `{{factory}}`'s reader once, as a module-scope `const`. A reader made in a render is a new component each time, and loses its state.",
      family:
        "Name `{{factory}}`'s reader with the string literal `{{family}}`, this module's name, or `{{family}}.` and a part, so no other module's reader shares its child path.",
    },
    schema: [],
  },
  create(context) {
    const family = familyOf(context.filename);
    return {
      CallExpression(node) {
        const factory = calleeName(node.callee);
        if (factory === undefined || !FACTORY.test(factory)) return;
        if (!atModuleScope(node)) context.report({ node, messageId: "scope", data: { factory } });
        const first = node.arguments[0];
        const name =
          first === undefined || first.type === "SpreadElement" ? undefined : constantString(first);
        if (name === undefined || !inFamily(name, family) || first?.type !== "Literal")
          context.report({ node, messageId: "family", data: { factory, family } });
      },
    };
  },
};
