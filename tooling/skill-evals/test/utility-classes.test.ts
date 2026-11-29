import * as Effect from "effect/Effect";
import { beforeAll, describe, expect, it } from "vitest";

import type { SourceFile } from "../src/checks.ts";
import { loadUtilityTest, ownUtilityClasses } from "../src/utility-classes.ts";
import type { UtilityTest } from "../src/utility-classes.ts";

// Unit under test: which Tailwind utilities an app's own `className` values name, in a build that
// compiles no Tailwind. Oracle: Tailwind's own design system decides what a utility is; the cases
// decide which strings a `className` spells, as a person reads the source: a constant it names,
// here or imported from another file of the app, or a key of a constant object. Names a CSS module
// or the app's own stylesheet defines, and props that are not `className`, spell no utility.

let isUtility: UtilityTest = () => false;
beforeAll(async () => {
  isUtility = await Effect.runPromise(loadUtilityTest);
});

const app = (...files: ReadonlyArray<readonly [string, string]>): SourceFile[] =>
  files.map(([path, text]) => ({ path, text }));

describe("ownUtilityClasses", () => {
  it.each([
    [
      "a literal",
      app(["src/App.tsx", 'export const A = () => <main className="flex gap-4" />;']),
      ["flex (src/App.tsx)", "gap-4 (src/App.tsx)"],
    ],
    [
      "a constant in the same file",
      app([
        "src/App.tsx",
        'const column = "flex flex-col";\nexport const A = () => <main className={[column].join(" ")} />;',
      ]),
      ["flex (src/App.tsx)", "flex-col (src/App.tsx)"],
    ],
    [
      "a constant imported from another file",
      app(
        ["src/layout.ts", 'export const stack = "grid gap-6";'],
        [
          "src/App.tsx",
          'import { stack } from "./layout.ts";\nexport const A = () => <main className={stack} />;',
        ]
      ),
      ["grid (src/App.tsx)", "gap-6 (src/App.tsx)"],
    ],
    [
      "a key of a constant object",
      app([
        "src/App.tsx",
        'const ui = { page: "mx-auto p-8" } as const;\nexport const A = () => <main className={ui.page} />;',
      ]),
      ["mx-auto (src/App.tsx)", "p-8 (src/App.tsx)"],
    ],
    [
      "a CSS module, a class the app's CSS defines, and a variant prop",
      app(
        ["src/App.css", ".flex { display: flex; }"],
        [
          "src/App.tsx",
          'import styles from "./App.module.css";\nimport "./App.css";\nexport const A = () => <main className={`${styles.page} flex`}><b data-variant="outline" /></main>;',
        ]
      ),
      [],
    ],
  ] as const)("reads %s", (_, sources, expected) => {
    expect(ownUtilityClasses(sources, isUtility)).toEqual(expected);
  });
});
