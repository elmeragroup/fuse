import { writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parseSync } from "oxc-parser";
import { API, SymbolFlags, TypeFormatFlags } from "typescript/sync";
import type { Symbol as TsSymbol, Type } from "typescript/sync";

/** Inspect all entry symbols and the declaration graph they expose, including type-only exports. */
export function publicTypes(directory: string, files: ReadonlyMap<string, string>) {
  const config = join(directory, "tsconfig.json");
  writeFileSync(
    config,
    JSON.stringify({
      files: [...files.values()],
      compilerOptions: {
        strict: true,
        exactOptionalPropertyTypes: true,
        module: "esnext",
        moduleResolution: "bundler",
        types: [],
      },
    })
  );
  const api = new API({ cwd: directory });
  try {
    const project = api.createSnapshot({ openProjects: [config] }).getConfiguredProject(config);
    if (!project) throw new Error("Cannot open " + config);
    const { program, checker } = project;
    const result: Record<string, string> = {};
    const descriptions = new Map<TsSymbol, string>();
    function print(type: Type) {
      return checker
        .typeToString(type, undefined, TypeFormatFlags.NoTruncation | TypeFormatFlags.InTypeAlias)
        .replaceAll(directory, "<package>")
        .replaceAll(/import\("[^"]*\/node_modules\//gu, 'import("');
    }
    function describe(symbol: TsSymbol) {
      const known = descriptions.get(symbol);
      if (known !== undefined) return known;
      const parts = [];
      if (symbol.flags & SymbolFlags.Value) parts.push("value " + print(checker.getTypeOfSymbol(symbol)));
      if (symbol.flags & SymbolFlags.Type) {
        const type = checker.getDeclaredTypeOfSymbol(symbol);
        parts.push("type " + print(type));
        for (const prop of checker.getPropertiesOfType(type)) {
          parts.push(
            prop.name +
              (prop.flags & SymbolFlags.Optional ? "?" : "") +
              ": " +
              print(checker.getTypeOfSymbol(prop))
          );
        }
      }
      const text = parts.join("\n");
      descriptions.set(symbol, text);
      return text;
    }
    for (const [name, file] of files) {
      const source = program.getSourceFile(file);
      const module = source && checker.getSymbolAtLocation(source);
      if (!module) throw new Error("Unresolved declaration " + file);
      for (const exported of checker.getExportsOfModule(module)) {
        const symbol = exported.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
        result[name + "#" + exported.name] = describe(symbol);
      }
    }
    // The checker prints named functions as 'typeof Button'. Keep their underlying overloads,
    // constraints, nested part signatures and referenced aliases even when the name stays put.
    for (const file of program.getSourceFileNames()) {
      const path = relative(directory, file);
      if (path.startsWith("../") || path.startsWith("node_modules/")) continue;
      const source = program.getSourceFile(file);
      if (!source) throw new Error("Missing declaration " + file);
      // JSDoc and sourcemap paths are not signatures. Parser offsets preserve string literals
      // containing comment delimiters, including URLs and template literal types.
      const text = api.printer.printFile(source);
      const { comments, errors } = parseSync(file, text);
      if (errors.length) throw new Error(file + ": " + errors.map((error) => error.message).join("\n"));
      let start = 0;
      const chunks = [];
      for (const comment of comments) {
        chunks.push(text.slice(start, comment.start));
        start = comment.end;
      }
      chunks.push(text.slice(start));
      result["declaration " + path] = chunks
        .join("")
        .replaceAll(/^[ \t]*\n/gmu, "")
        .trim();
    }
    return result;
  } finally {
    api.close();
  }
}
