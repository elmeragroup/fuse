import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Reads the framework recipes the theming handbook prints, so a host fixture's suite can check that
 * the fixture runs the recipe's code. Docs-agnostic on purpose, like `suite-browser.ts`.
 */

const HANDBOOK_PAGE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/app/(docs)/foundations/theming/page.mdx"
);

/** The handbook page, relative to the workspace root, for failure messages. */
export const HANDBOOK_PAGE_PATH = "apps/docs/src/app/(docs)/foundations/theming/page.mdx";

/** The ids of the handbook sections that print a framework recipe. */
export type RecipeSection = "next-pages" | "tanstack-start" | "react-router";

/**
 * The files a recipe fence prints. Each file opens with a `// <path>` line, and its code is the
 * lines after it up to the next such line, without trailing blank lines. Throws when code comes
 * before the first heading or a path heads two files, so a fence names every file once.
 */
export function recipeFiles(fence: string): ReadonlyMap<string, ReadonlyArray<string>> {
  const files = new Map<string, Array<string>>();
  let current: Array<string> | undefined;
  for (const line of fence.trimEnd().split("\n")) {
    const header = /^\/\/ (\S+\.tsx?)$/.exec(line)?.[1];
    if (header !== undefined) {
      if (files.has(header)) {
        throw new Error(`the recipe fence heads ${header} twice`);
      }
      current = [];
      files.set(header, current);
      continue;
    }
    if (current === undefined) {
      if (line.trim() !== "") {
        throw new Error(`the recipe fence prints code before its first // <path> heading: ${line}`);
      }
      continue;
    }
    current.push(line);
  }
  for (const lines of files.values()) {
    while (lines.at(-1) === "") {
      lines.pop();
    }
  }
  return files;
}

/** The files the one `tsx` fence in a recipe section of the theming handbook prints; see {@link recipeFiles}. */
export function handbookRecipe(section: RecipeSection): ReadonlyMap<string, ReadonlyArray<string>> {
  const page = readFileSync(HANDBOOK_PAGE, "utf8");
  const start = page.indexOf(`<h2 id="${section}">`);
  if (start === -1) {
    throw new Error(`expected <h2 id="${section}"> in ${HANDBOOK_PAGE_PATH}`);
  }
  const next = page.indexOf("<h2 ", start + 1);
  const body = page.slice(start, next === -1 ? undefined : next);
  const fences = [...body.matchAll(/```tsx\n([\s\S]*?)```/g)];
  const fence = fences[0]?.[1];
  if (fences.length !== 1 || fence === undefined) {
    throw new Error(`expected one tsx fence in the ${section} section of ${HANDBOOK_PAGE_PATH}`);
  }
  return recipeFiles(fence);
}

/** How a host fixture runs the recipe a theming handbook section prints. */
export type RecipeFixture = {
  /** The fixture app's root, which the fence's file paths are relative to. */
  appRoot: string;
  /** The handbook section whose fence the fixture runs. */
  section: RecipeSection;
  /** The fixture's files that the fence prints, by their paths in the fence. */
  files: ReadonlyArray<string>;
};

/**
 * Registers the recipe suite of a host fixture under `title`: the fence must print exactly
 * `fixture.files`, and each file must hold the fence's code for it.
 */
export function describeRecipeFixture(title: string, fixture: RecipeFixture): void {
  const { appRoot, section, files } = fixture;
  describe(title, () => {
    it("runs every file the theming handbook's recipe prints", () => {
      // Unit under test: the fixture's recipe files. Oracle: the file headings in the fence at
      // /foundations/theming#<section>.
      expect([...handbookRecipe(section).keys()].toSorted()).toEqual(files.toSorted());
    });

    it.each(files)("runs the %s the theming handbook prints", (file) => {
      // Unit under test: the fixture's file. Oracle: the same file in the fence at
      // /foundations/theming#<section>.
      const fixtureLines = readFileSync(path.join(appRoot, file), "utf8").trimEnd().split("\n");
      expect(
        fixtureLines,
        `Sync ${file} with the ${section} recipe in ${HANDBOOK_PAGE_PATH}, then run the browser tests.`
      ).toEqual(handbookRecipe(section).get(file));
    });
  });
}
