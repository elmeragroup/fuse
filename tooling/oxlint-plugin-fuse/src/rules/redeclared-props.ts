import type { Rule } from "@oxlint/plugins";
import { globSync } from "node:fs";
import { resolve } from "node:path";
import type {
  IntersectionTypeNode,
  ParameterDeclaration,
  SourceFile,
  TypeNode,
  TypeReferenceNode,
} from "typescript/ast";
import {
  isBindingElement,
  isStringLiteral,
  isFunctionDeclaration,
  isIdentifier,
  isIntersectionTypeNode,
  isObjectBindingPattern,
  isPropertySignatureDeclaration,
  isTypeAliasDeclaration,
  isTypeLiteralNode,
  isTypeReferenceNode,
  isTypeQueryNode,
} from "typescript/ast/is";
import { createFileSystemLayer } from "typescript/fs";
import { API, JsxEmit, ModuleKind, ModuleResolutionKind, SignatureKind, SymbolFlags } from "typescript/sync";
import type { Checker, Project } from "typescript/sync";

import { existingOverrides } from "../redeclared-prop-contracts.ts";
import { isTestFile } from "../source-file.ts";

type Problem = {
  readonly prop: string;
  readonly offset: number;
  readonly messageId: "narrowed" | "missingDefault";
};

function original(type: TypeNode): TypeNode {
  if (isTypeReferenceNode(type) && isIdentifier(type.typeName) && type.typeName.text === "Omit")
    return type.typeArguments?.[0] ?? type;
  return type;
}

function defaultsOf(param: ParameterDeclaration): ReadonlySet<string> {
  const defaults = new Set<string>();
  if (isObjectBindingPattern(param.name)) {
    for (const binding of param.name.elements) {
      if (!isBindingElement(binding) || !binding.initializer) continue;
      const key = binding.propertyName ?? binding.name;
      if (key && (isIdentifier(key) || isStringLiteral(key))) defaults.add(key.text);
    }
  }
  return defaults;
}

function referencedSymbol(checker: Checker, type: TypeReferenceNode) {
  const symbol = checker.getSymbolAtLocation(type.typeName);
  if (!symbol) return undefined;
  const target = symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  return checker.getExportSymbolOfSymbol(target);
}

function inheritedDefaults(checker: Checker, source: TypeNode): ReadonlySet<string> | undefined {
  if (!isTypeReferenceNode(source)) return undefined;
  const symbol = referencedSymbol(checker, source);
  const argument = source.typeArguments?.[0];
  if (argument && isTypeQueryNode(argument) && symbol?.name === "ComponentProps") {
    const [signature] = checker.getSignaturesOfType(
      checker.getTypeFromTypeNode(argument),
      SignatureKind.Call
    );
    const declaration = signature?.declaration?.resolve();
    if (declaration && isFunctionDeclaration(declaration) && declaration.parameters[0]) {
      return defaultsOf(declaration.parameters[0]);
    }
  }
  // Match the props declaration in its own module, even through renamed imports
  // and re-exports. Only the current buffer owns diagnostics.
  const alias = symbol?.declarations[0]?.resolve();
  if (!symbol || !alias || !isTypeAliasDeclaration(alias)) return undefined;
  const file = alias.getSourceFile();
  if (file.isDeclarationFile) return undefined;
  for (const node of file.statements) {
    if (!isFunctionDeclaration(node) || !node.body) continue;
    const param = node.parameters[0];
    if (
      param?.type &&
      isTypeReferenceNode(param.type) &&
      referencedSymbol(checker, param.type)?.id === symbol.id
    )
      return defaultsOf(param);
  }
  return undefined;
}

function checkProps(
  checker: Checker,
  type: IntersectionTypeNode,
  defaults: ReadonlySet<string> | undefined,
  report: (problem: Problem) => void
): void {
  const parent = type.parent;
  const owner = isTypeAliasDeclaration(parent)
    ? parent.name.text
    : isFunctionDeclaration(parent.parent)
      ? (parent.parent.name?.getText() ?? "inline")
      : "inline";
  const bases = type.types
    .filter((t) => !isTypeLiteralNode(t))
    .map((t) => {
      const source = original(t);
      return {
        base: checker.getTypeFromTypeNode(source),
        initializers: inheritedDefaults(checker, source),
      };
    });
  for (const literal of type.types.filter(isTypeLiteralNode)) {
    for (const member of literal.members) {
      if (!isPropertySignatureDeclaration(member)) continue;
      const own = checker.getSymbolAtLocation(member.name);
      if (!own) continue;
      const prop = own.name;

      const offset = member.name.getStart();
      for (const { base, initializers } of bases) {
        const inherited = checker.getPropertyOfType(base, prop);
        if (!inherited || !checker.getDocumentationCommentOfSymbol(own).trim()) continue;
        // Reading an optional property adds undefined. Compare its write type so an
        // explicitly accepted undefined survives exactOptionalPropertyTypes.
        const before = checker.getNonMissingTypeOfSymbol(inherited);
        const after = checker.getNonMissingTypeOfSymbol(own);
        if (
          ((inherited.flags & SymbolFlags.Optional) !== 0 && (own.flags & SymbolFlags.Optional) === 0) ||
          !checker.isTypeAssignableTo(before, after)
        ) {
          if (!existingOverrides.get(owner)?.includes(prop))
            report({ prop: `${owner}.${prop}`, offset, messageId: "narrowed" });
        }
        if (defaults === undefined || defaults.has(prop)) continue;
        // Tabs distinguishes an omitted defaultValue from an explicit 0 when the first
        // tab is disabled. Passing a default changes selection after hydration.
        if (owner === "TabsRootProps" && prop === "defaultValue") continue;
        if (
          initializers?.has(prop) ||
          checker.getJsDocTagsOfSymbol(inherited).some((tag) => tag.name === "default")
        )
          report({ prop: `${owner}.${prop}`, offset, messageId: "missingDefault" });
      }
    }
  }
}

