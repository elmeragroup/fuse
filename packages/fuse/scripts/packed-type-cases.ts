/**
 * Compiles `.test-d.tsx` cases in a packed consumer, for the checks that type-test the tarball's
 * `.d.ts`: `package-check-chart-types.ts` and `package-check-recipe-types.ts`.
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { runCommandAsync } from "@elmeragroup/fuse-core/scripts/run-command";

/** A case file, as its source path and its file name in the consumer's `cases/` folder. */
export type TypeCase = readonly [source: string, name: string];

/** A TypeScript the consumer installs, as its folder under `node_modules` and a label for the log. */
export type TypeCaseCompiler = {
  readonly folder: string;
  readonly label: string;
};

/** How the consumer's compile treats declarations: `skip` sets `skipLibCheck`, `check` checks them. */
export type LibCheck = "skip" | "check";

/** The cases, the compilers that run them, and whether the compile checks declarations. */
export type TypeCaseRun = {
  readonly cases: ReadonlyArray<TypeCase>;
  readonly compilers: ReadonlyArray<TypeCaseCompiler>;
  readonly libCheck: LibCheck;
};

function tsconfig(exact: boolean, libCheck: LibCheck): string {
  return `${JSON.stringify(
    {
      compilerOptions: {
        target: "es2022",
        lib: ["dom", "dom.iterable", "esnext"],
        module: "esnext",
        moduleResolution: "bundler",
        jsx: "react-jsx",
        strict: true,
        noUncheckedIndexedAccess: true,
        exactOptionalPropertyTypes: exact,
        noEmit: true,
        skipLibCheck: libCheck === "skip",
        types: [],
      },
      include: ["cases/**/*.tsx"],
    },
    null,
    2
  )}\n`;
}

/**
 * Copies the cases into the consumer's `cases/` folder and runs `tsc --noEmit` on them with each
 * compiler, with and without `exactOptionalPropertyTypes`. Each import resolves through the
 * tarball's `exports` types condition, and an unused `@ts-expect-error` fails like any other error.
 *
 * @param consumer - The packed consumer's folder, with the compilers installed.
 * @param run - The cases, the compilers and the declaration check.
 * @returns Each compile, as its compiler label and tsconfig, in run order.
 * @throws When a compile reports an error, through `runCommandAsync`.
 */
export async function compileTypeCases(consumer: string, run: TypeCaseRun): Promise<string[]> {
  mkdirSync(join(consumer, "cases"));
  for (const [source, name] of run.cases) {
    copyFileSync(source, join(consumer, "cases", name));
  }
  writeFileSync(join(consumer, "tsconfig.json"), tsconfig(false, run.libCheck));
  writeFileSync(join(consumer, "tsconfig.exact.json"), tsconfig(true, run.libCheck));
  const results: string[] = [];
  for (const compiler of run.compilers) {
    for (const project of ["tsconfig.json", "tsconfig.exact.json"]) {
      await runCommandAsync(
        process.execPath,
        [join(consumer, "node_modules", compiler.folder, "bin/tsc"), "--noEmit", "-p", project],
        { cwd: consumer, timeoutMs: 180_000 }
      );
      results.push(`${compiler.label} ${project}`);
    }
  }
  return results;
}
