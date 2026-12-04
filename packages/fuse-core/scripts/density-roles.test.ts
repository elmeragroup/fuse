import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { DENSITY_ROLES_FILE, densityRolesSource } from "./density-roles.ts";

// Unit under test: the committed `density-roles.ts`. Oracle: the table rendered afresh from the
// modules in `density-roles/`, so a module added, changed or removed without
// `generate:density-roles` fails.
it("holds the density role table generated from the per-component modules", async () => {
  const expected = await Effect.runPromise(densityRolesSource.pipe(Effect.provide(NodeServices.layer)));
  expect(readFileSync(DENSITY_ROLES_FILE, "utf8")).toBe(expected);
});
