import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { walkImportedSourceFiles } from "@elmeragroup/fuse-core/scripts/source-closure";

// Unit under test: the source closure that names the build's entries and the packed directive
// check's files. Oracle: the import graph this fixture writes by hand, where each file except
// the entry is reached through exactly one form of import.
const scratchDirs: string[] = [];

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function scratchPackage(files: Record<string, string>): string {
  const packageRoot = mkdtempSync(join(tmpdir(), "fuse-closure-"));
  scratchDirs.push(packageRoot);
  for (const [relative, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(packageRoot, relative)), { recursive: true });
    writeFileSync(join(packageRoot, relative), contents);
  }
  return packageRoot;
}

describe("walkImportedSourceFiles", () => {
  it("follows every form of relative import, including ones written across lines", () => {
    const packageRoot = scratchPackage({
      "src/entry.ts": [
        `import { one } from "./one-line";`,
        `import {`,
        `  first,`,
        `  second,`,
        `} from "./multi-line";`,
        `import type {`,
        `  Shape,`,
        `} from "./multi-line-type";`,
        `export {`,
        `  reexported,`,
        `} from "./multi-line-reexport";`,
        `export * from "./star";`,
        `export {} from "./register";`,
        `import "./side-effect";`,
        `import "./entry.css";`,
        `export const lazy = () => import("./lazy");`,
        `export const escaped = () => import("./esc\\u0061ped");`,
        `export const dollar = () => import("./price$");`,
        "export const templated = () => import(`./templated`);",
        `export const computed = (name: string) => import(name);`,
        `export { one, first, second };`,
        `export type { Shape };`,
        ``,
      ].join("\n"),
      "src/one-line.ts": `export const one = 1;\n`,
      "src/multi-line.ts": `export { first, second } from "./nested/leaf";\n`,
      "src/nested/leaf.ts": `export const first = 1;\nexport const second = 2;\n`,
      "src/multi-line-type.ts": `export type Shape = { readonly side: number };\n`,
      "src/multi-line-reexport.ts": `export const reexported = 1;\n`,
      "src/star.ts": `export const star = 1;\n`,
      "src/side-effect.ts": `globalThis.toString();\n`,
      "src/entry.css": `.entry {}\n`,
      "src/lazy.tsx": `export const Lazy = () => <span />;\n`,
      "src/register.ts": `globalThis.toString();\n`,
      "src/escaped.ts": `export const escaped = 1;\n`,
      "src/price$.ts": `export const price = 1;\n`,
      "src/templated.ts": `export const templated = 1;\n`,
      "src/unreached.ts": `export const unreached = 1;\n`,
    });

    expect(walkImportedSourceFiles(packageRoot, ["src/entry.ts"]).sourceFiles).toEqual([
      "src/entry.ts",
      "src/escaped.ts",
      "src/lazy.tsx",
      "src/multi-line-reexport.ts",
      "src/multi-line-type.ts",
      "src/multi-line.ts",
      "src/nested/leaf.ts",
      "src/one-line.ts",
      "src/price$.ts",
      "src/register.ts",
      "src/side-effect.ts",
      "src/star.ts",
      "src/templated.ts",
    ]);
  });

  it("continues into core's src through core subpaths and core's own imports", () => {
    const core = "node_modules/@elmeragroup/fuse-core";
    const packageRoot = scratchPackage({
      "src/entry.ts": `export { density } from "@elmeragroup/fuse-core/theme/density";\n`,
      [`${core}/package.json`]: JSON.stringify({
        exports: { "./scripts/*": "./scripts/*.ts", "./*": "./src/*.ts" },
      }),
      [`${core}/src/theme/density.ts`]: [
        `import type { Axis } from "../axis";`,
        `export { slot } from "@elmeragroup/fuse-core/anatomy";`,
        `export const density: Axis = "dense";`,
        ``,
      ].join("\n"),
      [`${core}/src/axis.ts`]: `export type Axis = string;\n`,
      [`${core}/src/anatomy.ts`]: `export const slot = "root";\n`,
      [`${core}/src/unreached.ts`]: `export const unreached = 1;\n`,
    });

    const closure = walkImportedSourceFiles(packageRoot, ["src/entry.ts"]);
    expect(closure.sourceFiles).toEqual(["src/entry.ts"]);
    expect(closure.coreSourceFiles.map(({ module }) => module)).toEqual([
      "anatomy.ts",
      "axis.ts",
      "theme/density.ts",
    ]);
  });

  it("follows a type import expression, in the package and in core, and keeps core's modules under src", () => {
    const core = "node_modules/@elmeragroup/fuse-core";
    const exports = { "./scripts/*": "./scripts/*.ts", "./*": "./src/*.ts" };
    const packageRoot = scratchPackage({
      "src/entry.ts": `export type Shape = import("./shape").Shape;\n`,
      "src/shape.ts": `export type Shape = import("@elmeragroup/fuse-core/side").Side;\n`,
      [`${core}/package.json`]: JSON.stringify({ exports }),
      [`${core}/src/side.ts`]: `export type Side = import("./unit").Unit;\n`,
      [`${core}/src/unit.ts`]: `export type Unit = number;\n`,
      [`${core}/scripts/tool.ts`]: `export const tool = 1;\n`,
    });

    const closure = walkImportedSourceFiles(packageRoot, ["src/entry.ts"]);
    expect(closure.sourceFiles).toEqual(["src/entry.ts", "src/shape.ts"]);
    expect(closure.coreSourceFiles.map(({ module, stem }) => [module, stem])).toEqual([
      ["side.ts", "core/side"],
      ["unit.ts", "core/unit"],
    ]);

    const scriptImporter = scratchPackage({
      "src/entry.ts": `export { tool } from "@elmeragroup/fuse-core/scripts/tool";\n`,
      [`${core}/package.json`]: JSON.stringify({ exports }),
      [`${core}/scripts/tool.ts`]: `export const tool = 1;\n`,
    });
    expect(() => walkImportedSourceFiles(scriptImporter, ["src/entry.ts"])).toThrow(/names no module under/u);
  });

  it.each([
    ["an exact subpath that steps out of src", { "./leak": "./src/../scripts/leak.ts", "./*": "./src/*.ts" }],
    ["a root wildcard through `..`", { "./*": "./src/../scripts/*.ts" }],
    ["a condition object", { "./*": { import: "./src/*.ts" } }],
    ["a folder wildcard into src", { "./src/*": "./src/*.ts", "./*": "./src/*.ts" }],
  ])("rejects core exports with %s, a shape tsconfig.build.json's paths do not mirror", (_name, exports) => {
    const core = "node_modules/@elmeragroup/fuse-core";
    const packageRoot = scratchPackage({
      "src/entry.ts": `export { density } from "@elmeragroup/fuse-core/theme/density";\n`,
      [`${core}/package.json`]: JSON.stringify({ exports }),
      [`${core}/src/theme/density.ts`]: `export const density = 1;\n`,
      [`${core}/scripts/leak.ts`]: `export const leak = 1;\n`,
    });
    expect(() => walkImportedSourceFiles(packageRoot, ["src/entry.ts"])).toThrow(
      /the shapes tsconfig\.build\.json's paths mirror/u
    );
  });

  it("rejects a core subpath that steps out of src through a `..` segment", () => {
    const core = "node_modules/@elmeragroup/fuse-core";
    const packageRoot = scratchPackage({
      "src/entry.ts": `export { leak } from "@elmeragroup/fuse-core/theme/../../scripts/leak";\n`,
      [`${core}/package.json`]: JSON.stringify({
        exports: { "./scripts/*": "./scripts/*.ts", "./*": "./src/*.ts" },
      }),
      [`${core}/scripts/leak.ts`]: `export const leak = 1;\n`,
    });
    expect(() => walkImportedSourceFiles(packageRoot, ["src/entry.ts"])).toThrow(/names no module under/u);
  });

  it("resolves a core subpath to the file its export names, without probing other extensions or an index", () => {
    const core = "node_modules/@elmeragroup/fuse-core";
    const exports = { "./*": "./src/*.ts" };
    for (const [specifier, file] of [
      ["widget", "src/widget.tsx"],
      ["panel", "src/panel/index.ts"],
    ] as const) {
      const packageRoot = scratchPackage({
        "src/entry.ts": `export * from "@elmeragroup/fuse-core/${specifier}";\n`,
        [`${core}/package.json`]: JSON.stringify({ exports }),
        [`${core}/${file}`]: `export const found = 1;\n`,
      });
      expect(() => walkImportedSourceFiles(packageRoot, ["src/entry.ts"]), specifier).toThrow(
        /names no module under/u
      );
    }
  });
});
