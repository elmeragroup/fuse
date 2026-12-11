import {
  isIntersectionTypeNode,
  isPropertySignatureDeclaration,
  isTypeAliasDeclaration,
  isTypeLiteralNode,
} from "typescript/ast/is";
import { SignatureKind } from "typescript/sync";

import type { DocsApiComponent } from "./docs-inspection.ts";
import type { FuseProgram } from "./fuse-program.ts";
import { pagePartSymbols } from "./part-identity.ts";

/** The outer declarations that replace inherited Fuse documentation, by artifact, part and prop. */
export type OuterPropDocs = ReadonlyMap<string, ReadonlyMap<string, ReadonlyMap<string, string>>>;

/**
 * The extractor joins all local declarations of an intersection property (#1224). Read the
 * summary from the literal written directly on the part's props alias. Inspect the written
 * intersection before TypeScript distributes it over a union such as ButtonProps. A union
 * written at the top level still keeps the extractor's summaries for all its branches.
 */
export function outerPropDocs(fuse: FuseProgram, inventory: readonly DocsApiComponent[]): OuterPropDocs {
  const { checker } = fuse;
  const result = new Map<string, Map<string, Map<string, string>>>();
  for (const page of inventory) {
    const parts = new Map<string, Map<string, string>>();
    for (const { name, symbol } of pagePartSymbols(fuse, { ...page, entryFile: page.apiEntryFile })) {
      const [signature] = checker.getSignaturesOfType(checker.getTypeOfSymbol(symbol), SignatureKind.Call);
      const parameter = signature?.getParameters()[0];
      if (parameter === undefined) continue;
      const props = checker.getTypeOfSymbol(parameter);
      const alias = props.getAliasSymbol()?.declarations[0]?.resolve();
      if (!alias || !isTypeAliasDeclaration(alias) || !isIntersectionTypeNode(alias.type)) continue;
      const descriptions = new Map<string, string>();
      for (const type of alias.type.types) {
        if (!isTypeLiteralNode(type)) continue;
        for (const member of type.members) {
          if (!isPropertySignatureDeclaration(member)) continue;
          const own = checker.getSymbolAtLocation(member.name);
          if (!own) continue;
          const merged = checker.getPropertyOfType(props, own.name);
          if (!merged || merged.declarations.filter((d) => !d.path.includes("/node_modules/")).length < 2)
            continue;
          const text = checker.getDocumentationCommentOfSymbol(own).trim();
          if (text !== "") descriptions.set(own.name, text.replace(/\s+/gu, " "));
        }
      }
      if (descriptions.size > 0) parts.set(name, descriptions);
    }
    if (parts.size > 0) result.set(page.slug, parts);
  }
  return result;
}
