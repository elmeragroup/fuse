/**
 * `generate:density-roles`: writes core's density role table from the per-component modules, or,
 * with `--check`, fails when the committed table differs from a fresh render.
 */
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";

import { densityRolesCurrent, DensityRolesInvalid, writeDensityRoles } from "./density-roles.ts";

const program = Effect.gen(function* () {
  if (!process.argv.includes("--check")) {
    yield* writeDensityRoles;
    yield* Console.log("Wrote src/theme/tokens/density-roles.ts.");
    return;
  }
  if (!(yield* densityRolesCurrent)) {
    return yield* new DensityRolesInvalid({
      message: "src/theme/tokens/density-roles.ts is stale (run generate:density-roles).",
    });
  }
  yield* Console.log("The density role table matches its modules.");
});

program.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
