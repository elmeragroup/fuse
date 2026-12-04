/**
 * `generate:icons`: writes core's Phosphor modules from the pinned defs, or, with `--check`, fails
 * when one is missing, changed or obsolete.
 */
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";

import { checkPhosphorIcons, PhosphorIoFailed, writePhosphorIcons } from "./phosphor-icons.ts";

const program = Effect.gen(function* () {
  if (!process.argv.includes("--check")) {
    const count = yield* writePhosphorIcons;
    yield* Console.log(`Wrote ${String(count)} Phosphor modules.`);
    return;
  }
  const drift = yield* checkPhosphorIcons;
  const problems = [
    ...drift.missing.map((file) => `missing ${file}`),
    ...drift.changed.map((file) => `changed ${file}`),
    ...drift.obsolete.map((file) => `obsolete ${file}`),
  ];
  if (problems.length > 0) {
    return yield* new PhosphorIoFailed({
      message: `Core's Phosphor modules are stale (run generate:icons):\n${problems.join("\n")}`,
    });
  }
  yield* Console.log("Core's Phosphor modules match the pinned defs.");
});

program.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
