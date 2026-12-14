/**
 * `generate:theme-values`: writes the light-scheme value table the `theme-values` entry reads, or,
 * with `--check`, fails when the committed table differs from a fresh render.
 */
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";

import { themeValuesCurrent, ThemeValuesStale, writeThemeValues } from "./theme-values.ts";

const program = Effect.gen(function* () {
  if (!process.argv.includes("--check")) {
    yield* writeThemeValues;
    yield* Console.log("Wrote src/theme/light-theme-values.ts.");
    return;
  }
  if (!(yield* themeValuesCurrent)) {
    return yield* new ThemeValuesStale({
      message: "src/theme/light-theme-values.ts is stale (run generate:theme-values).",
    });
  }
  yield* Console.log("The theme value table matches the resolved catalog.");
});

program.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