const compilerOptions = {
  strict: true,
  exactOptionalPropertyTypes: true,
  jsx: JsxEmit.ReactJSX,
  module: ModuleKind.ESNext,
  moduleResolution: ModuleResolutionKind.Bundler,
  types: [],
};

function problems(checker: Checker, file: SourceFile): readonly Problem[] {
  const found = new Map<string, Problem>();
  const report = (problem: Problem) => found.set(`${problem.offset}:${problem.messageId}`, problem);
  const declarations = new Map<IntersectionTypeNode, ReadonlySet<string> | undefined>();
  for (const node of file.statements) {
    if (isTypeAliasDeclaration(node) && isIntersectionTypeNode(node.type) && !declarations.has(node.type))
      declarations.set(node.type, undefined);
    if (!isFunctionDeclaration(node) || !node.body) continue;
    const param = node.parameters[0];
    if (!param?.type) continue;
    const defaults = defaultsOf(param);
    if (isIntersectionTypeNode(param.type)) declarations.set(param.type, defaults);
    if (!isTypeReferenceNode(param.type)) continue;
    const symbol = checker.getSymbolAtLocation(param.type.typeName);
    const alias = symbol?.declarations[0]?.resolve();
    if (!symbol || !alias || !isTypeAliasDeclaration(alias)) continue;
    if (isIntersectionTypeNode(alias.type)) declarations.set(alias.type, defaults);
  }
  for (const [type, defaults] of declarations) checkProps(checker, type, defaults, report);
  return [...found.values()];
}

// A CLI run has one on-disk component graph. TypeScript's sync API owns a native
// child process and closes it on process exit. Keep both local to this Oxlint
// instance. The language server must reread imports even for an unchanged file.
function componentProject(api: API): Project {
  const cwd = resolve(import.meta.dirname, "../../../../packages/fuse/src/components");
  const rootFiles = globSync("**/*.{ts,tsx}", { cwd })
    .filter((path) => !isTestFile(path))
    .map((path) => resolve(cwd, path));
  const snapshot = api.createSnapshot({ createPrograms: [{ rootFiles, compilerOptions }] });
  const project = snapshot.getProjects()[0];
  if (!project) throw new Error(`Cannot open components in ${cwd}`);
  return project;
}

function bufferProblems(api: API, filename: string, source: string): readonly Problem[] {
  using snapshot = api.createSnapshot({
    fileSystem: createFileSystemLayer([[filename, source]]),
    createPrograms: [{ rootFiles: [filename], compilerOptions }],
  });
  const project = snapshot.getProjects()[0];
  const file = project?.program.getSourceFile(filename);
  if (!project || !file) throw new Error(`Cannot open ${filename}`);
  return problems(project.checker, file);
}

/** Preserve the input type and generated defaults of documented inherited props. */
export const redeclaredProps: Rule = {
  meta: {
    type: "problem",
    messages: {
      checker: "TypeScript could not check inherited props. {{reason}}",
      narrowed:
        "{{prop}} rejects inherited inputs. Index the original props type to preserve the contract, including explicit undefined.",
      missingDefault: "Destructure a default for {{prop}} so its API row keeps the inherited default.",
    },
    schema: [],
  },
  createOnce(context) {
    let api: API | undefined;
    let project: Project | undefined;
    const languageServer = process.argv.includes("--lsp");
    let checked = false;
    return {
      before() {
        checked = false;
        return !isTestFile(context.filename);
      },
      TSIntersectionType(node) {
        if (checked || !node.types.some((t) => t.type === "TSTypeLiteral")) return;
        checked = true;
        const filename = resolve(context.cwd, context.filename);
        const source = context.sourceCode.text;
        let found: readonly Problem[];
        try {
          api ??= new API();
          if (!languageServer) project ??= componentProject(api);
          const file = project?.program.getSourceFile(filename);
          found =
            project && file?.text === source
              ? problems(project.checker, file)
              : bufferProblems(api, filename, source);
        } catch (cause) {
          // Oxlint's GitHub formatter drops the message of an unlocated plugin exception.
          const reason = cause instanceof Error ? cause.message : String(cause);
          context.report({ node, messageId: "checker", data: { reason } });
          return;
        }
        for (const { prop, offset, messageId } of found) {
          context.report({ loc: context.sourceCode.getLocFromIndex(offset), messageId, data: { prop } });
        }
      },
    };
  },
};
