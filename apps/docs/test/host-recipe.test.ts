import { describe, expect, it } from "vitest";

import { recipeFiles } from "./host-recipe";

// Unit under test: the parser that splits a theming handbook recipe fence into the files a host
// fixture must match. Oracle: the fence convention written in these cases, where a `// <path>` line
// opens each file and names it once.

describe("recipeFiles", () => {
  it("splits a fence into its headed files without trailing blank lines", () => {
    const fence = ["// app/root.tsx", "export {};", "", "// app/theme.ts", "export const a = 1;", ""].join(
      "\n"
    );
    expect([...recipeFiles(fence)]).toEqual([
      ["app/root.tsx", ["export {};"]],
      ["app/theme.ts", ["export const a = 1;"]],
    ]);
  });

  it("rejects a path that heads two files", () => {
    const fence = ["// app/root.tsx", "export {};", "// app/root.tsx", "export {};"].join("\n");
    expect(() => recipeFiles(fence)).toThrow("the recipe fence heads app/root.tsx twice");
  });

  it("rejects code before the first heading", () => {
    expect(() => recipeFiles(["export {};", "// app/root.tsx"].join("\n"))).toThrow(
      "the recipe fence prints code before its first // <path> heading: export {};"
    );
  });
});
